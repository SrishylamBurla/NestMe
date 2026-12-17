// Display only public, available listings. Do not rank or promote individual agents.
export function availableHomeListings(properties) {
  return Array.isArray(properties)
    ? properties.filter(p => p && p.approvalStatus === "approved" && p.listingStatus === "available")
    : [];
}

const validId = (value) => typeof value === "string" && /^[a-f0-9]{24}$/i.test(value);

// These links use the existing authentication, listing and subscription flows.
// The backend remains authoritative for eligibility and listing quotas.
export function homeListingActions(user, access) {
  const role = access?.role || user?.role;
  const owner = role === "user" && access?.canPost === false
    ? { href: "/my-properties", label: "Manage your listing" }
    : { href: "/add-property", label: "List a property" };

  let agent;
  if (role === "admin") {
    agent = { href: "/admin/agents", label: "Manage agents" };
  } else if (role === "agent") {
    agent = validId(user?.agentProfileId)
      ? { href: `/agents/${user.agentProfileId}/dashboard`, label: "Open agent dashboard" }
      : { href: "/me", label: "View your account" };
  } else {
    agent = user
      ? { href: "/subscribe", label: "View subscription plans" }
      : { href: "/login?next=%2Fsubscribe", label: "Explore subscription plans" };
  }
  return { owner, agent };
}
