"use client";

import { useCallback, useRef, useState } from "react";
import { useDispatch } from "@/store/context";
import toast from "react-hot-toast";
import { authApi, useLogoutMutation } from "@/store/services/authApi";
import { completeSignOut } from "@/lib/signOutFlow";

export function useSignOut() {
  const [logout] = useLogoutMutation();
  const dispatch = useDispatch();
  const busy = useRef(false);
  const [signingOut, setSigningOut] = useState(false);

  const signOut = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setSigningOut(true);
    try {
      await completeSignOut({
        request: () => logout().unwrap(),
        clearClient: async () => {
          // Firebase browser identity is separate from the NestMe server cookie.
          // A local Firebase failure must not reverse a successful server logout.
          try {
            const [{ signOut: firebaseSignOut }, { auth }] = await Promise.all([
              import("firebase/auth"), import("@/lib/firebase"),
            ]);
            await firebaseSignOut(auth);
          } catch {
            // The server cookie has already been cleared.
          }
          try { localStorage.removeItem("google_email"); } catch {}
          dispatch(authApi.util.resetApiState());
        },
        // A full replacement creates a new Redux store and eliminates stale
        // cached authenticated screens and the login redirect race.
        navigate: () => window.location.replace("/login"),
      });
    } catch (err) {
      toast.error(err?.data?.message || "Unable to sign out. Please try again.");
      busy.current = false;
      setSigningOut(false);
    }
  }, [logout, dispatch]);

  return { signOut, signingOut };
}
