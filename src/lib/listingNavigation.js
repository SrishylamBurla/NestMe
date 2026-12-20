// Preserve only known listing/subscription destinations after authentication.
// Never redirect to arbitrary user-provided URLs.
export function listingDestination(search = "") {
  const next = new URLSearchParams(search).get("next");
  return next === "/add-property" || next === "/subscribe" || next === "/notifications" ? next : "/";
}

export function authIntentHref(path, search = "") {
  const next = listingDestination(search);
  return next === "/" ? path : `${path}?${new URLSearchParams({ next })}`;
}

export function isListingDraftDirty(form, initialForm, listingType, imageCount) {
  return listingType !== "sale" || imageCount > 0 ||
    Object.keys(initialForm).some(key => JSON.stringify(form[key]) !== JSON.stringify(initialForm[key]));
}
