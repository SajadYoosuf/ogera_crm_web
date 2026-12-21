"use client";

/**
 * AuthContext — single source of truth for the signed-in user and their token.
 *
 * WHY this exists:
 *   Before this, every page and component called `sessionStorage.getItem("ogera_access_token")`
 *   directly. That means 27+ files each read storage independently, and there is no central
 *   place to hold user data or react to sign-outs. For multi-tenant support we need to know
 *   the user's branch/org in one place, not scattered everywhere.
 *
 * HOW it works:
 *   - `AuthProvider` wraps the whole app (in the root layout).
 *   - On mount it reads the token and user from sessionStorage once.
 *   - `setSession()` is called after login to store both in sessionStorage AND in React state.
 *   - `clearSession()` is called on sign-out.
 *   - Any component calls `useAuth()` to get the current token, user, or trigger sign-out.
 *
 * MIGRATION:
 *   Pages can still read sessionStorage directly for now — the keys are unchanged.
 *   Gradually replace `sessionStorage.getItem("ogera_access_token")` with `useAuth().token`.
 */

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { clearLookupCache, request } from "@/lib/api/auth";
import { store } from "@/store";
import { resetLookups } from "@/store/lookupsSlice";
import { invalidateEnumOptions } from "@/hooks/useEnumOptions";
import { clearRoadCache } from "@/features/field-map/roadCache";
import { getOrRequestPushToken } from "@/lib/firebase";
import { getMe } from "@/lib/api/auth";
import { clearPipelineBoardCache } from "@/features/contacts/pipelineBoardCache";
import { registerFcmToken } from "@/features/notifications/api";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/**
 * The company (tenant) stored alongside the signed-in employee.
 * Keeping it here means any component can call `useAuth()` to show the
 * company name in a header or sidebar without an extra API call.
 */
export type SessionCompany = {
  id: number;
  /** The tenant's display name, e.g. "Ventino Homes". */
  name: string;
  logo_url: string | null;
  status: string;
};

/**
 * The shape of the user object we keep in memory (and in sessionStorage).
 *
 * `role` holds the string role slug (e.g. "admin") — it comes from
 * `role_slug` in the API response. `company` is the tenant the employee
 * belongs to and is the canonical way to display the organisation name.
 */
export type SessionUser = {
  id: number;
  name: string;
  email: string;
  /** The employee's role slug, e.g. "admin" or "manager". */
  role: string;
  phone: string | null;
  /** The tenant/company the employee belongs to. */
  company: SessionCompany;
  /** Flat list of "resource:action" strings from the backend, e.g. ["leads:read", "leads:create"]. */
  permissions?: string[] | null;
  /** Hash of the current permission set — changes when grants or data scope change. */
  permissionsVersion?: string | null;
  /** "own" | "team" | "all" — which records this role may see. */
  dataScope?: string | null;
  /** The employee's own branch id, when the session has one. Prefer `branch` for matching. */
  branch_id?: number | null;
  /** The employee's own branch code (e.g. "malappuram"). New leads default to that branch. */
  branch?: string | null;
};

type AuthState =
  | { status: "loading" }              // reading sessionStorage on first mount
  | { status: "authenticated"; token: string; user: SessionUser }
  | { status: "unauthenticated" };

type AuthContextValue = {
  /** Raw JWT access token, or null if not signed in. */
  token: string | null;
  /** Signed-in user, or null. */
  user: SessionUser | null;
  /** True while reading sessionStorage on the first render. */
  isLoading: boolean;
  /**
   * Call this after a successful login. Saves the token and user to
   * sessionStorage and updates React state so every consumer re-renders.
   */
  setSession: (token: string, user: SessionUser) => void;
  /**
   * Call this to sign out. Clears sessionStorage and resets React state.
   */
  clearSession: () => void;
  /**
   * Returns true if the signed-in user holds the given permission.
   * Admin always returns true. Returns false when not signed in.
   */
  canDo: (resource: string, action: string) => boolean;
};

// ---------------------------------------------------------------------------
// Storage helpers
// ---------------------------------------------------------------------------

const TOKEN_KEY = "ogera_access_token";
const USER_KEY = "ogera_user";

function readStorage(): { token: string; user: SessionUser } | null {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const raw = localStorage.getItem(USER_KEY);
    if (!token || !raw) return null;
    const user = JSON.parse(raw) as SessionUser;
    // Guard against old sessions (before company was added) that lack the
    // company field. If the stored object is incomplete, discard it so the
    // user is prompted to log in again and gets a full session written.
    if (!user.company || typeof user.company.name !== "string") return null;
    // A session without a name cannot show who is signed in, so treat it as signed out.
    if (typeof user.name !== "string" || user.name.trim() === "") return null;
    return { token, user };
  } catch {
    return null;
  }
}

