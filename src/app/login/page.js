"use client";
import { readAuthResponse } from "@/lib/readAuthResponse";
export const dynamic = "force-dynamic";
import { useLoginMutation } from "@/store/services/authApi";
import { useRouter } from "next/navigation";
import { useState, useEffect, useRef, useCallback } from "react";
import AuthLayout from "@/components/AuthLayout";
import Input from "@/components/Input";
import Button from "@/components/Button";
import { useDispatch } from "@/store/context";
import { authApi } from "@/store/services/authApi";
import { signInWithRedirect } from "firebase/auth";
import { initAuth } from "@/lib/firebase";
import { auth } from "@/lib/firebase";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import Image from "next/image";
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
} from "firebase/auth";

import { useAuth } from "@/hooks/useAuth";
import { authIntentHref, listingDestination } from "@/lib/listingNavigation";

export default function LoginPage() {

  // const [isMobileApp, setIsMobileApp] = useState(false);
  const router = useRouter();
  const [login, { isLoading }] = useLoginMutation();
  const dispatch = useDispatch();
  const [form, setForm] = useState({ email: "", password: "" });
  const [challenge,setChallenge] = useState("");
  const [checkingCode,setCheckingCode] = useState(false);
  const [notice,setNotice] = useState("");
  const [sending,setSending] = useState(false);
  const [phone, setPhone] = useState("");
  const [confirm, setConfirm] = useState(null);
  const [mode, setMode] = useState("email");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [otpSent, setOtpSent] = useState(false);

  // useEffect(() => {
  //   if (typeof window !== "undefined" && window.ReactNativeWebView) {
  //     setIsMobileApp(true);
  //   }
  // }, []);

  const isMobileApp =
    typeof window !== "undefined" && window.ReactNativeWebView;
  const { user, isLoading: checkingSession } = useAuth();

  // Both the login request and the auth refresh can complete. Navigate only once
  // and replace the login entry rather than adding duplicate history entries.
  const didNavigate = useRef(false);
  const finishLogin = useCallback(() => {
    if (didNavigate.current) return;
    didNavigate.current = true;
    router.replace(listingDestination(window.location.search));
  }, [router]);

  useEffect(() => {
    if (user && !checkingSession) finishLogin();
  }, [user, checkingSession, finishLogin]);

  useEffect(() => {
    initAuth();
  }, []);



  const inputsRef = useRef([]);
  const handleOtpChange = (value, index) => {
    if (!/^[0-9]?$/.test(value)) return;

    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);
    if (newOtp.every(Boolean)) void verifyOtp(newOtp);

    // move to next
    if (value && index < 5) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (e, index) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
  };

  // ================= EMAIL LOGIN =================
  const submitHandler = async (e) => {
    e.preventDefault();
    setNotice("");

    try {
      await login({
        email: form.email.trim(),
        password: form.password,
      }).unwrap();

      dispatch(authApi.util.resetApiState()); // 🔥 refresh user
      finishLogin();
    } catch (err) {
      if(err?.data?.code==="ADMIN_TOTP"){
        setForm({email:"",password:""});
        setChallenge(err.data.challenge);
        return;
      }
      setNotice(err?.data?.message || "Unable to sign in.");
    }
  };

  // ================= SEND OTP =================
  const sendOtp = async () => {
    try {
      if (sending || otpSent) return;
      if (!/^[6-9]\d{9}$/.test(phone)) return setNotice("Enter a 10-digit Indian mobile number.");
      setSending(true);
      setNotice("");
      setConfirm(null);
      setOtp(Array(6).fill(""));

      const confirmation = await signInWithPhoneNumber(
        auth,
        "+91" + phone,
        window.recaptchaVerifier
      );

      setConfirm(confirmation);
      setOtpSent(true); // 🔥 mark as sent
    } catch (err) {
      setNotice("The code could not be sent. Check the number and try again.");
      window.recaptchaVerifier?.clear();
      window.recaptchaVerifier = new RecaptchaVerifier(auth, "recaptcha", { size: "invisible" });
    } finally {
      setSending(false);
    }
  };

  // ================= VERIFY OTP =================
  const verifyingOtp = useRef(false);
  async function verifyOtp(digits) {
    if (!confirm || digits.some((digit) => digit === "") || verifyingOtp.current) return;
    verifyingOtp.current = true;
    try {
      const finalCode = digits.join("");
      const result = await confirm.confirm(finalCode);

      const res = await fetch("/api/auth/phone-login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({ idToken: await result.user.getIdToken() }),
      });

      const data = await readAuthResponse(res);

      if(data.code==="ADMIN_TOTP"){setChallenge(data.challenge);return;}
      if (!res.ok) throw new Error(data.message || "Sign-in failed. Please retry.");



      if(!data.success || !data.id) throw new Error("Sign-in was not confirmed. Please retry.");
      dispatch(authApi.util.resetApiState()); // 🔥 IMPORTANT
      finishLogin();
    } catch (err) {
      setNotice(err.code ? "The code is incorrect or expired. Try again." : err.message);
      setOtp(Array(6).fill(""));
      inputsRef.current[0]?.focus();
    } finally {
      verifyingOtp.current = false;
    }
  }

  // ================= GOOGLE LOGIN =================

  const googleLogin = async () => {
    try {
      const isMobile =
        typeof window !== "undefined" && window.ReactNativeWebView;

      // 🚫 BLOCK MOBILE COMPLETELY
      if (isMobile) {
        alert("Google login is available only on website");
        return;
      }

      setNotice("");
      const provider = new GoogleAuthProvider();

      const result = await signInWithPopup(auth, provider);

      const user = result.user;

      const res=await fetch("/api/auth/google-login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({idToken:await user.getIdToken()})});
      const data=await readAuthResponse(res);
      if(!res.ok){
        if(data.code==="ADMIN_TOTP"){setNotice("");setChallenge(data.challenge);return;}
        throw new Error(data.message || "Sign-in failed. Please retry.");
      }
      if(!data.success || !data.id) throw new Error("Sign-in was not confirmed. Please retry.");
      dispatch(authApi.util.resetApiState());
      finishLogin();

    } catch (err) {
      if (err.code === "auth/popup-closed-by-user") return setNotice("The Google window closed before sign-in finished. Please try again.");

      setNotice(err.code || err instanceof TypeError ? "Google sign-in could not be completed. Please try again." : err.message);
    }
  };
  
  // ================= RECAPTCHA =================
  useEffect(() => {
    if (mode !== "phone") return;

    if (window.recaptchaVerifier) {
      window.recaptchaVerifier.clear();
    }

    window.recaptchaVerifier = new RecaptchaVerifier(
      auth,
      "recaptcha",
      { size: "invisible" }
    );
    return () => {
      window.recaptchaVerifier?.clear();
      window.recaptchaVerifier = undefined;
    };
  }, [mode]);

  useEffect(() => {
    if (!otpSent) return;
    const timer = setTimeout(() => setOtpSent(false), 30000);
    return () => clearTimeout(timer);
  }, [otpSent]);

  async function verifyAdmin(e){
    e.preventDefault();
    if(checkingCode)return;
    const code=e.currentTarget.elements.code.value;
    e.currentTarget.reset();
    setCheckingCode(true);
    setNotice("");
    try{
      const r=await fetch("/api/auth/admin-verify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({challenge,code})});
      const result=await readAuthResponse(r);
      if(!r.ok||!result.success){setNotice(result.message||"Verification failed.");return;}
      dispatch(authApi.util.resetApiState());
      finishLogin();
    }catch(err){setNotice(err instanceof TypeError ? "Unable to verify. Please try again." : err.message);}
    finally{setCheckingCode(false);}
  }

  if(challenge)return <AuthLayout>
    <form onSubmit={verifyAdmin} className="mx-auto w-full max-w-md space-y-4 rounded-3xl bg-white p-6 text-slate-900 shadow-xl">
      <p className="text-xs font-bold uppercase tracking-widest text-teal-700">NestMe · Administrator</p>
      <h1 className="text-2xl font-bold">Two-step verification</h1>
      <p className="text-sm text-slate-600">Enter the six-digit code from your authenticator app within five minutes.</p>
      <label className="block text-sm font-semibold">Authenticator code
        <input required name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} className="mt-2 w-full rounded-xl border p-3 text-center text-xl tracking-widest" />
      </label>
      {notice&&<p role="alert" className="text-sm text-red-700">{notice}</p>}
      <button disabled={checkingCode} className="w-full rounded-xl bg-teal-700 p-3 font-bold text-white">{checkingCode?"Checking…":"Verify and sign in"}</button>
      <button disabled={checkingCode} type="button" className="w-full text-sm text-teal-800" onClick={()=>{setChallenge("");setNotice("");setOtpSent(false);setMode("email");}}>Back to sign in</button>
    </form>
  </AuthLayout>;

  return (
    <AuthLayout>
      {/* <div className="flex items-center justify-center"> */}

      <div className="w-full max-w-md p-6 space-y-6">

        {/* HEADER */}
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold text-white">
            Welcome to NestMe
          </h1>
          <p className="text-sm text-white/70">
            Find your next home effortlessly
          </p>
        </div>

        {notice && <p role="alert" className="text-sm text-red-200 text-center">{notice}</p>}

        {/* GOOGLE LOGIN */}
        {!isMobileApp && (
          <>
            <button
              onClick={googleLogin}
              className="w-full h-12 rounded-xl bg-white text-black font-semibold flex items-center justify-center gap-2 hover:scale-[1.02] transition"
            >
              <Image
                src="/icons/google.png"
                alt="Google"
                width={20}
                height={20}
              />
              Continue with Google
            </button>

            {/* DIVIDER */}
            <div className="flex items-center gap-3">
              <div className="flex-1 h-px bg-white/20" />
              <span className="text-white/60 text-xs">OR</span>
              <div className="flex-1 h-px bg-white/20" />
            </div>
          </>
        )}

        {/* TOGGLE */}
        <div className="flex bg-white/10 rounded-xl p-1">
          <button
            disabled={sending} onClick={() => {setNotice("");setMode("phone");}}
            className={`flex-1 py-2 rounded-lg text-sm ${mode === "phone"
              ? "bg-white text-black font-semibold"
              : "text-white/70"
              }`}
          >
            Phone
          </button>

          <button
            disabled={sending} onClick={() => {setNotice("");setMode("email");}}
            className={`flex-1 py-2 rounded-lg text-sm ${mode === "email"
              ? "bg-white text-black font-semibold"
              : "text-white/70"
              }`}
          >
            Email
          </button>
        </div>

        {/* PHONE */}
        {mode === "phone" && (
          <div className="space-y-3">
            <Input
              label="Phone Number"
              value={phone}
              inputMode="tel" disabled={sending} onChange={(e) => {setPhone(e.target.value.replace(/\D/g,"").slice(0,10));setConfirm(null);setOtp(Array(6).fill(""));setNotice("");}}
            />

            <button
              onClick={sendOtp}
              disabled={otpSent || sending}
              className={`w-full h-11 rounded-xl font-semibold transition ${otpSent
                ? "bg-green-500 text-white cursor-not-allowed"
                : "bg-white text-black hover:scale-[1.02]"
                }`}
            >
              {sending ? "Sending…" : otpSent ? "Code sent" : confirm ? "Resend code" : "Send code"}
            </button>

            <div id="recaptcha" className="hidden"></div>

            {confirm && <>
            <div className="flex justify-center gap-1 mt-2">
              {otp.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => (inputsRef.current[index] = el)}
                  type="text"
                  inputMode="numeric" aria-label={`Code digit ${index+1}`}
                  maxLength="1"
                  value={digit}
                  onChange={(e) => handleOtpChange(e.target.value, index)}
                  onKeyDown={(e) => handleKeyDown(e, index)}
                  className="
        min-w-0 w-10 h-10
        text-center text-lg font-semibold
        rounded-xl
        bg-white/10
        border border-white/20
        text-white
        focus:outline-none focus:ring-2 focus:ring-teal-500
        transition
      "
                />
              ))}
            </div>

            <button
              onClick={() => verifyOtp(otp)} disabled={otp.some(digit => !digit)}
              className="w-full h-11 rounded-xl bg-teal-700 text-white font-semibold"
            >
              Verify & Continue
            </button></>}

            <div>
              <p className="text-center text-xs text-white/60 pt-2">
                New here? Just continue
              </p><p className="text-center text-xs text-white/60 pt-2">
                We’ll create your account automatically.
              </p>
            </div>
          </div>
        )}

        {/* EMAIL */}
        {mode === "email" && (
          <form onSubmit={submitHandler} className="space-y-3">
            <Input
              label="Email"
              type="email"
              value={form.email}
              onChange={(e) =>
                setForm({ ...form, email: e.target.value })
              }
            />

            <Input
              label="Password"
              type="password"
              value={form.password}
              onChange={(e) =>
                setForm({ ...form, password: e.target.value })
              }
            />

            <button
              disabled={isLoading}
              className="w-full h-11 rounded-xl bg-teal-700 text-white font-semibold"
            >
              {isLoading ? "Please wait..." : "login"}
            </button>

            <p
              onClick={() => router.push("/forgot-password")}
              className="text-sm text-right text-white/60 cursor-pointer"
            >
              Forgot Password?
            </p>
            <p className="text-sm text-center text-white/60 mt-4">
              Don’t have an account?{" "}
              <span
                className="text-teal-400 cursor-pointer"
                onClick={() => router.replace(authIntentHref("/register", window.location.search))}
              >
                Register
              </span>
            </p>
          </form>
        )}



        {/* FOOTER */}


      </div>
      {/* </div> */}
    </AuthLayout>
  );
}