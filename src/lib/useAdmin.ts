"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getBackend, type AuthUser } from "./data";
import { currentPath } from "./urls";

/** undefined = still checking; null = signed out (redirects to the login page) */
export function useAdmin(redirect = true) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | undefined>(undefined);
  useEffect(() => {
    return getBackend().onAuth((u) => {
      setUser(u);
      if (!u && redirect) {
        router.replace(`/admin/login?next=${encodeURIComponent(currentPath())}`);
      }
    });
  }, [redirect, router]);
  return user;
}
