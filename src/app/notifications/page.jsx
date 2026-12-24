"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import NotificationInbox from "@/components/NotificationInbox";

export default function NotificationsPage() {
  const { user, isLoading, isError, refetch } = useAuth();
  return <main className="min-h-screen bg-slate-50 pb-32">
    <header className="bg-gradient-to-br from-[#102438] to-[#094b4a] px-4 pb-14 pt-5 text-white">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="text-sm font-semibold text-[#f0c480]">← NestMe home</Link>
        <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">Notifications</h1>
        <p className="mt-2 text-sm leading-6 text-slate-200">Updates on your properties, enquiries, visits and saved searches.</p>
      </div>
    </header>
    <div className="mx-auto -mt-8 max-w-3xl px-3 sm:px-0">
      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-6">
        {user?._id ? <NotificationInbox key={user._id} userId={user._id} /> :
          isLoading ? <p role="status">Checking your account…</p> :
          isError ? <p>Unable to load your account. <button className="underline" onClick={refetch}>Retry</button> or <Link className="underline" href="/login?next=%2Fnotifications">sign in</Link>.</p> :
          <Link className="font-semibold text-teal-800" href="/login?next=%2Fnotifications">Sign in to view notifications →</Link>}
      </div>
    </div>
  </main>;
}
