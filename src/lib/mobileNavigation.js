// One route policy for the shared bottom navigation and the header account
// trigger. Do not cover forms, detail-page contact bars, or admin workspaces.
const generalRoutes = new Set([
  "/", "/rental-finder", "/explore", "/locality-insights", "/compare",
  "/notifications", "/saved", "/saved-searches", "/shortlists", "/site-visits",
  "/me", "/my-properties", "/my-leads", "/my-enquiries",
]);
const agentSections = new Set(["dashboard", "properties", "leads", "enquiries", "appointments"]);
const supportedRoles = new Set(["user", "agent", "admin"]);

export function agentWorkspace(user) {
  return user?.role === "agent" && /^[a-f0-9]{24}$/i.test(String(user.agentProfileId || ""))
    ? `/agents/${user.agentProfileId}`
    : null;
}

export function hasMobileNavigation(pathname, user) {
  if (!user || !supportedRoles.has(user.role)) return false;
  if (generalRoutes.has(pathname)) return true;
  const workspace = agentWorkspace(user);
  if (!workspace || typeof pathname !== "string" || !pathname.startsWith(workspace + "/")) return false;
  // Only the agent's own top-level workspace pages (never edit/detail forms).
  return agentSections.has(pathname.slice(workspace.length + 1));
}

const item = (key, icon, label, href) => ({ key, icon, label, href });

export function mobileNavItems(user) {
  if (!user || !supportedRoles.has(user.role)) return [];
  const account = item("account", "person", "Account", "/me");
  const home = item("home", "home", "Home", "/");
  const post = item("post", "add", "List property", "/add-property");
  const workspace = agentWorkspace(user);
  if (user.role === "admin") return [
    home,
    item("dashboard", "dashboard", "Dashboard", "/admin/dashboard"),
    item("properties", "apartment", "Properties", "/admin/properties"),
    item("users", "groups", "Users", "/admin/users"),
    account,
  ];
  if (workspace) return [
    home,
    item("dashboard", "dashboard", "Dashboard", workspace + "/dashboard"),
    post,
    item("leads", "groups", "Leads", workspace + "/leads"),
    account,
  ];
  return [
    home,
    item("listings", "inventory_2", "Listings", "/my-properties"),
    post,
    item("leads", "groups", "Leads", "/my-leads"),
    account,
  ];
}

export function activeMobileNavKey(pathname, user) {
  const workspace = agentWorkspace(user);
  if (["/", "/explore", "/locality-insights", "/rental-finder"].includes(pathname)) return "home";
  if (["/me", "/notifications", "/saved", "/saved-searches", "/shortlists", "/site-visits", "/compare", "/my-enquiries"].includes(pathname)) return "account";
  if (pathname === "/my-properties") return workspace ? "dashboard" : "listings";
  if (pathname === "/my-leads") return "leads";
  if (workspace && [workspace + "/leads", workspace + "/enquiries"].includes(pathname)) return "leads";
  if (workspace && [workspace + "/dashboard", workspace + "/properties", workspace + "/appointments"].includes(pathname)) return "dashboard";
  return null;
}

export function accountDestinations(user) {
  const workspace = agentWorkspace(user);
  const roleLinks = user?.role === "admin"
    ? [["dashboard", "Admin dashboard", "/admin/dashboard"], ["inventory_2", "My properties", "/my-properties"]]
    : [
        ...(workspace ? [
          ["dashboard", "Agent dashboard", workspace + "/dashboard"],
          ["inventory_2", "My listings", workspace + "/properties"],
          ["groups", "Leads", workspace + "/leads"],
        ] : [
          ["inventory_2", "My properties", "/my-properties"],
          ["groups", "My leads", "/my-leads"],
        ]),
        ["add_circle", "List property", "/add-property"],
        ["credit_card", "Subscription", "/subscribe"],
      ];
  return [
    roleLinks,
    [
      ["person", "My profile", "/me"],
      ["notifications", "Notifications", "/notifications"],
      ["favorite", "Saved properties", "/saved"],
      ["mail", "My enquiries", "/my-enquiries"],
      ["event_available", "Site visits", "/site-visits"],
      ["notifications_active", "Saved searches", "/saved-searches"],
      ["collections_bookmark", "Shortlists", "/shortlists"],
      ["compare_arrows", "Compare properties", "/compare"],
    ],
  ];
}
