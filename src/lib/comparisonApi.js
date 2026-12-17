import { propertyIds } from "./discoveryRules.js";
import { MAX_COMPARISON_IDS } from "./comparisonSelection.js";

// Injectable dependencies keep the exact HTTP handler testable without MongoDB.
// Only the API route supplies the real public-property lookup.
export function createComparisonHandler({ connect, load, respond }) {
  return async function GET(req) {
    let ids;
    try {
      ids = propertyIds(new URL(req.url).searchParams.getAll("id"), MAX_COMPARISON_IDS);
    } catch (error) {
      return respond({ message: error.message }, 400);
    }

    if (!ids.length) return respond({ properties: [] });
    try {
      await connect();
      return respond({ properties: await load(ids) });
    } catch (error) {
      console.error("COMPARE", error?.name);
      return respond({ message: "Unable to load comparison" }, 500);
    }
  };
}
