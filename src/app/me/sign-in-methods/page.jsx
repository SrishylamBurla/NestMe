"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, KeyRound, Mail, Smartphone, ShieldCheck } from "lucide-react";
import { initializeApp, getApps } from "firebase/app";
import {
  browserPopupRedirectResolver, GoogleAuthProvider, initializeAuth, inMemoryPersistence,
  RecaptchaVerifier, signInWithPhoneNumber, signInWithPopup, signOut,
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useAuth } from "@/hooks/useAuth";

function proofAuth() {
  const name = "nestme-link";
  const app = getApps().find(item => item.name === name) || initializeApp(auth.app.options, name);
  return initializeAuth(app, { persistence: inMemoryPersistence, popupRedirectResolver: browserPopupRedirectResolver });
}

const button = "rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60";
const input = "mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-base text-slate-900 focus:outline-teal-700";
const names = { google: "Google", phone: "Mobile number", password: "Email and password" };

function LinkForm({ user, target, cancel, complete }) {
  const [step, setStep] = useState(user.hasPassword ? "password" : target === "google" ? "phone" : "google");
  const [phone, setPhone] = useState(user.phone || "");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const container = useRef(null), verifier = useRef(null), confirmation = useRef(null);
  const proof = useRef({});
  const controller = useRef(null);
  useEffect(() => () => {
    controller.current?.abort();
    verifier.current?.clear();
    proof.current = {};
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError("");
    if (step === "password") {
      proof.current = { currentPassword: event.currentTarget.elements.password.value };
      setStep(target);
      return;
    }
    setBusy(true);
    const request = new AbortController();
    controller.current = request;
    try {
      const client = proofAuth();
      let credential;
      if (step === "google") {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        credential = await signInWithPopup(client, provider);
      } else if (!sent) {
        verifier.current = new RecaptchaVerifier(client, container.current, { size: "invisible" });
        try {
          confirmation.current = await signInWithPhoneNumber(client, "+91" + phone, verifier.current);
          setSent(true);
        } finally {
          verifier.current?.clear();
          verifier.current = null;
        }
        return;
      } else {
        credential = await confirmation.current.confirm(code);
        setCode("");
        setSent(false);
      }
      let idToken;
      try { idToken = await credential.user.getIdToken(true); }
      finally { await signOut(client); }
      if (request.signal.aborted) return;
      if (step !== target) {
        proof.current = { currentIdToken: idToken };
        setStep(target);
        return;
      }
      const response = await fetch("/api/auth/link", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: target, idToken, ...proof.current }), signal: request.signal,
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        setError(result.message || "Could not link this method. Try again.");
        proof.current = {};
        setStep(user.hasPassword ? "password" : target === "google" ? "phone" : "google");
        return;
      }
      proof.current = {};
      complete(target);
    } catch (err) {
      if (request.signal.aborted) return;
      const messages = {
        "auth/popup-closed-by-user": "Google sign-in was cancelled.",
        "auth/popup-blocked": "Allow pop-ups for NestMe and try again.",
        "auth/invalid-verification-code": "Check the six-digit code and try again.",
        "auth/code-expired": "The code expired. Request a new one.",
        "auth/too-many-requests": "Too many attempts. Please wait before trying again.",
      };
      setError(messages[err.code] || "Could not finish verification. Check your connection and try again.");
    } finally { setBusy(false); }
  }

  return <form onSubmit={submit} className="mt-4 space-y-4 rounded-2xl bg-slate-50 p-4">
    <p className="text-xs font-bold uppercase tracking-widest text-teal-800">
      {step === target ? "2 of 2 · Link " + names[target] : "1 of 2 · Confirm your account"}
    </p>
    {step === "password" && <label className="block text-sm font-medium">Current NestMe password
      <input className={input} name="password" autoComplete="current-password" type="password" required />
      <span className="mt-2 block text-xs text-slate-600">We check your password when you finish the next step.</span>
    </label>}
    {step === "google" && <p className="text-sm">{user.email ? "Choose " + user.email + " in the Google window." : "Choose a Gmail address you control. It will also become your recovery email."}</p>}
    {step === "phone" && <>
      <label className="block text-sm font-medium">Indian mobile number (+91)
        <input className={input} type="tel" inputMode="numeric" required pattern="[6-9][0-9]{9}" maxLength={10}
          value={phone} readOnly={!!user.phone || sent || busy} onChange={e=>setPhone(e.target.value.replace(/\D/g,""))} />
      </label>
      {sent && <label className="block text-sm font-medium">Six-digit SMS code
        <input className={input} autoComplete="one-time-code" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e=>setCode(e.target.value)} />
      </label>}
      <div ref={container} />
      {sent && <button type="button" disabled={busy} className="text-sm font-semibold text-teal-800" onClick={()=>{setSent(false);setCode("");setError("");}}>Request a new code</button>}
    </>}
    {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    <div className="flex flex-wrap items-center gap-4">
      <button className={button} disabled={busy}>{busy ? "Please wait…" : step === "password" ? "Continue" : step === "google" ? "Continue with Google" : sent ? "Verify code" : "Send SMS code"}</button>
      <button type="button" className="text-sm font-semibold" onClick={cancel} disabled={busy}>Cancel</button>
    </div>
  </form>;
}

