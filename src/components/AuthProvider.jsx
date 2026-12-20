"use client";

import { usePathname } from "next/navigation";
import { useGetMeQuery } from "@/store/services/authApi";

const publicRoutes = new Set(["/auth", "/login", "/register", "/forgot-password", "/privacy-policy", "/delete-account"]);

export default function AuthProvider({ children }) {
  const path = usePathname();
  const { isLoading } = useGetMeQuery();
  const isPublic = publicRoutes.has(path) || path?.startsWith("/reset-password/");
  if (!isPublic && isLoading) return null;
  return children;
}
