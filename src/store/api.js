import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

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
