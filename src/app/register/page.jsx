"use client";

import { useRef, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useDispatch } from "react-redux";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { auth, initAuth } from "@/lib/firebase";
import { authApi } from "@/store/services/authApi";
import { authIntentHref, listingDestination } from "@/lib/listingNavigation";
import AuthLayout from "@/components/AuthLayout";

const field = "mt-1.5 block h-12 w-full min-w-0 rounded-xl border border-white/25 bg-white/10 px-3 text-base text-white outline-none focus:ring-2 focus:ring-teal-300";
const primary = "w-full min-h-12 rounded-xl bg-teal-700 px-3 font-semibold text-white hover:bg-teal-800 disabled:opacity-60";

async function post(path, body) {
  const response = await fetch("/api/auth/" + path, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Please try again.");
  return data;
}

export default function RegisterPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const lock = useRef(false);
  const [busy, setBusy] = useState("");
  const [email, setEmail] = useState("");
  const [challenge, setChallenge] = useState("");
  const [code, setCode] = useState("");
  const [wait, setWait] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function run(action, body) {
    if (lock.current) return;
    lock.current = true;
    setBusy(action);
    setError("");
    try {
      let result;
      if (action === "google") {
        await initAuth();
        const signIn = await signInWithPopup(auth, new GoogleAuthProvider());
        result = await post("google-login", { idToken: await signIn.user.getIdToken() });
      } else {
        result = await post("register", { action, email: email.trim(), ...body });
        if (action === "send") {
          if (!result.challengeId) throw new Error("Verification is unavailable. Try again later.");
          setChallenge(result.challengeId);
          setWait(60);
          setCode("");
          return;
        }
      }
      if (!result.id) throw new Error("Please sign in to continue.");
      window.ReactNativeWebView?.postMessage(JSON.stringify({type:"USER_DATA",userId:result.id}));
      dispatch(authApi.util.resetApiState());
      router.replace(listingDestination(window.location.search));
    } catch (err) {
      if (err.code !== "auth/popup-closed-by-user") {
        setError(err.code || err instanceof TypeError ? "Could not connect. Please try again." : err.message);
      }
    } finally {
      setBusy("");
      lock.current = false;
    }
  }

  function submit(event) {
    event.preventDefault();
    if (!challenge) return run("send");
    const data = new FormData(event.currentTarget);
    return run("verify", { challengeId: challenge, otp: code, name: data.get("name"), password: data.get("password") });
  }

  return (
    <AuthLayout title={challenge ? "Verify your email" : "Create your NestMe account"}>
      <div className="space-y-5 px-5 pb-6 sm:px-7">
        <form className="space-y-4" onSubmit={submit}>
          {challenge ? (
            <>
              <p role="status" className="break-words text-sm leading-relaxed text-white/85">
                Check <strong>{email}</strong> for a six-digit code. It expires in 10 minutes.
                If you already have an account, the email explains how to sign in.
              </p>
              <label className="block text-sm font-medium">Verification code
                <input className={field + " tracking-[0.3em]"} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,"").slice(0,6))} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required />
              </label>
              <div className="flex flex-wrap justify-between gap-3 text-sm text-teal-200">
                <button type="button" disabled={!!busy} onClick={()=>{setChallenge("");setCode("");setError("");}}>Change email</button>
                <button type="button" disabled={!!busy || wait>0} onClick={()=>run("send")}>{wait ? `Resend in ${wait}s` : "Resend code"}</button>
              </div>
              <label className="block text-sm font-medium">Full name
                <input className={field} name="name" autoComplete="name" maxLength={100} required />
              </label>
              <label className="block text-sm font-medium">Create a password
                <input className={field} name="password" type="password" autoComplete="new-password" minLength={8} required />
                <span className="mt-1 block text-xs text-white/75">Use at least 8 characters.</span>
              </label>
            </>
          ) : (
            <label className="block text-sm font-medium">Email address
              <input className={field} type="email" autoComplete="email" required maxLength={254} value={email} disabled={!!busy} onChange={e=>setEmail(e.target.value)} />
            </label>
          )}
          {error && <p role="alert" className="text-sm text-red-200">{error}</p>}
          <button disabled={!!busy} className={primary}>{busy === "send" ? "Sending…" : busy === "verify" ? "Verifying…" : challenge ? "Verify and create account" : "Send verification code"}</button>
        </form>
        {!challenge && <button type="button" onClick={()=>run("google")} disabled={!!busy} className="min-h-12 w-full rounded-xl bg-white font-semibold text-slate-900 disabled:opacity-60">{busy === "google" ? "Connecting…" : "Continue with Google"}</button>}
        <p className="text-center text-sm text-white/85">Already registered?{" "}
          <button type="button" className="font-semibold text-teal-200" onClick={()=>router.replace(authIntentHref("/login",window.location.search))}>Sign in</button>
        </p>
        <p className="text-center text-xs text-white/75">Learn how we use your information in our <Link className="underline" href="/privacy-policy">Privacy Policy</Link>.</p>
      </div>
    </AuthLayout>
  );
}
