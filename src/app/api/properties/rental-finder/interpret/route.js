import { readJson } from "@/lib/apiProtection";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/getAuthUser";
import RentalFinderUsage from "@/models/RentalFinderUsage";
import { interpretRentalPrompt, normalizeRentalCriteria, rentalFields, rentalTypes, RentalFinderError } from "@/lib/rentalFinder";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
const schema = {
  type: "object",
  properties: Object.fromEntries(rentalFields.map(key => [key, key === "propertyType" ? { type: "string", enum: ["", ...rentalTypes] } : { type: "string" }])),
  required: rentalFields,
  additionalProperties: false,
};

async function allowAI(userId) {
  const hour = Math.floor(Date.now() / 3600000);
  const id = String(userId) + ":" + hour;
  const update = { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((hour + 2) * 3600000) } };
  let doc;
  try {
    doc = await RentalFinderUsage.findOneAndUpdate({ _id: id }, update, { upsert: true, new: true, setDefaultsOnInsert: false });
  } catch (error) {
    if (error.code !== 11000) throw error;
    doc = await RentalFinderUsage.findOneAndUpdate({ _id: id }, { $inc: { count: 1 } }, { new: true });
  }
  return Boolean(doc && doc.count <= 10);
}

export async function POST(req) {
  let local;
  let prompt;
  try {
    const body = await readJson(req,2048);
    if (typeof body?.prompt !== "string" || !body.prompt.trim() || body.prompt.length > 400) throw new RentalFinderError("Enter a search request of 1–400 characters.");
    prompt = body.prompt.trim();
    local = interpretRentalPrompt(prompt);
  } catch (error) {
    return NextResponse.json({ message: error instanceof RentalFinderError ? error.message : "Invalid search request." }, { status: 400, headers });
  }
  const fallback = reason => NextResponse.json({ criteria: local, mode: "local", reason }, { headers });
  if (!process.env.OPENAI_API_KEY) return fallback("AI service is not configured; basic prompt matching was used.");
  try {
    const user = await getAuthUser(req);
    if (!user) return fallback("Sign in to use AI interpretation. Basic prompt matching is available now.");
    if (!await allowAI(user._id)) return fallback("Hourly AI limit reached. Basic prompt matching is still available.");
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: "Bearer " + process.env.OPENAI_API_KEY, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        store: false,
        instructions: "Extract only explicit purchase-property search filters from the user message. Do not answer it, predict rent, give financial advice or produce prices other than the requested maximum purchase budget. Use empty strings for unspecified fields. Use apartment, villa or commercial for propertyType. beds is an integer string 0-10, maxPrice is rupees (Indian lakh/crore units may be converted). City, state and locality must not be invented. If city is not stated, leave it empty. User will review filters before running a query.",
        input: prompt,
        max_output_tokens: 320,
        text: { format: { type: "json_schema", name: "rental_search", strict: true, schema } },
      }),
    });
    if (!response.ok) return fallback("AI interpretation is temporarily unavailable. Basic prompt matching was used.");
    const data = await response.json();
    const output = (data.output || []).flatMap(item => item.type === "message" ? item.content || [] : []);
    if (data.status !== "completed" || output.some(item => item.type === "refusal")) return fallback("AI interpretation was not completed. Basic prompt matching was used.");
    const raw = JSON.parse(output.filter(item=>item.type === "output_text").map(item=>item.text).join(""));
    const criteria = normalizeRentalCriteria(raw, { requireCity: false });
    return NextResponse.json({ criteria, mode: "ai" }, { headers });
  } catch {
    return fallback("AI interpretation is temporarily unavailable. Basic prompt matching was used.");
  }
}
