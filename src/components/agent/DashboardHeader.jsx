"use client";
import Link from "next/link";
import Image from "next/image";
import AccountMenu from "@/components/AccountMenu";
import { agentWorkspace } from "@/lib/mobileNavigation";

export default function DashboardHeader({user}) {
  const workspace = agentWorkspace(user);
  return <header className="mb-2 rounded-b-xl nm-brand-header px-4 py-5 text-white sm:rounded-xl sm:px-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Link href="/" className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-white"><Image src="/splashlogo.png" alt="" width={36} height={36}/>NestMe</Link>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {workspace && <Link href={workspace + "/properties"} className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-white/30 px-3 text-sm font-semibold text-white"><span aria-hidden="true" className="material-symbols-outlined text-xl">inventory_2</span>My listings</Link>}
        <Link href="/add-property" className="hidden min-h-10 items-center gap-1 rounded-lg bg-nestme-gold px-3 text-sm font-bold text-nestme-ink md:inline-flex"><span aria-hidden="true" className="material-symbols-outlined text-xl">add</span>List property</Link>
        {user && <AccountMenu user={user} triggerClassName="hidden min-h-10 items-center gap-2 rounded-lg border border-white/30 px-3 text-sm font-semibold text-white hover:bg-white/10 md:inline-flex"><span aria-hidden="true" className="material-symbols-outlined text-xl">person</span>{user.name?.trim().split(/\s+/)[0] || "Account"}<span aria-hidden="true" className="material-symbols-outlined text-lg">expand_more</span></AccountMenu>}
      </div>
    </div>
    <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">Agent dashboard</h1>
    <p className="mt-1 break-words text-sm text-slate-200">{user?.name ? `Welcome, ${user.name}` : "Your property portfolio"}</p>
  </header>;
}
