import test from "node:test";
import assert from "node:assert/strict";
import User from "../src/models/User.js";
import { freshIdentity, confirmExisting, linkPlan, signInMethods, unchangedAccount } from "../src/lib/linkIdentity.js";
import { validSession } from "../src/lib/sessionIdentity.js";

const now = Math.floor(Date.now()/1000);
const admin = { _id: "507f1f77bcf86cd799439011", email: "test@gmail.com", role: "admin", password: "hash", isVerified: true };
const google = { auth_time: now, email: "Test@gmail.com", email_verified: true,
  firebase: { sign_in_provider: "google.com", identities: { "google.com": ["subject"] } } };
const phone = { auth_time: now, phone_number: "+919876543210", firebase: { sign_in_provider: "phone" } };
test("Google links by verified identity without writing role, password or ownership",()=>{
  const plan = linkPlan(admin,"google",google);
  assert.deepEqual(plan.fields,{ googleId:"subject",email:admin.email,isVerified:true });
  assert.deepEqual(plan.conflict,{$or:[{googleId:"subject"},{email:admin.email}]});
  assert.deepEqual(signInMethods({...admin,...plan.fields}),{google:true,password:true,phone:false});
});
test("other emails, unverified addresses and provider replacement are blocked",()=>{
  for (const changes of [{email:"elsewhere@gmail.com"},{isVerified:false},{googleId:"previous"}])
    assert.throws(()=>linkPlan({...admin,...changes},"google",google));
  assert.throws(()=>linkPlan(admin,"google",{...google,email_verified:false}));
  assert.throws(()=>linkPlan(admin,"google",{...google,firebase:{sign_in_provider:"google.com"}}));
});
test("fresh login required even when a token was refreshed recently",()=>{
  for (const auth_time of [now-301,now+31,undefined,"1"])
    assert.throws(()=>freshIdentity({...google,iat:now,auth_time},"google",now));
  assert.throws(()=>freshIdentity(google,"phone"));
  assert.throws(()=>freshIdentity(phone,"google"));
});
test("phone proof cannot replace another number or use an international lookalike",()=>{
  const plan=linkPlan(admin,"phone",phone);
  assert.equal(plan.fields.phone,"9876543210");
  assert.ok(plan.fields.phoneVerifiedAt instanceof Date);
  assert.throws(()=>linkPlan({...admin,phone:"9876543211"},"phone",phone));
  assert.throws(()=>linkPlan({...admin,...plan.fields},"phone",phone));
  assert.throws(()=>linkPlan(admin,"phone",{...phone,phone_number:"+449876543210"}));
});
test("passwordless proof is bound to the original provider identity",()=>{
  const existing={googleId:"subject",email:admin.email};
  confirmExisting(existing,"google",google);
  assert.throws(()=>confirmExisting({...existing,googleId:"other"},"google",google));
  assert.throws(()=>confirmExisting({phone:"9876543210"},"phone",phone));
  const mobile={phone:"9876543210",loginProvider:"phone"};
  confirmExisting(mobile,"phone",phone);
  assert.equal(linkPlan(mobile,"google",google).fields.email,admin.email);
  assert.throws(()=>linkPlan(mobile,"google",{...google,email:"x@example.com"}));
});
test("conditional write binds original account and session, including legacy versions",()=>{
  const query=User.findOne(unchangedAccount(new User(admin)));
  const filter=query.cast(User);
  assert.deepEqual(filter.phone,{$exists:false});
  assert.deepEqual(filter.sessionVersion,{$in:[0,null]});
  assert.equal(filter.password,admin.password);
  assert.equal(String(filter._id),admin._id);
  assert.equal(unchangedAccount({...admin,sessionVersion:4}).sessionVersion,4);
  assert.equal(validSession({...admin,sessionVersion:5},{id:admin._id,v:4}),false);
});
