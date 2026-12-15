import {siteUrl} from "@/lib/seo";
export default function robots(){return {rules:{userAgent:"*",allow:"/",disallow:["/api/","/admin/","/agent/","/agents/","/users/","/me","/my-","/saved","/shortlists","/site-visits","/checkout","/payment-success","/support","/auth","/login","/register","/reset-password","/forgot-password","/add-property"]},sitemap:`${siteUrl()}/sitemap.xml`};}
