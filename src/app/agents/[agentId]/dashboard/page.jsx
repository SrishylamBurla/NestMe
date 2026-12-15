"use client";

import { useParams, useRouter } from "next/navigation";
import { skipToken } from "@reduxjs/toolkit/query";
import BusinessAnalytics from "@/components/discovery/BusinessAnalytics";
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
  const router = useRouter();
  const params = useParams();

  // ✅ FIXED
  const { data, isLoading: userLoading } = useGetMeQuery();
  const user = data?.user;

  const agentId =
    params?.agentId || user?.agentProfileId;

  // 🚦 Prevent invalid agentId requests
  const { data: propertiesData } =
    useGetAgentPropertiesQuery(agentId ?? skipToken);

  const { data: leadsData } =
    useGetAgentLeadsQuery(agentId ?? skipToken);

  if (userLoading) {
    return (
      <div className="p-6">
        <p>Loading dashboard...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="p-6">
        <p>Not logged in</p>
      </div>
    );
  }

  if (!agentId) {
    return (
      <div className="p-6">
        <p>Invalid Agent</p>
      </div>
    );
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
    <div className="bg-[#f6f8fb] min-h-screen max-w-5xl mx-auto pb-28  mobile-safe-top font-sans">

      {/* ✅ FIXED: pass correct user */}
      <DashboardHeader user={user} />

      {/* STATS */}
      <StatsScroll
        activeListings={activeListings}
        pendingListings={pendingListings}
        newLeads={newLeads}
      />

      <ProfileStats />
      <div className="px-4 py-3"><BusinessAnalytics/></div>

      {/* ACTIONS */}
      <QuickActions agentId={agentId} />
      <div className="px-4 py-3"><button onClick={()=>router.push("/site-visits")} className="w-full rounded-xl border border-teal-200 bg-white px-4 py-3 text-left font-semibold text-teal-800">Manage property visits →</button></div>

      {/* PREVIEWS */}
      <LeadsPreview agentId={agentId} />
      <PropertiesPreview agentId={agentId} />

      <BottomNav />
    </div>
  );
}
