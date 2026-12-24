// Never render an HTML error page, stack trace or upstream response body.
export async function readAuthResponse(response) {
  const ref = response.headers.get("x-nestme-request-id") || response.headers.get("x-vercel-id");
  const reference = ref && /^[A-Za-z0-9_:-]{1,100}$/.test(ref) ? " Reference " + ref + "." : "";
  const message = "Sign-in service unavailable (HTTP " + response.status + "). Please try again." + reference;
  const type = response.headers.get("content-type") || "";
  if (!/^application\/(?:[\w.-]+\+)?json(?:\s*;|$)/i.test(type)) throw new Error(message);
  const data = await response.json().catch(() => null);
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error(message);
  if (!response.ok && response.status >= 500) throw new Error(message);
  return data;
}
