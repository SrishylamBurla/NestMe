"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useSignOut } from "@/hooks/useSignOut";
import { useGetNotificationsQuery, useMarkReadMutation } from "@/store/services/notificationApi";
import { useGetSavedPropertiesQuery } from "@/store/services/savedApi";
import styles from "./Header.module.css";

function Icon({ name }) {
  return <span aria-hidden="true" className="material-symbols-outlined">{name}</span>;
}
function Count({ value }) {
  return value > 0 ? <span className={styles.count} aria-hidden="true">{value > 99 ? "99+" : value}</span> : null;
}
const commonLinks = [
  ["person", "My profile", "/me"],
  ["favorite", "Saved properties", "/saved"],
  ["event_available", "Site visits", "/site-visits"],
  ["notifications_active", "Saved searches", "/saved-searches"],
  ["collections_bookmark", "Shortlists", "/shortlists"],
  ["compare_arrows", "Compare properties", "/compare"],
];
function accountLinks(user) {
  if (user.role === "agent") {
    const agentPath = user.agentProfileId ? `/agents/${user.agentProfileId}` : null;
    return [
      ...(agentPath ? [
        ["dashboard", "Agent dashboard", agentPath + "/dashboard"],
        ["inventory_2", "My listings", agentPath + "/properties"],
        ["groups", "Leads", agentPath + "/leads"],
      ] : []),
      ["add_circle", "List property", "/add-property"],
      ["credit_card", "Subscription", "/subscribe"],
    ];
  }
  if (user.role === "admin") return [["dashboard", "Admin dashboard", "/admin/dashboard"], ["inventory_2", "My properties", "/my-properties"]];
  return [
    ["add_circle", "List property", "/add-property"],
    ["inventory_2", "My properties", "/my-properties"],
    ["groups", "My leads", "/my-leads"],
    ["credit_card", "Subscription", "/subscribe"],
  ];
}
const notificationIcons = {
  "property-approved": "check_circle",
  "property-rejected": "cancel",
  "lead-received": "mail",
  "property-created": "hourglass_top",
};
function closeDialog(ref) { ref.current?.close(); }

