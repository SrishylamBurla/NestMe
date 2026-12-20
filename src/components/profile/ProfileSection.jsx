
"use client";

import { useRouter } from "next/navigation";

function Row({ icon, title, link }) {
  const router = useRouter();

  return (
    <button
      onClick={() => router.push(link)}
      className="w-full flex items-center justify-between p-4 hover:bg-slate-700 transition"
    >
      <div className="flex items-center gap-4">
        <div className="h-10 w-10 rounded-full bg-slate-700 flex items-center justify-center text-teal-400">
          <span className="material-symbols-outlined">
            {icon}
          </span>
        </div>

        <p className="text-sm font-medium">
          {title}
        </p>
      </div>

      <span className="material-symbols-outlined text-slate-500">
        chevron_right
      </span>
    </button>
  );
}

export default function ProfileSection({ user }) {

  return (
    <div className="px-4 space-y-6">

      {/* ACCOUNT */}
      <Section title="Account">
        <Row icon="security" title="Sign-in methods" link="/me/sign-in-methods" />
      </Section>
      {/* <Section title="Account">
        <Row icon="person" title="Personal Information" link="/me/edit" />
        <Row icon="lock" title="Change Password" link="/me/edit#password" />
        <Row icon="phone" title="Verify Phone" link="/me/verify-phone" />
      </Section> */}

      {/* PROPERTY ACTIVITY */}
      <Section title="Property Activity">
        <Row icon="favorite" title="Saved Properties" link="/saved" />
        <Row icon="mail" title="My Enquiries" link="/my-enquiries" />
        {/* <Row icon="history" title="Recently Viewed" link="/recent" /> */}
        <Row icon="credit_card" title="Subscription" link="/subscribe" />

        {/* {user?.role === "agent" && (
          <>
            <Row icon="home" title="My Listings" link={`/agents/${user.agentProfileId}/properties`} />
            <Row icon="groups" title="Leads Received" link={`/agents/${user.agentProfileId}/leads`} />
          </>
        )} */}
      </Section>

      {/* AGENT PANEL */}
      {user?.role === "agent" && (
        <Section title="Agent Tools">
          <Row icon="dashboard" title="Agent Dashboard" link={`/agents/${user.agentProfileId}/dashboard`} />
          <Row icon="badge" title="Agent Profile" link={`/agents/${user.agentProfileId}`} />
          {/* <Row icon="credit_card" title="Subscription" link="/subscribe" /> */}
        </Section>
      )}

      {/* APP SETTINGS */}
      <Section title="Preferences">
        <Row icon="notifications" title="Notifications" link="/notifications" />
        <Row icon="settings" title="App Settings" link="/settings" />
        <Row icon="privacy_tip" title="Privacy & Terms" link="/terms" />
      </Section>

    </div>
  );
}

function Section({ title, children }) {
  return (
    <div className="bg-slate-800 rounded-2xl border border-white/5 overflow-hidden">
      <div className="px-4 pt-4 text-xs uppercase text-slate-400">
        {title}
      </div>
      {children}
    </div>
  );
}