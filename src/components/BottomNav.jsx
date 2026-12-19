"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import styles from "./BottomNav.module.css";

export default function BottomNav() {
  const pathname = usePathname();
  const {user,isLoading,isError} = useAuth();
  if (isLoading || isError || !user) return null;
  const agentId = user.agentProfileId;
  const navConfig = {
    user: [
      ["home","Home","/"],
      ["inventory_2","Listings","/my-properties"],
      ["add_circle","List property","/add-property"],
      ["group","Leads","/my-leads"],
      ["person","Account","/me"],
    ],
    agent: [
      ["home","Home","/"],
      ["inventory_2","Listings",agentId?`/agents/${agentId}/properties`:"/me"],
      ["add_circle","List property","/add-property"],
      ["group","Leads",agentId?`/agents/${agentId}/leads`:"/me"],
      ["person","Account","/me"],
    ],
    admin: [
      ["dashboard","Dashboard","/admin/dashboard"],
      ["home","Home","/"],
      ["inventory_2","Properties","/admin/properties"],
      ["group","Users","/admin/users"],
      ["person","Account","/me"],
    ],
  };
  const items = navConfig[user.role || "user"];
  if (!items) return null;
  return <div className={styles.reserve}><nav aria-label="Mobile account navigation" className={styles.nav}>
    {items.map(([icon,label,path])=><Link key={label} href={path} className={styles.item} aria-current={pathname===path?"page":undefined} data-post={icon==="add_circle"||undefined}><span aria-hidden="true" className="material-symbols-outlined">{icon}</span><span>{label}</span></Link>)}
  </nav></div>;
}
