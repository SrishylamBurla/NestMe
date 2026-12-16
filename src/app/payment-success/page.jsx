"use client";

import { Suspense, useEffect, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import { useVerifyStripeMutation } from "@/store/services/SubscribeApi";
import { useAuth } from "@/hooks/useAuth";

function PaymentSuccessContent() {
  const router = useRouter();
  const params = useSearchParams();
  const sessionId = params.get("session_id");
  const { refetch } = useAuth();
  const [verifyStripe] = useVerifyStripeMutation();
  const verification = useRef(null);

  useEffect(() => {
    if (!sessionId) return;
    let active = true;

    // Reuse the same verification promise for the same session when
    // React re-runs this effect or its development Strict Mode check.
    if (verification.current?.sessionId !== sessionId) {
      verification.current = {
        sessionId,
        promise: verifyStripe(sessionId).unwrap(),
      };
    }
    const task = verification.current;

    async function completeVerification() {
      try {
        const res = await task.promise;
        if (!active) return;
        if (res.success) {
          toast.success("Payment Successful");
          await refetch();
          if (active) router.push(`/agents/${res.agentProfileId}/dashboard`);
        } else {
          toast.error("Verification Failed");
        }
      } catch {
        if (active) toast.error("Verification Failed");
      }
    }
    completeVerification();
    return () => { active = false; };
  }, [sessionId, verifyStripe, refetch, router]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      {sessionId ? "Verifying Payment..." : "Missing payment session."}
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Verifying Payment...</div>}>
      <PaymentSuccessContent />
    </Suspense>
  );
}
