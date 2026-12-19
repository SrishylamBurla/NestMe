"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useSubscribeMutation } from "@/store/services/SubscribeApi";
import styles from "./Footer.module.css";

const groups = [
  { title:"Explore", links:[["Properties","/explore"],["Locality insights","/locality-insights"],["AI Rental Finder","/rental-finder"],["Compare properties","/compare"]] },
  { title:"For property owners", links:[["List a property","/add-property"],["Listing options","/#listing-options"],["About NestMe","/about"],["Privacy policy","/privacy-policy"]] },
];

export default function Footer() {
  const [email,setEmail] = useState("");
  const [subscribe,{ isLoading,isSuccess,isError,error,reset }] = useSubscribeMutation();
  async function handleSubscribe(event) {
    event.preventDefault();
    if (isLoading || !email.trim()) return;
    try { await subscribe({email:email.trim()}).unwrap(); setEmail(""); }
    catch { /* The mutation error is shown inline below. */ }
  }
  return <footer className={styles.footer}>
    <div className={styles.inner}>
      <div className={styles.brandBlock}>
        <Link href="/" className={styles.brand}><Image src="/splashlogo.png" alt="" width={48} height={48}/><span>NestMe<span>.</span></span></Link>
        <p>Discover properties across India, connect with owners and agents, or list your own property.</p>
      </div>
      {groups.map(group=><nav key={group.title} aria-label={group.title} className={styles.group}><h2>{group.title}</h2>{group.links.map(([label,href])=><Link key={href} href={href}>{label}</Link>)}</nav>)}
      <div className={styles.newsletter}>
        <h2>Property updates</h2><p>Get the latest NestMe listings and news by email.</p>
        <form onSubmit={handleSubscribe} className={styles.form}>
          <label htmlFor="nm-newsletter-email">Email address</label>
          <div><input id="nm-newsletter-email" type="email" required maxLength={254} autoComplete="email" placeholder="you@example.com" value={email} onChange={e=>{setEmail(e.target.value);if(isSuccess||isError)reset();}}/><button disabled={isLoading} type="submit">{isLoading?"Joining…":"Subscribe"}</button></div>
        </form>
        {isSuccess&&<p role="status" className={styles.success}>You are subscribed.</p>}
        {isError&&<p role="alert" className={styles.error}>{error?.data?.message || "Unable to subscribe. Please try again."}</p>}
      </div>
    </div>
    <div className={styles.legal}><span>© {new Date().getFullYear()} NestMe. All rights reserved.</span><Link href="/privacy-policy">Privacy policy</Link></div>
  </footer>;
}