function writeStorage(token: string, user: SessionUser) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // Storage blocked (private window, restricted context) — session won't
    // survive a refresh but the current tab still works.
  }
}

function clearStorage() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch {
    // ignore
  }
}

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading" });
  const pushRegistered = useRef(false);
  // Refs used by the permissions-version poll without triggering re-renders.
  const tokenRef = useRef<string | null>(null);
  const permVersionRef = useRef<string | null>(null);

  // Read sessionStorage once after the first render (browser-only).
  useEffect(() => {
    const stored = readStorage();
    if (stored) {
      setState({ status: "authenticated", token: stored.token, user: stored.user });
      tokenRef.current = stored.token;
      permVersionRef.current = stored.user.permissionsVersion ?? null;
      // Sessions saved before the server sent permissions have none. Fetch them once.
      if (!stored.user.permissions) {
        void getMe(stored.token)
          .then((me) => {
            const user: SessionUser = {
              ...stored.user,
              permissions: Array.isArray(me.permissions) ? me.permissions : null,
            };
            writeStorage(stored.token, user);
            setState({ status: "authenticated", token: stored.token, user });
          })
          .catch(() => undefined);
      }
    } else {
      setState({ status: "unauthenticated" });
    }
  }, []);

  // Keep refs in sync with state so the polling interval can read them without closures.
  useEffect(() => {
    if (state.status === "authenticated") {
      tokenRef.current = state.token;
      permVersionRef.current = state.user.permissionsVersion ?? null;
    } else if (state.status === "unauthenticated") {
      tokenRef.current = null;
      permVersionRef.current = null;
    }
  }, [state]);

  // Poll GET /auth/permissions-version every 60 s. When the hash changes, refresh user grants.
  useEffect(() => {
    const timer = setInterval(async () => {
      const token = tokenRef.current;
      if (!token) return;
      try {
        const { permissions_version } = await request<{ permissions_version: string }>(
          "/auth/permissions-version",
          { headers: { Authorization: `Bearer ${token}` } },
        );
        const known = permVersionRef.current;
        // On first poll store the version; on subsequent polls refresh if changed.
        if (known !== null && permissions_version !== known) {
          const me = await getMe(token);
          setState((prev) => {
            if (prev.status !== "authenticated") return prev;
            const user: SessionUser = {
              ...prev.user,
              permissions: Array.isArray(me.permissions) ? me.permissions : null,
              permissionsVersion: permissions_version,
            };
            writeStorage(token, user);
            return { status: "authenticated", token, user };
          });
        } else if (known === null) {
          permVersionRef.current = permissions_version;
        }
      } catch {
        // Silently ignore — polling is best-effort.
      }
    }, 60_000);
    return () => clearInterval(timer);
  }, []); // runs once on mount; uses refs so no deps needed

  // Register push token once per session after login. Failures are silent —
  // in-app notifications work regardless.
  useEffect(() => {
    if (state.status !== "authenticated" || pushRegistered.current) return;
    pushRegistered.current = true;
    const jwt = state.token;
    void (async () => {
      const fcmToken = await getOrRequestPushToken();
      if (fcmToken) await registerFcmToken(jwt, fcmToken).catch(() => undefined);
    })();
  }, [state]);

  const setSession = useCallback((token: string, user: SessionUser) => {
    writeStorage(token, user);
    setState({ status: "authenticated", token, user });
  }, []);

  const clearSession = useCallback(() => {
    clearStorage();
    setState({ status: "unauthenticated" });
    // Wipe tenant-specific cached data so a subsequent login (possibly a different tenant)
    // starts with a clean store rather than the previous user's data.
    store.dispatch(resetLookups());
    invalidateEnumOptions();
    clearRoadCache();
    clearLookupCache();
    clearPipelineBoardCache();
  }, []);

  const canDo = useCallback((resource: string, action: string): boolean => {
    if (state.status !== "authenticated") return false;
    const { user } = state;
    // Admin always has full access.
    if (user.role === "admin") return true;
    if (!Array.isArray(user.permissions)) return false;
    return user.permissions.includes(`${resource}:${action}`);
  }, [state]);

  const value: AuthContextValue = {
    token: state.status === "authenticated" ? state.token : null,
    user: state.status === "authenticated" ? state.user : null,
    isLoading: state.status === "loading",
    setSession,
    clearSession,
    canDo,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

/**
 * Returns the current auth state.
 *
 * Usage:
 *   const { token, user, clearSession } = useAuth();
 *
 * - `token`  — the JWT to pass to API calls, or null if not signed in
 * - `user`   — signed-in employee (id, name, role, branch, …), or null
 * - `isLoading` — true during the first render while sessionStorage is read
 * - `clearSession` — call this to sign out
 */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>. Wrap your root layout with <AuthProvider>.");
  }
  return ctx;
}
