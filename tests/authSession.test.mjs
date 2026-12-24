import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import {renderToString} from "react-dom/server";
import {AuthSessionContext, useAuth} from "../src/hooks/useAuth.js";
import {readFileSync} from "node:fs";

function Probe(){
  const {user,isLoading}=useAuth();
  return React.createElement("p",null,isLoading?"pending":user?.name||"guest");
}
const render=session=>renderToString(React.createElement(AuthSessionContext.Provider,{value:session},React.createElement(Probe)));

test("a detached account consumer prerenders without Redux or a browser",()=>{
  assert.equal(renderToString(React.createElement(Probe)),"<p>pending</p>");
});
test("session consumers render only the current provider account",()=>{
  assert.equal(render({user:{name:"First"}}),"<p>First</p>");
  assert.equal(render({user:null}),"<p>guest</p>");
  assert.equal(render({user:{name:"Second"}}),"<p>Second</p>");
  assert.equal(renderToString(React.createElement(Probe)),"<p>pending</p>");
});
test("saved searches read the session through the shared provider",()=>{
  const read=p=>readFileSync(new URL("../src/"+p,import.meta.url),"utf8");
  assert.match(read("components/AuthProvider.jsx"),/AuthSessionContext.Provider/);
  assert.match(read("app/Providers.jsx"),/<AuthProvider>/);
  assert.doesNotMatch(read("hooks/useAuth.js")+read("app/saved-searches/page.jsx"),/useGetMeQuery|react-redux/);
});
