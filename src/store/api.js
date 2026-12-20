"use client";

import { buildCreateApi, coreModule, reactHooksModule, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { useDispatch, useSelector, useStore } from "./context.js";

const createApi = buildCreateApi(
  coreModule(),
  reactHooksModule({ hooks: { useDispatch, useSelector, useStore } }),
);

export const api = createApi({
  
  reducerPath: "api",
  baseQuery: fetchBaseQuery({
    baseUrl: "/api",
    credentials: "include",
  }),
  tagTypes: [
    "SupportTickets",
    "SupportTicket",
    "AdminSupportTickets",
    "AdminSupportTicket",
    "Agent",
    "Property",
    "Admin", "User",
    "UserLeads",
    "Lead",
    "Notification",
    "Notifications",
    "Saved",
    "Properties",
    "Subscription",
    "Enquiries",
    "Leads",
    "PendingProperties"],
  endpoints: () => ({}),
});
