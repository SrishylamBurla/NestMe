import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { issueChallenge, challengeFilter, needsEmailRecovery, eligibleFirstAdmin, clearRecovery } from "../src/lib/enrollment.js";
import { validSession } from "../src/lib/sessionIdentity.js";
import Challenge from "../src/models/RegistrationChallenge.js";
import User from "../src/models/User.js";

const secret="unit-test-only".repeat(4);
const email="owner@example.org";
const source = path => readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("enrollment binds code to the email and the most recent challenge",()=>{
  const first=issueChallenge(email,1000,secret);
  const second=issueChallenge(email,1100,secret);
  assert.equal(first.key,second.key);
  assert.notEqual(first.challengeId,second.challengeId);
  assert.deepEqual(Object.keys(first.record),["proof","expiresAt"]);
  const check=(address,id,code)=>challengeFilter(address,id,code,1200,secret).proof;
  assert.equal(check(email,first.challengeId,first.code),first.record.proof);
  assert.notEqual(check("other@example.org",first.challengeId,first.code),first.record.proof);
  assert.notEqual(check(email,second.challengeId,first.code),first.record.proof);
  assert.notEqual(check(email,first.challengeId,"000000"),first.record.proof);
});
test("challenge expiry is enforced independently of TTL cleanup",()=>{
  const c=issueChallenge(email,1000,secret);
  const matches=now=>c.record.expiresAt>challengeFilter(email,c.challengeId,c.code,now,secret).expiresAt.$gt;
  assert(matches(600999));
  assert(!matches(601000));
  assert(Challenge.schema.indexes().some(([k,o])=>k.expiresAt===1&&o.expireAfterSeconds===0));
});
test("malformed code and challenge objects are rejected, short signing secrets fail closed",()=>{
  assert.throws(()=>issueChallenge(email,1000,"short"));
  assert.equal(challengeFilter(email,{},123456),null);
  assert.equal(challengeFilter(email,"a".repeat(48),{$ne:null}),null);
});
test("legacy accounts must recover before old password sessions can be used",()=>{
  const user={email,password:"example-hash",_id:"abc",isVerified:false};
  assert(needsEmailRecovery(user));
  assert(!validSession(user,{id:"abc",v:0}));
  assert(!validSession({...user,isVerified:true,sessionVersion:1},{id:"abc",v:0}));
  assert(validSession({...user,isVerified:true,sessionVersion:1},{id:"abc",v:1}));
  assert(!needsEmailRecovery({phone:"9000000000",loginProvider:"phone"}));
});
test("first admin requires a verified ordinary account",()=>{
  const u={email,role:"user",accountStatus:"active",isVerified:true};
  assert(eligibleFirstAdmin(u));
  for(const change of [{role:"agent"},{accountStatus:"suspended"},{isVerified:false},{agentProfileId:"a"},{subscriptionId:"b"}])assert(!eligibleFirstAdmin({...u,...change}));
});
test("Google identity index excludes accounts without a Google ID",()=>{
  assert(User.schema.indexes().some(([k,o])=>k.googleId===1&&o.unique&&o.partialFilterExpression.googleId.$type==="string"));
});
test("reset and password changes invalidate previous recovery methods",()=>{
  assert.equal(clearRecovery.resetToken,1);
  assert.equal(clearRecovery.emailVerificationOTP,1);
  for(const route of ["users/change-password","users/set-password","auth/reset-password/[token]"]){
    const code=source("src/app/api/"+route+"/route.js");
    assert.match(code,/\$unset:clearRecovery/);
    assert.match(code,/\$inc:\{sessionVersion:1\}/);
  }
});
test("signup route consumes a code once before creating the account",async()=>{
  const original=process.env.JWT_SECRET;
  process.env.JWT_SECRET=secret;
  try {
    const { default: bcrypt } = await import("bcryptjs");
    const rules=await import("../src/lib/securityRules.js");
    const enrollment=await import("../src/lib/enrollment.js");
    const {ApiError}=await import("../src/lib/requestSecurity.js");
    const json=(body,status=200)=>({body,status});
    let record,account,mail;
    const matches=f=>record && f._id===record._id && f.proof===record.proof && record.expiresAt>f.expiresAt.$gt;
    const deps={
      ...rules,...enrollment,bcrypt,ApiError,json,apiFailure:e=>json({message:e.message},e.status||500),
      readJson:async body=>body,clientKey:()=>"test",rateLimit:async()=>null,
      sendEmail:async msg=>{mail=msg;},authResponse:json,
      mongoose:{connection:{transaction:async callback=>callback({})}},
      Challenge:{
        updateOne:async(q,u)=>{record={...q,...u.$set};},
        exists:async f=>!!matches(f),
        findOneAndDelete:async f=>{if(!matches(f))return null;const r=record;record=null;return r;},
      },
      User:{
        exists:()=>({then(resolve){resolve(!!account);},session:async()=>!!account}),
        create:async ([value])=>{account=value;return [value];},
      },
    };
    const code=source("src/app/api/auth/register/route.js").replace(/^import .*$/gm,"").replace("export async function POST","async function POST");
    const post=Function(...Object.keys(deps),code+"\nreturn POST;")(...Object.values(deps));
    assert.equal((await post({email,password:"long-enough"})).status,428);
    const start=await post({action:"send",email});
    assert.equal(start.status,202);
    assert.equal(account,undefined);
    const otp=mail.html.match(/<h2>(\d{6})<\/h2>/)[1];
    const body={email,action:"verify",otp,challengeId:start.body.challengeId,name:"Owner",password:"long-enough",role:"admin"};
    assert.equal((await post({...body,otp:"000000"})).status,400);
    const results=await Promise.all([post(body),post(body)]);
    assert.deepEqual(results.map(x=>x.status).sort(),[201,400]);
    assert.equal(account.role,"user");
    assert.equal(account.isVerified,true);
    assert(await bcrypt.compare(body.password,account.password));
    assert.equal((await post(body)).status,400);
    assert.equal((await post({action:"send",email})).status,202);
    assert(!mail.html.includes("<h2>"));
  } finally { if(original===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=original; }
});
