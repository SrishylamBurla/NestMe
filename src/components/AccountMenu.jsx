"use client";

import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { usePathname } from "next/navigation";
import { useSignOut } from "@/hooks/useSignOut";
import { accountDestinations } from "@/lib/mobileNavigation";
import styles from "./Header.module.css";

function Icon({ name }) {
  return <span aria-hidden="true" className="material-symbols-outlined">{name}</span>;
}

// Both desktop and mobile use the same menu destinations and sign-out flow.
// Each native dialog has unique accessible IDs; responsive triggers prevent
// duplicate mobile account entry points.
export default function AccountMenu({ user, children, mobile = false, triggerClassName, active }) {
  const dialog = useRef(null);
  const id = useId();
  const titleId = `${id}-title`;
  const pathname = usePathname();
  const { signOut, signingOut } = useSignOut();
  const firstName = user?.name?.trim().split(/\s+/)[0] || "Account";
  const [primaryLinks, commonLinks] = accountDestinations(user);

  useEffect(() => { dialog.current?.close(); }, [pathname]);

  const close = () => dialog.current?.close();
  const open = () => { if (dialog.current && !dialog.current.open) dialog.current.showModal(); };

  if (!user) return null;
  return <>
    <button type="button" className={triggerClassName} data-active={active || undefined} aria-label={mobile ? "Account" : "Open account menu"} aria-haspopup="dialog" aria-controls={id} onClick={open}>{children}</button>
    <dialog ref={dialog} id={id} className={`${styles.drawer} ${mobile ? styles.mobileAccountDrawer : ""}`} aria-labelledby={titleId}>
      <div className={styles.drawerHeader}>
        <h2 id={titleId}>Your account</h2>
        <button type="button" className={styles.close} onClick={close} aria-label="Close account menu"><Icon name="close"/></button>
      </div>
      <div className={styles.profileBlock}>
        <span className={styles.profileAvatar} aria-hidden="true">{firstName.charAt(0).toUpperCase()}</span>
        <div><strong>{user.name || "Account"}</strong><small>{user.role === "agent" ? "Agent account" : user.role === "admin" ? "Administrator" : "Standard account"}</small></div>
      </div>
      <div className={styles.drawerBody}>
        <nav aria-label="Your account destinations" className={styles.menu}>
          {primaryLinks.map(([icon,label,href])=><Link key={href} href={href} onClick={close}><Icon name={icon}/><span>{label}</span><Icon name="chevron_right"/></Link>)}
          <hr/>
          {commonLinks.map(([icon,label,href])=><Link key={href} href={href} onClick={close}><Icon name={icon}/><span>{label}</span><Icon name="chevron_right"/></Link>)}
        </nav>
      </div>
      <div className={styles.drawerFooter}>
        <button type="button" disabled={signingOut} onClick={signOut}><Icon name="logout"/>{signingOut ? "Signing out…" : "Log out"}</button>
      </div>
    </dialog>
  </>;
}
