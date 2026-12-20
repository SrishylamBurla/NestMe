import dotenv from "dotenv";
import mongoose from "mongoose";
import { eligibleFirstAdmin, clearRecovery } from "../src/lib/enrollment.js";
import { normalizeEmail, validObjectId } from "../src/lib/securityRules.js";
dotenv.config({path:".env.local",quiet:true});
dotenv.config({quiet:true});
const email = normalizeEmail(process.env.NESTME_FIRST_ADMIN_EMAIL);
const args = process.argv.slice(2);
const apply = args[0] === "--apply";
async function main() {
  if (args.length && (!apply || args.length !== 2 || !validObjectId(args[1]))) {
    throw new Error("Invalid account ID. ACCOUNT_ID was a placeholder. Run node scripts/first-admin.mjs and use the exact command it prints when eligible.");
  }
  if (!email) throw new Error("Set NESTME_FIRST_ADMIN_EMAIL to a valid address in this terminal.");
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI missing. Run from the project root and check .env.local and .env.");
  const dbName = process.env.MONGO_DB_NAME || "irealestate";
  await mongoose.connect(process.env.MONGO_URI,{dbName,autoIndex:false,autoCreate:false,serverSelectionTimeoutMS:6000});
  const db = mongoose.connection.db;
  const users = db.collection("users");
  console.log(apply ? "Apply requested" : "Read-only eligibility check", "| Database", dbName, "| Email", email);
  const projection = { _id: 1, email: 1, role: 1, accountStatus: 1, isVerified: 1, agentProfileId: 1, subscriptionId: 1 };
  if (await users.findOne({role:"admin"},{projection:{_id:1}})) {
    throw new Error("An administrator already exists. This tool only provisions the first one.");
  }
  if (await db.collection("nestme_setup").findOne({_id:"first-admin"},{projection:{_id:1}})) {
    throw new Error("First-admin setup has already run. Review account history before restoring admin access.");
  }
  const candidate = await users.findOne({email},{projection});
  if (!candidate) {
    throw new Error("No matching account. Check the email and database. If this is a new address, complete email registration at /register first.");
  }
  const reasons = [];
  if (candidate.role !== "user") reasons.push("Role is " + (candidate.role || "missing") + ". A regular user is required.");
  if (candidate.accountStatus !== "active") reasons.push("Account status is " + (candidate.accountStatus || "missing") + ". Review the account status before continuing.");
  if (candidate.agentProfileId != null) reasons.push("An agent profile is linked.");
  if (candidate.subscriptionId != null) reasons.push("A subscription record is linked.");
  if (candidate.isVerified !== true) reasons.push("Email verification is missing. For a legacy password account, use /forgot-password and complete the emailed reset link.");
  if (reasons.length || !eligibleFirstAdmin(candidate)) {
    for (const reason of reasons) console.error("-",reason);
    if (candidate.role !== "user" || candidate.agentProfileId != null || candidate.subscriptionId != null) {
      console.error("Use a separate verified regular account. Keep the existing agent profile and subscription intact.");
    }
    throw new Error("Account is ineligible. No changes made.");
  }
  const id = String(candidate._id);
  if (!validObjectId(id)) throw new Error("Unexpected account ID format. Review this record manually.");
  if (!apply) {
    console.log("Eligible. No changes made. Confirm the database and account owner before running this command in this terminal:");
    console.log("node scripts/first-admin.mjs --apply " + id);
    return;
  }
  if (id !== args[1].toLowerCase()) throw new Error("Candidate ID mismatch. Run the dry run again.");
  await mongoose.connection.transaction(async session=>{
    await db.collection("nestme_setup").insertOne({_id:"first-admin",createdAt:new Date(),user:candidate._id},{session});
    if (await users.findOne({role:"admin"},{session})) throw new Error("Administrator already exists.");
    const result = await users.updateOne({_id:candidate._id,email,role:"user",isVerified:true,accountStatus:"active",agentProfileId:null,subscriptionId:null},
      {$set:{role:"admin",updatedAt:new Date()},$inc:{sessionVersion:1},$unset:clearRecovery},{session});
    if (result.modifiedCount!==1) throw new Error("Account changed. Run the dry run again.");
  });
  console.log("First admin provisioned. Sign in again at /login and open /admin/dashboard.");
}
try { await main(); }
catch (error) {
  console.error(error.constructor === Error ? error.message : "Provisioning stopped. Check database access, transaction support and prior setup.", error.code || "");
  process.exitCode=1;
} finally { await mongoose.disconnect(); }