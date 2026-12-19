"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { skipToken } from "@reduxjs/toolkit/query";
import ProfileStats from "@/components/profile/ProfileStats";
import {
  useGetAgentPropertiesQuery,
  useGetAgentLeadsQuery,
} from "@/store/services/agentApi";

import { useGetMeQuery } from "@/store/services/authApi";

import DashboardHeader from "@/components/agent/DashboardHeader";
import StatsScroll from "@/components/agent/StatsScroll";
import QuickActions from "@/components/agent/QuickActions";
import LeadsPreview from "@/components/agent/LeadsPreview";
import PropertiesPreview from "@/components/agent/PropertiesPreview";
import BottomNav from "@/components/agent/BottomNav";
import Appointments from "@/components/agent/Appointments";

export default function AgentDashboardPage() {
  const params = useParams();

  // ✅ FIXED
  const { data, isLoading: userLoading, isFetching: checkingAccount, isError: userError } = useGetMeQuery(undefined, { refetchOnMountOrArgChange: true });
  const user = data?.user;

  const agentId =
    params?.agentId || user?.agentProfileId;

  // A subscribed agent may open only their own dedicated workspace.
  const canAccess = !userError && user?.role === "agent" &&
    !!user.agentProfileId && String(user.agentProfileId) === String(agentId);
  const { data: propertiesData } =
    useGetAgentPropertiesQuery(canAccess ? agentId : skipToken);

  const { data: leadsData } =
    useGetAgentLeadsQuery(canAccess ? agentId : skipToken);

  if (userLoading || (checkingAccount && !user)) {
    return (
      <div className="p-6">
        <p>Loading dashboard...</p>
      </div>
    );
  }

  if (!canAccess) {
    const href = user?.role === "agent" ? "/me" : user?.role === "admin" ? "/admin/dashboard" : user ? "/subscribe" : "/login";
    const label = user?.role === "agent" ? "Open your account" : user?.role === "admin" ? "Admin dashboard" : user ? "View subscription plans" : "Sign in";
    return <main className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border bg-white p-6 shadow-sm">
        <h1 className="text-xl font-bold">Agent dashboard</h1>
        <p className="mt-2 text-sm text-slate-600">This workspace is available to the subscribed agent who owns it.</p>
        <Link href={href} className="mt-5 block rounded-xl bg-teal-700 px-4 py-3 text-center font-semibold text-white">{label}</Link>
        <Link href="/" className="mt-3 block text-center text-sm font-semibold text-teal-700">Back to NestMe</Link>
      </div>
    </main>;
  }

  const properties = propertiesData?.properties || [];
  const leads = leadsData?.leads || [];

  const activeListings = properties.filter(
    (p) =>
      p.approvalStatus === "approved" &&
      p.listingStatus === "available"
  ).length;

  const pendingListings = properties.filter(
    (p) => p.approvalStatus === "pending"
  ).length;

  const newLeads = leads.filter(
    (l) => l.status === "new"
  ).length;

  return (
    <div className="bg-slate-50 min-h-screen max-w-7xl mx-auto pb-24 mobile-safe-top font-sans sm:px-4">

      {/* ✅ FIXED: pass correct user */}
      <DashboardHeader user={user} />

      {/* STATS */}
      <StatsScroll
        activeListings={activeListings}
        pendingListings={pendingListings}
        newLeads={newLeads}
      />

      <ProfileStats />

      {/* ACTIONS */}
      <QuickActions agentId={agentId} />
      <div className="grid grid-cols-1 gap-2 px-4 py-3 sm:grid-cols-2">
        <Link href="/site-visits" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-teal-800 hover:border-teal-600">Manage property visits</Link>
        <Link href="/my-leads" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-teal-800 hover:border-teal-600">All my property enquiries</Link>
        <Link href="/my-enquiries" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-teal-800 hover:border-teal-600">Enquiries I sent</Link>
        <Link href="/subscribe" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-teal-800 hover:border-teal-600">Manage subscription</Link>
      </div>

      {/* PREVIEWS */}
      <LeadsPreview agentId={agentId} />
      <PropertiesPreview agentId={agentId} />

      <BottomNav />
    </div>
  );
}
