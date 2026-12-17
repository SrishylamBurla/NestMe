"use client";
export const dynamic = "force-dynamic";
import { useLoginMutation } from "@/store/services/authApi";
import { useRouter } from "next/navigation";
import { useState, useEffect, useRef, useCallback } from "react";
import AuthLayout from "@/components/AuthLayout";
import Input from "@/components/Input";
import Button from "@/components/Button";
import { useDispatch } from "react-redux";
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
  const [login, { isLoading, error }] = useLoginMutation();
  const dispatch = useDispatch();
  const [form, setForm] = useState({ email: "", password: "" });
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

    try {
      const data = await login({
        email: form.email.trim(),
        password: form.password,
      }).unwrap();

      dispatch(authApi.util.resetApiState()); // 🔥 refresh user
      finishLogin();
    } catch (err) {
      console.error(err);
    }
  };

  // ================= SEND OTP =================
  const sendOtp = async () => {
    try {
      if (!phone) return alert("Enter phone");

      const confirmation = await signInWithPhoneNumber(
        auth,
        "+91" + phone,
        window.recaptchaVerifier
      );

      setConfirm(confirmation);
      setOtpSent(true); // 🔥 mark as sent
    } catch (err) {
      console.error("OTP ERROR:", err);
    }
  };

  // ================= VERIFY OTP =================
  const verifyingOtp = useRef(false);
  const verifyOtp = useCallback(async () => {
    if (!confirm || otp.some((digit) => digit === "") || verifyingOtp.current) return;
    verifyingOtp.current = true;
    try {
      const finalCode = otp.join("");
      const result = await confirm.confirm(finalCode);

      const phone = result.user.phoneNumber.replace(/\D/g, "").slice(-10);

      const savedEmail =
        typeof window !== "undefined"
          ? localStorage.getItem("google_email")
          : null;

      const res = await fetch("/api/auth/phone-login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({ idToken: await result.user.getIdToken() }),
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.message);

      localStorage.removeItem("google_email");

      dispatch(authApi.util.resetApiState()); // 🔥 IMPORTANT
      finishLogin();
    } catch (err) {
      console.error(err);
    } finally {
      verifyingOtp.current = false;
    }
  }, [confirm, otp, dispatch, finishLogin]);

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

      await initAuth();

      const provider = new GoogleAuthProvider();

      const result = await signInWithPopup(auth, provider);

      const user = result.user;

      const res=await fetch("/api/auth/google-login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({idToken:await user.getIdToken()})});
      if(!res.ok)throw new Error((await res.json()).message);
      dispatch(authApi.util.resetApiState());
      finishLogin();

    } catch (err) {
      if (err.code === "auth/popup-closed-by-user") return;

      console.error(err);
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
  }, [mode]);

  useEffect(() => {
    if (mode === "phone" && confirm && otp.every((d) => d !== "")) {
      verifyOtp();
    }
  }, [mode, confirm, otp, verifyOtp]);

  useEffect(() => {
    if (!otpSent) return;
    const timer = setTimeout(() => setOtpSent(false), 30000);
    return () => clearTimeout(timer);
  }, [otpSent]);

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

        {error && (<p className="text-sm text-red-400 text-center"> {error?.data?.message || "Invalid credentials"} </p>)}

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
            onClick={() => setMode("phone")}
            className={`flex-1 py-2 rounded-lg text-sm ${mode === "phone"
              ? "bg-white text-black font-semibold"
              : "text-white/70"
              }`}
          >
            Phone
          </button>

          <button
            onClick={() => setMode("email")}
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
              onChange={(e) => setPhone(e.target.value)}
            />

            <button
              onClick={sendOtp}
              disabled={otpSent}
              className={`w-full h-11 rounded-xl font-semibold transition ${otpSent
                ? "bg-green-500 text-white cursor-not-allowed"
                : "bg-white text-black hover:scale-[1.02]"
                }`}
            >
              {otpSent ? "OTP Sent ✓" : "Send OTP / Resend"}
            </button>

            <div id="recaptcha" className="hidden"></div>

            <div className="flex justify-center gap-1 mt-2">
              {otp.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => (inputsRef.current[index] = el)}
                  type="text"
                  maxLength="1"
                  value={digit}
                  onChange={(e) => handleOtpChange(e.target.value, index)}
                  onKeyDown={(e) => handleKeyDown(e, index)}
                  className="
        w-10 h-10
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
              onClick={verifyOtp}
              className="w-full h-11 rounded-xl bg-teal-700 text-white font-semibold"
            >
              Verify & Continue
            </button>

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