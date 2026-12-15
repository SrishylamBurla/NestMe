import Stripe from "stripe";
let client;
export function getStripe(){if(!process.env.STRIPE_SECRET_KEY)throw new Error("Stripe not configured");return client??=new Stripe(process.env.STRIPE_SECRET_KEY);}
