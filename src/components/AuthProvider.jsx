"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useGetMeQuery } from "@/store/services/authApi";
import { AuthSessionContext } from "@/hooks/useAuth";

const publicRoutes = new Set(["/", "/explore", "/about", "/locality-insights", "/rental-finder", "/auth", "/login", "/register", "/forgot-password", "/privacy-policy", "/delete-account"]);

export default function AuthProvider({ children }) {
  const path = usePathname();
  const previousPath = useRef(path);
  const { data, isLoading, isFetching, isError, refetch } = useGetMeQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  useEffect(() => {
    if (previousPath.current === path) return;
    previousPath.current = path;
    refetch();
  }, [path, refetch]);

  const session = {
    user: isError ? null : data?.user || null,
    isLoading: isLoading || isFetching,
    isError,
    refetch,
  };
  const isPublic = publicRoutes.has(path) || path?.startsWith("/properties/") || path?.startsWith("/reset-password/");
  return (
    <AuthSessionContext.Provider value={session}>
      {!isPublic && isLoading ? <p role="status" className="p-5 text-sm text-slate-600">Loading account…</p> : children}
    </AuthSessionContext.Provider>
  );
}
