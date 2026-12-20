import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import jwt from "jsonwebtoken";
import { isTrustedWrite, readBearer, readBoundedBody, readJsonBody, readMultipart } from "../src/lib/requestSecurity.js";
import { matchesFileSignature, validatedFileBuffer, SUPPORT_MIME_TYPES } from "../src/lib/uploadSecurity.js";
import { createSession, sessionClaims } from "../src/lib/sessionIdentity.js";
import { sessionKey } from "../src/lib/sessionRevocation.js";
import RevokedSession from "../src/models/RevokedSession.js";
import { validateSupportMessage, validateTicketInput } from "../src/lib/supportInput.js";
import { escapeHtml, emailPropertyImage } from "../src/lib/emailSecurity.js";

const url = "https://nestme.in/api/example";
const request = (headers = {}, body = "{}") => new Request(url, { method: "POST", headers, body });
const trusted = headers => isTrustedWrite(request(headers), "https://www.nestme.in");
test("cookie writes require an exact trusted browser origin", () => {
  assert(trusted({origin:"https://nestme.in"}));
  assert(trusted({origin:"https://www.nestme.in"}));
  for (const origin of ["https://nestme.in.evil.com","https://evil.com","null","http://nestme.in"]) assert(!trusted({origin}));
  assert(trusted({referer:"https://nestme.in/a"}));
  assert(!trusted({referer:"https://evil.com/nestme.in"}));
  assert(!trusted({"sec-fetch-site":"cross-site"}));
  assert(!trusted({"sec-fetch-site":"same-site"}));
});
test("explicit bearer and headerless native requests stay compatible", () => {
  assert(trusted({authorization:"Bearer abc",origin:"https://different.example"}));
  assert(trusted({}));
  assert(!isTrustedWrite(request({authorization:"Bearer abc",origin:"https://different.example"}), undefined, {allowBearer:false}));
  assert.deepEqual(readBearer(request({authorization:"Basic abc"}).headers), {supplied:true,token:null});
  assert.deepEqual(readBearer(request({authorization:"Bearer x y"}).headers), {supplied:true,token:null});
  assert.deepEqual(readBearer(request().headers), {supplied:false,token:null});
});
test("bounded JSON validates body structure and cross-origin writes", async () => {
  assert.deepEqual(await readJsonBody(request({}, '{"a":1}')), {a:1});
  await assert.rejects(readJsonBody(request({}, "[]")), {status:400});
  await assert.rejects(readJsonBody(request({}, "{")), {status:400});
  await assert.rejects(readJsonBody(request({origin:"https://evil.com"})), {status:403});
  await assert.rejects(readBoundedBody(request({"content-length":"999"}, "hi"), 16), {status:413});
});
test("bounded stream rejects undeclared and understated request lengths", async () => {
  for (const headers of [{},{"content-length":"1"}]) {
    const stream = new ReadableStream({start(c) { c.enqueue(new Uint8Array(8)); c.enqueue(new Uint8Array(8)); c.close(); }});
    await assert.rejects(readBoundedBody(new Request(url,{method:"POST",headers,body:stream,duplex:"half"}),12),{status:413});
  }
});
test("multipart limits apply before parsing", async () => {
  const form = new FormData(); form.append("field","example");
  assert.equal((await readMultipart(request({},form),4096)).get("field"),"example");
  await assert.rejects(readMultipart(request({},form),16),{status:413});
  await assert.rejects(readMultipart(request({}, "{}"),4096),{status:415});
});
test("file signatures reject claimed type mismatches and SVG", async () => {
  const jpeg = Buffer.from("ffd8ffe0","hex");
  assert(matchesFileSignature(jpeg,"image/jpeg"));
  assert(!matchesFileSignature(jpeg,"image/png"));
  assert(!matchesFileSignature(Buffer.from("<svg/>"),"image/svg+xml"));
  assert(matchesFileSignature(Buffer.from("%PDF-1.7"),"application/pdf"));
  assert.deepEqual(await validatedFileBuffer(new Blob([jpeg],{type:"image/jpeg"})),jpeg);
  await assert.rejects(validatedFileBuffer(new Blob(["<html>"],{type:"image/jpeg"})),{status:400});
  await assert.rejects(validatedFileBuffer(new Blob(["%PDF-"],{type:"application/pdf"})),{status:400});
  assert(await validatedFileBuffer(new Blob(["%PDF-"],{type:"application/pdf"}),SUPPORT_MIME_TYPES));
});
test("new session IDs are unique and older expiring tokens remain valid", () => {
  const original = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "test-secret-only-not-a-production-value";
  try {
    const user = {_id:"5f172a932a931d837aaaaaaa",role:"user"};
    const first = createSession(user), second = createSession(user);
    assert.notEqual(first,second);
    assert.notEqual(sessionKey(first),sessionKey(second));
    assert.equal(sessionKey(first).length,64);
    assert(sessionClaims(first).jti);
    assert(sessionClaims(jwt.sign({id:user._id},process.env.JWT_SECRET,{expiresIn:60})));
    assert.equal(sessionClaims(jwt.sign({id:user._id},process.env.JWT_SECRET)),null);
    assert.equal(sessionClaims(jwt.sign({id:user._id},process.env.JWT_SECRET,{expiresIn:-1})),null);
    assert(RevokedSession.schema.indexes().some(([keys,opts])=>keys.expiresAt===1&&opts.expireAfterSeconds===0));
  } finally {
    if (original === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = original;
  }
});
test("support message input enforces lengths, categories and permitted attachment URLs", () => {
  const valid = {url:"https://res.cloudinary.com/testcloud/image/upload/v1/NestMe/support/sample.jpg"};
  assert.equal(validateSupportMessage({attachments:[valid]},"testcloud").message,"Attachment");
  assert.equal(validateTicketInput({subject:"  Issue ",message:"help"}).subject,"Issue");
  assert.throws(()=>validateTicketInput({subject:"x",message:"x",priority:"urgent"}),{status:400});
  assert.throws(()=>validateSupportMessage({message:"x".repeat(4001)}),{status:400});
  assert.throws(()=>validateSupportMessage({attachments:Array(5).fill(valid)},"testcloud"),{status:400});
  for(const url of ["javascript:alert(1)","https://evil.example/NestMe/support/sample.jpg","https://res.cloudinary.com/other/image/upload/NestMe/support/sample.jpg","https://res.cloudinary.com/testcloud/image/upload/NestMe/elsewhere/sample.jpg","https://res.cloudinary.com/testcloud/image/upload/NestMe/support/sample%2Fother.jpg"]) {
    assert.throws(()=>validateSupportMessage({attachments:[{url}]},"testcloud"),{status:400});
  }
});
test("email template escapes injected markup and excludes non-Cloudinary image URLs", () => {
  assert.equal(escapeHtml("<a & \"' >"),"&lt;a &amp; &quot;&#39; &gt;");
  assert.equal(emailPropertyImage("javascript:alert(1)"),null);
  assert.equal(emailPropertyImage("https://res.cloudinary.com.evil.example/x"),null);
  assert(emailPropertyImage("https://res.cloudinary.com/testcloud/image/upload/example.jpg"));
});
test("admin maintenance GET cannot perform writes; logout and socket revocation are wired", () => {
  const source = file => readFileSync(new URL("../"+file,import.meta.url),"utf8");
  assert.match(source("src/app/api/admin/fix-properties-posted/route.js"),/export function GET\(\) \{\s*return json\([^\n]+405/);
  assert.match(source("src/app/api/admin/fix-properties-posted/route.js"),/\}, \["admin"\]\)/);
  assert.match(source("src/app/api/auth/logout/route.js"),/await revokeSession\(token, claims\)/);
  assert.match(source("src/lib/getAuthUser.js"),/await isSessionRevoked\(token\)/);
  assert.match(source("src/lib/socket.js"),/await isSessionRevoked\(token\)/);
});
