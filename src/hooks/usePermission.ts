import { useAuth } from "@/context/AuthContext";

/**
 * Returns true if the signed-in user holds the given permission.
 *
 * Usage:
 *   const canExport = useCan("leads", "export");
 *
 * Admin always returns true. Returns false when not signed in or when
 * the permissions list has not loaded yet.
 */
export function useCan(resource: string, action: string): boolean {
  const { canDo } = useAuth();
  return canDo(resource, action);
}

/**
 * Returns the full canDo function. Prefer `useCan` for single checks.
 * Use this when you need to check multiple permissions in one component.
 *
 * Usage:
 *   const can = useCanDo();
 *   if (can("leads", "export") && can("leads", "delete")) { ... }
 */
export function useCanDo(): (resource: string, action: string) => boolean {
  const { canDo } = useAuth();
  return canDo;
}
