"use client";

import { useState } from "react";
import AuthLayout from "@/components/AuthLayout";
import Input from "@/components/Input";
import Button from "@/components/Button";

export default function ForgotPasswordPage() {
    const [email, setEmail] = useState("");
    const [msg, setMsg] = useState("");

    const [loading, setLoading] = useState(false);
    const handleSubmit = async (e) => {
        e.preventDefault();

        if (loading) return;
        setLoading(true);
        setMsg("");
        try {
            const res = await fetch("/api/auth/forgot-password", {
                method: "POST", headers: {"Content-Type":"application/json"},
                body: JSON.stringify({email:email.trim()}),
            });
            const data = await res.json();
            setMsg(data.message || "Unable to send the link.");
        } catch { setMsg("Connection failed. Try again."); }
        finally { setLoading(false); }
    };

    return (
        <AuthLayout title="Forgot Password">
            <form onSubmit={handleSubmit} className="space-y-4 px-6 pb-6">
                <Input
                    label="Email"
                    type="email" required autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                />

                {msg && (
                    <p role="status" className="text-sm text-white text-center">{msg}</p>
                )}

                <Button disabled={loading}>{loading ? "Sending…" : "Send reset link"}</Button>
            </form>
        </AuthLayout>
    );
}