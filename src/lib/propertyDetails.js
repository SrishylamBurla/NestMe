export function calculateMortgage(price, downPercent, annualRate, years) {
  if (![price, downPercent, annualRate, years].every(Number.isFinite) ||
      price <= 0 || downPercent < 0 || downPercent > 100 || annualRate < 0 ||
      annualRate > 100 || years <= 0 || years > 50) return null;
  const principal = price * (1 - downPercent / 100);
  const months = Math.round(years * 12);
  if (!months) return null;
  const rate = annualRate / 1200;
  const monthly = rate === 0 ? principal / months : principal * rate / -Math.expm1(-months * Math.log1p(rate));
  return { principal, monthly, interest: Math.max(0, monthly * months - principal), downPayment: price - principal };
}
export function safeMediaUrl(value) {
  if (typeof value !== "string" || value.length > 2048) return "";
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
  } catch { return ""; }
}
export function canEditMedia(property, user) {
  if (!user?._id || !property) return false;
  const id = (value) => String(value?._id ?? value ?? "");
  return user.role === "admin" || id(property.owner) === id(user) ||
    (user.role === "agent" && !!user.agentProfileId && id(property.agent) === id(user.agentProfileId));
}
export function ratingSummary(reviews) {
  const values = (reviews || []).map(r => r.rating).filter(r => Number.isInteger(r) && r >= 1 && r <= 5);
  return { count: values.length, average: values.length ? values.reduce((a,b) => a+b,0)/values.length : 0,
    bars: [5,4,3,2,1].map(star => ({star, count: values.filter(v => v === star).length, percent: values.length ? values.filter(v => v === star).length / values.length * 100 : 0})) };
}
