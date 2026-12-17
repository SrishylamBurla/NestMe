"use client";

import { useEffect, useRef } from "react";
import { useSignOut } from "@/hooks/useSignOut";

export default function LogoutPage() {
  const { signOut, signingOut } = useSignOut();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    signOut();
  }, [signOut]);

  return <main className="flex min-h-screen items-center justify-center p-4">
    <div className="w-full max-w-sm rounded-2xl border bg-white p-6 text-center shadow-sm">
      <h1 className="text-lg font-bold">Sign out of NestMe</h1>
      <button type="button" onClick={signOut} disabled={signingOut} className="mt-4 w-full rounded-xl bg-teal-700 px-4 py-3 font-semibold text-white disabled:opacity-60">{signingOut ? "Signing out…" : "Sign out"}</button>
    </div>
  </main>;
}