export default function Header() {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const { signOut, signingOut } = useSignOut();
  const { data: notifications, isFetching, isError, refetch } = useGetNotificationsQuery(undefined, {
    skip: !user,
    pollingInterval: 60000,
    refetchOnMountOrArgChange: true,
  });
  const { data: saved } = useGetSavedPropertiesQuery(undefined, { skip: !user });
  const [markRead] = useMarkReadMutation();
  const profileDialog = useRef(null), notificationsDialog = useRef(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [notificationError, setNotificationError] = useState("");
  const unreadCount = Array.isArray(notifications) ? notifications.filter(n => !n.isRead).length : 0;
  const savedCount = saved?.saved?.length || 0;
  const firstName = user?.name?.trim().split(/\s+/)[0] || "Account";

  // Maintain the existing mobile WebView identity bridge.
  useEffect(() => {
    if (user && typeof window !== "undefined" && window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: "USER_DATA", userId: user._id }));
    }
  }, [user]);

  const groups = useMemo(() => {
    const result = { Today: [], Yesterday: [], Earlier: [] };
    const today = new Date(), yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    if (Array.isArray(notifications)) for (const n of notifications) {
      const date = new Date(n.createdAt).toDateString();
      result[date === today.toDateString() ? "Today" : date === yesterday.toDateString() ? "Yesterday" : "Earlier"].push(n);
    }
    return result;
  }, [notifications]);

  function openNotifications() {
    setNotificationError("");
    notificationsDialog.current?.showModal();
    refetch();
  }
  async function markAll() {
    if (markingAll || !Array.isArray(notifications)) return;
    setMarkingAll(true);
    setNotificationError("");
    try { for (const n of notifications.filter(item => !item.isRead)) await markRead(n._id).unwrap(); }
    catch { setNotificationError("Some notifications could not be marked as read. Please try again."); }
    finally { setMarkingAll(false); }
  }
  async function openNotification(n) {
    setNotificationError("");
    if (!n.isRead) {
      try { await markRead(n._id).unwrap(); }
      catch { setNotificationError("Unable to mark this notification as read. Please try again."); return; }
    }
    // Notification links are internal app destinations.
    if (typeof n.link === "string" && n.link.startsWith("/") && !n.link.startsWith("//") && !n.link.includes("\\")) {
      closeDialog(notificationsDialog);
      router.push(n.link);
    }
  }

  return <>
    <header className={`${styles.header} nm-brand-header mobile-safe-top`}>
      <div className={styles.inner}>
        <Link className={styles.brand} href="/" aria-label="NestMe home">
          <Image src="/splashlogo.png" alt="" width={40} height={40} priority />
          <span>NestMe
            {/* <span className={styles.brandDot}>.</span> */}
            </span>
        </Link>
        <nav className={styles.actions} aria-label="Account and discovery">
          <Link href="/rental-finder" className={styles.aiLink} aria-label="AI Rental Income Finder">
            <Icon name="auto_awesome"/><span className={styles.aiLabel}>AI Rental Finder</span><span className={styles.aiShort}>AI</span>
          </Link>
          {user && <>
            <Link href="/saved" className={styles.iconButton} aria-label={`Saved properties${savedCount ? `, ${savedCount} saved` : ""}`} title="Saved properties"><Icon name="favorite"/><Count value={savedCount}/></Link>
            <button type="button" className={styles.iconButton} aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`} title="Notifications" aria-haspopup="dialog" onClick={openNotifications}><Icon name="notifications"/><Count value={unreadCount}/></button>
            <button type="button" className={styles.accountButton} aria-label="Open account menu" aria-haspopup="dialog" onClick={()=>profileDialog.current?.showModal()}><span className={styles.avatar}>{firstName.charAt(0).toUpperCase()}</span><span className={styles.accountName}>{firstName}</span><span className={styles.accountChevron}><Icon name="expand_more"/></span></button>
          </>}
          {!user && !isLoading && <Link href="/login" className={styles.login}>Log in</Link>}
        </nav>
      </div>
    </header>
    {user && <>
      <dialog ref={profileDialog} className={styles.drawer} aria-labelledby="nm-account-title">
        <div className={styles.drawerHeader}><h2 id="nm-account-title">Your account</h2><button type="button" className={styles.close} onClick={()=>closeDialog(profileDialog)} aria-label="Close account menu"><Icon name="close"/></button></div>
        <div className={styles.profileBlock}><span className={styles.profileAvatar}>{firstName.charAt(0).toUpperCase()}</span><div><strong>{user.name || "Account"}</strong><small>{user.role === "agent" ? "Agent account" : user.role === "admin" ? "Administrator" : "Standard account"}</small></div></div>
        <div className={styles.drawerBody}>
          <nav aria-label="Your account destinations" className={styles.menu}>
            {accountLinks(user).map(([icon,label,href])=><Link key={href} href={href} onClick={()=>closeDialog(profileDialog)}><Icon name={icon}/><span>{label}</span><Icon name="chevron_right"/></Link>)}
            <hr/>
            {commonLinks.map(([icon,label,href])=><Link key={href} href={href} onClick={()=>closeDialog(profileDialog)}><Icon name={icon}/><span>{label}</span><Icon name="chevron_right"/></Link>)}
          </nav>
        </div>
        <div className={styles.drawerFooter}><button type="button" disabled={signingOut} onClick={signOut}><Icon name="logout"/>{signingOut ? "Signing out…" : "Log out"}</button></div>
      </dialog>
      <dialog ref={notificationsDialog} className={styles.drawer} aria-labelledby="nm-notifications-title">
        <div className={styles.drawerHeader}><h2 id="nm-notifications-title">Notifications</h2><button type="button" className={styles.close} onClick={()=>closeDialog(notificationsDialog)} aria-label="Close notifications"><Icon name="close"/></button></div>
        {unreadCount > 0 && <div className={styles.notificationToolbar}><span>{unreadCount} unread</span><button type="button" disabled={markingAll} onClick={markAll}>{markingAll?"Updating…":"Mark all read"}</button></div>}
        <div className={styles.drawerBody}>
          {notificationError && <p role="alert" className={styles.error}>{notificationError}</p>}
          {isError && <div className={styles.drawerEmpty}><Icon name="cloud_off"/><p>Notifications could not be loaded.</p><button type="button" onClick={refetch}>Try again</button></div>}
          {!isError && !notifications && isFetching && <div role="status" className={styles.drawerEmpty}>Loading notifications…</div>}
          {!isError && Array.isArray(notifications) && !notifications.length && <div className={styles.drawerEmpty}><Icon name="notifications_off"/><p>No notifications yet</p><small>Updates about listings and enquiries will appear here.</small></div>}
          {Object.entries(groups).map(([group,items])=>items.length>0 && <section key={group} className={styles.notificationGroup}><h3>{group}</h3>{items.map(n=><button type="button" key={n._id} onClick={()=>openNotification(n)} className={`${styles.notificationItem} ${!n.isRead?styles.unread:""}`}><span className={styles.notificationIcon}><Icon name={notificationIcons[n.type] || "notifications"}/></span><span className={styles.notificationCopy}><strong>{n.title}</strong><span>{n.message}</span><small>{new Date(n.createdAt).toLocaleString("en-IN")}</small></span>{!n.isRead&&<span className={styles.unreadDot} aria-label="Unread"/>}</button>)}</section>)}
        </div>
      </dialog>
    </>}
  </>;
}
