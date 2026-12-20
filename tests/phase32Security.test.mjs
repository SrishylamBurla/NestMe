import test from "node:test";
import assert from "node:assert/strict";
import { TOTP, Secret } from "otpauth";
import { acceptedStep, activeFilter, factorVersion, deviceLabel, auditPath } from "../src/lib/securityPolicy.js";
import { createSession,validSession,sessionClaims } from "../src/lib/sessionIdentity.js";
import { challengeAdmin,consumeCode } from "../src/lib/adminFactor.js";
import SecurityEvent from "../src/models/SecurityEvent.js";
import { digest } from "../src/lib/securityRules.js";

const admin={_id:"507f1f77bcf86cd799439012",role:"admin",isVerified:true,email:"test@example.org",sessionVersion:3};
const name="NESTME_TOTP_"+admin._id.toUpperCase();
const secret=new Secret({size:20}).base32;
const req=new Request("https://example.org/api/auth/login",{method:"POST"});
process.env.JWT_SECRET="test-fixture-only".repeat(3);
test("administrators cannot use a legacy password-only token or bypass setup",async()=>{
  delete process.env[name];
  assert.equal(validSession(admin,{id:admin._id,v:3}),false);
  assert.throws(()=>createSession(admin));
  await assert.rejects(challengeAdmin(req,admin,"password"),{status:503});
});
test("admin sessions expire in 30 minutes and key replacement invalidates them",()=>{
  process.env[name]=secret;
  const claims=sessionClaims(createSession(admin,factorVersion(admin._id)));
  assert.equal(claims.exp-claims.iat,1800);
  assert(validSession(admin,claims));
  assert(!validSession({...admin,sessionVersion:4},claims));
  process.env[name]=new Secret({size:20}).base32;
  assert(!validSession(admin,claims));
});
test("authenticator code must have six digits and be within the clock tolerance",()=>{
  const clock=1750000000000;
  const otp=new TOTP({secret});
  const code=otp.generate({timestamp:clock});
  assert.equal(acceptedStep(secret,code,clock+30000),Math.floor(clock/30000));
  for(const invalid of [undefined,"",123456,"12345","1234567",{$ne:null}])assert.equal(acceptedStep(secret,invalid,clock),null);
});
test("first step returns a five minute opaque challenge without issuing a session",async t=>{
  process.env[name]=secret;
  let record;
  t.mock.method(SecurityEvent,"create",async data=>{record=data;});
  const result=await challengeAdmin(req,admin,"password");
  assert.equal(result.code,"ADMIN_TOTP");
  assert(!result.token);
  assert.equal(record._id,digest(result.challenge));
  assert.equal(record.version,3);
  assert(record.until.getTime()<=Date.now()+300000);
  assert(!JSON.stringify(record).includes(secret));
});
test("one authenticator step cannot be used for two parallel sign-ins",async t=>{
  process.env[name]=secret;
  const used=new Set();
  t.mock.method(SecurityEvent,"create",async data=>{
    if(used.has(data._id))throw Object.assign(new Error(),{code:11000});
    used.add(data._id);
  });
  const code=new TOTP({secret}).generate();
  const results=await Promise.allSettled([consumeCode(req,admin,code),consumeCode(req,admin,code)]);
  assert.equal(results.filter(r=>r.status==="fulfilled").length,1);
  assert.equal(results.find(r=>r.status==="rejected").reason.status,401);
});
test("active device lists are scoped by user, generation, end time and expiry",()=>{
  const now=new Date();
  assert.deepEqual(activeFilter(admin,now),{user:admin._id,version:3,kind:"session",endedAt:null,until:{$gt:now}});
  assert.equal(activeFilter({_id:"other"}).version,0);
  assert(SecurityEvent.schema.indexes().some(([index,opts])=>index.expiresAt===1&&opts.expireAfterSeconds===0));
});
test("device labels and audit metadata avoid raw device headers and property IDs",()=>{
  assert.equal(deviceLabel("Mozilla Macintosh Chrome Safari secret"),"Chrome · macOS");
  assert.equal(deviceLabel("iPhone Safari"),"Safari · iOS");
  assert.equal(auditPath("/api/admin/properties/"+admin._id),"/api/admin/properties/:id");
});

test("admin verification handler rejects stale versions, consumes a challenge once and issues a bounded session",async()=>{
  const { readFileSync }=await import("node:fs");
  const { ApiError }=await import("../src/lib/requestSecurity.js");
  process.env[name]=secret;
  const challenge="a".repeat(64);
  let record={user:admin._id,method:"password",detail:factorVersion(admin._id),version:2};
  const deps={readJson:async req=>req,apiFailure:e=>({status:e.status}),rateLimit:async()=>null,
    clientKey:()=>"test",ApiError,digest,factorVersion,consumeCode:async()=>{},
    User:{findOne:async query=>query.role==="admin"&&query._id===admin._id?admin:null},
    SecurityEvent:{findOne:filter=>({lean:()=>filter._id===digest(challenge)&&filter.kind==="challenge"&&filter.until.$gt instanceof Date?record:null}),
      findOneAndDelete:async()=>{const result=record;record=null;return result;}},
    authResponse:(user,status,req,method,factor)=>({status,token:createSession(user,factor)})};
  const source=readFileSync(new URL("../src/app/api/auth/admin-verify/route.js",import.meta.url),"utf8")
    .replace(/^import .*$/gm,"").replace("export async function POST","async function POST");
  const verify=Function(...Object.keys(deps),source+"\nreturn POST;")(...Object.values(deps));
  assert.equal((await verify({challenge})).status,401);
  record.version=3;
  const result=await verify({challenge});
  assert.equal(result.status,200);
  assert(validSession(admin,sessionClaims(result.token)));
  assert.equal((await verify({challenge})).status,401);
});

test("remote logout refuses current and foreign sessions and revokes only an owned token",async()=>{
  const { readFileSync }=await import("node:fs");
  const { ApiError }=await import("../src/lib/requestSecurity.js");
  const target="a".repeat(64);
  const writes=[];
  const deps={protectedRoute:f=>f,readJson:async req=>req,requestSessionToken:async()=>"current",sessionKey:digest,
    activeFilter,rateLimit:async()=>null,ApiError,event:async()=>{},json:x=>x,
    SecurityEvent:{findOne:filter=>({lean:()=>filter.user===admin._id&&filter.version===3&&filter._id===target?{until:new Date()}:null}),updateOne:async()=>{}},
    RevokedSession:{updateOne:async filter=>writes.push(filter._id)}};
  const source=readFileSync(new URL("../src/app/api/auth/security/route.js",import.meta.url),"utf8")
    .replace(/^import .*$/gm,"").replaceAll("export const","const");
  const post=Function(...Object.keys(deps),source+"\nreturn POST;")(...Object.values(deps));
  const revoke=(id,user=admin)=>post({action:"revoke",id},null,user);
  await assert.rejects(revoke(digest("current")),{status:400});
  await assert.rejects(revoke(target,{...admin,_id:"foreign"}),{status:404});
  await assert.rejects(revoke(target,{...admin,sessionVersion:4}),{status:404});
  await revoke(target);
  assert.deepEqual(writes,[target]);
});
