"use client";

import { useSignOut } from "@/hooks/useSignOut";
import { useRouter } from "next/navigation";

export default function ProfileFooter() {
  const { signOut, signingOut } = useSignOut();
  const router = useRouter();

  const handleLogout = () => signOut();

  const handleDeleteAccount = () => {
    router.push("https://www.nestme.in/delete-account");
  };

  return (
    <div className="px-4 pt-8 pb-10 space-y-4">

      <button
        onClick={handleLogout}
        disabled={signingOut}
        className="w-full py-3 rounded-full bg-gradient-to-r from-red-500 to-pink-600 text-white font-semibold shadow-lg"
      >
        {signingOut ? "Signing out…" : "Log out"}
      </button>

      <button
        onClick={handleDeleteAccount}
        className="w-full py-3 rounded-full bg-slate-800 text-red-400 font-semibold border border-red-500/30"
      >
        Delete Account
      </button>

      <p className="text-center text-xs text-slate-500">
        NestMe v2.4.1
      </p>
    </div>
  );
}