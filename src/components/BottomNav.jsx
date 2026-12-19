"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { skipToken } from "@reduxjs/toolkit/query";
import { useAuth } from "@/hooks/useAuth";
import { agentApi } from "@/store/services/agentApi";
import { activeMobileNavKey, agentWorkspace, hasMobileNavigation, mobileNavItems } from "@/lib/mobileNavigation";
import AccountMenu from "./AccountMenu";
import styles from "./BottomNav.module.css";

function NavigationIcon({ item, unread }) {
  return <span className={styles.iconWrap}>
    <span aria-hidden="true" className="material-symbols-outlined">{item.icon}</span>
    {unread > 0 && <span className={styles.badge} aria-hidden="true">{unread > 99 ? "99+" : unread}</span>}
  </span>;
}

export default function BottomNav() {
  const pathname = usePathname();
  const { user, isError } = useAuth();
  const workspace = agentWorkspace(user);
  // Preserve the agent's existing new-lead indicator using cached own-workspace
  // data; this navigation does not fetch the entire leads list on every screen.
  const { currentData: leadData } = agentApi.endpoints.getAgentLeads.useQueryState(
    workspace ? String(user.agentProfileId) : skipToken,
  );
  const unreadLeads = Array.isArray(leadData?.leads) ? leadData.leads.filter(lead => lead.status === "new").length : 0;
  if (isError || !hasMobileNavigation(pathname, user)) return null;
  const activeKey = activeMobileNavKey(pathname, user);

  return <div className={styles.reserve}>
    <nav aria-label="Mobile account navigation" className={styles.nav}>
      {mobileNavItems(user).map(item => {
        const active = item.key === activeKey;
        const unread = item.key === "leads" ? unreadLeads : 0;
        const contents = <><NavigationIcon item={item} unread={unread}/><span className={styles.label}>{item.label}</span></>;
        if (item.key === "account") return <AccountMenu key={item.key} user={user} mobile triggerClassName={styles.item} active={active}>{contents}</AccountMenu>;
        return <Link key={item.key} href={item.href} className={styles.item} data-active={active || undefined} data-post={item.key === "post" || undefined} aria-current={active ? (pathname === item.href ? "page" : "location") : undefined} aria-label={unread ? `${item.label}, ${unread} new leads` : undefined}>{contents}</Link>;
      })}
    </nav>
  </div>;
}