export default function SignInMethods() {
  const { user, isLoading, refetch } = useAuth();
  const [target, setTarget] = useState("");
  const [notice, setNotice] = useState("");
  function complete(method) {
    setNotice(names[method] + " linked. Other sessions will need to sign in again.");
    setTarget("");
    refetch();
  }
  return <main className="min-h-screen bg-slate-50 pb-28 text-slate-900">
    <header className="bg-gradient-to-r from-[#11253b] to-[#0b4546] text-white">
      <div className="mx-auto max-w-2xl px-5 pb-10 pt-5">
        <Link href="/me" className="inline-flex items-center gap-2 text-sm font-semibold text-[#f2c680]"><ArrowLeft size={16}/> Back to profile</Link>
        <h1 className="mt-6 text-3xl font-bold tracking-tight">Sign-in methods</h1>
        <p className="mt-2 text-sm leading-6 text-teal-50">Use one NestMe account for your listings, saved homes and dashboard.</p>
      </div>
    </header>
    <div className="mx-auto -mt-4 max-w-2xl space-y-4 px-4">
      {notice && <p role="status" className="rounded-xl bg-teal-100 p-4 text-sm text-teal-900">{notice}</p>}
      {isLoading ? <p className="rounded-2xl bg-white p-5">Checking account…</p> : !user ? <Link className="block rounded-2xl bg-white p-5 text-teal-800" href="/login?next=%2Fme%2Fsign-in-methods">Sign in to manage your account →</Link> :
        !user.signInMethods ? <p className="rounded-xl bg-white p-5">Sign-in settings are unavailable. Refresh to try again.</p> :
        <>
          {Object.entries({ password: KeyRound, google: Mail, phone: Smartphone }).map(([key, Icon])=>{
            const linked = user.signInMethods[key];
            return <section key={key} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Icon size={22} aria-hidden className="shrink-0 text-teal-700"/>
                  <div className="min-w-0"><h2 className="font-semibold">{names[key]}</h2>
                    <p className="break-words text-sm text-slate-600">{key === "phone" ? (user.phone ? "+91 " + user.phone : "Sign in with an SMS code") : key === "google" && !linked ? "Use your Google account" : user.email || "Link Google to add an email"}</p>
                  </div>
                </div>
                {linked ? <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800">Enabled</span> :
                 key === "password" ? user.email && <Link href="/forgot-password" className="text-sm font-semibold text-teal-800">Set by email →</Link> :
                 !target && <button className={button} onClick={()=>{setNotice("");setTarget(key);}}>{key === "google" ? "Link Google" : "Verify mobile"}</button>}
              </div>
              {target === key && <LinkForm user={user} target={key} cancel={()=>setTarget("")} complete={complete}/>}
            </section>;
          })}
          <p className="flex gap-3 px-2 text-sm leading-6 text-slate-600"><ShieldCheck className="mt-1 shrink-0 text-teal-700" size={19}/>Only link methods you control. Each enabled method can open your account. Linking signs you out on other devices.</p>
        </>}
    </div>
  </main>;
}
