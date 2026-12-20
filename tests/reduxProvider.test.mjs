import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToString } from "react-dom/server";
import { Provider } from "react-redux";
import { api } from "../src/store/api.js";
import { makeStore } from "../src/store/store.js";
import { NestMeReduxContext, useDispatch, useStore } from "../src/store/context.js";
import { readFileSync } from "node:fs";

const probe = api.injectEndpoints({endpoints: builder => ({
  contextProbe: builder.query({query: () => "/never-called"}),
  contextMutation: builder.mutation({query: () => "/never-called"}),
})});

test("RTK Query and standalone dispatch share the explicit provider in a production render", () => {
  const outer = makeStore();
  const inner = makeStore();
  assert.notEqual(outer, inner);
  function Child() {
    const store = useStore();
    const dispatch = useDispatch();
    const query = probe.useContextProbeQuery(undefined, {skip:true});
    const [,mutation] = probe.useContextMutationMutation();
    assert.equal(store, inner);
    assert.equal(dispatch, inner.dispatch);
    assert.equal(query.isUninitialized, true);
    assert.equal(mutation.isUninitialized, true);
    return React.createElement("p", null, "rendered");
  }
  // The explicit NestMe provider works without any default Redux context.
  const html = renderToString(React.createElement(Provider, {
    store: inner, context: NestMeReduxContext,
  }, React.createElement(Child)));
  assert.match(html,/rendered/);
  assert.deepEqual(outer.getState().api.queries,{});
});
test("requests do not share cached data", () => {
  const a=makeStore(), b=makeStore();
  a.dispatch(probe.util.upsertQueryEntries([{endpointName:"contextProbe",arg:undefined,value:{name:"test user"}}]));
  assert.equal(probe.endpoints.contextProbe.select()(a.getState()).data.name,"test user");
  assert.equal(probe.endpoints.contextProbe.select()(b.getState()).data,undefined);
  a.dispatch(probe.util.resetApiState());
  b.dispatch(probe.util.resetApiState());
});
test("root and global client components stay under one shared provider boundary", () => {
  const root=readFileSync(new URL("../src/app/layout.js",import.meta.url),"utf8");
  const wrapper=readFileSync(new URL("../src/app/Providers.jsx",import.meta.url),"utf8");
  assert.match(root,/<Providers>\{children\}<\/Providers>/);
  assert.match(wrapper,/<Provider context=\{NestMeReduxContext\} store=\{store\}>[\s\S]*<SocketProvider>[\s\S]*<AuthProvider>[\s\S]*\{children\}[\s\S]*<BottomNav\s*\/>[\s\S]*<\/AuthProvider>[\s\S]*<\/SocketProvider>[\s\S]*<\/Provider>/);
});
