"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

/**
 * Renders its children only while a signed-in session exists. Without one
 * (no token, or a stored session that could not be read back), it sends the
 * user to the login page instead of leaving them on a dashboard page.
 */
export default function AuthGate({ children }: { children: React.ReactNode }) {
  const { token, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    console.log("isLoading", isLoading);
    console.log("token", token);
    if (!isLoading && !token) router.replace("/");
  }, [isLoading, token, router]);

  if (isLoading || !token) return null;
  return <>{children}</>;
}
