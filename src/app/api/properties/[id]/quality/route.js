import { protectedRoute, json, readJson, rateLimit } from "@/lib/apiProtection";
import { validObjectId } from "@/lib/securityRules";
import { reportInput, FRESH_DAYS } from "@/lib/listingQuality";
import Property from "@/models/Property";
import ListingReport from "@/models/ListingReport";

export const POST = protectedRoute(async (req, { params }, user) => {
  const { id } = await params;
  if (!validObjectId(id)) return json({ message: "Invalid listing" }, 400);
  const body = await readJson(req, 4096);
  const filter = {
    _id: id,
    approvalStatus: "approved",
    listingStatus: "available",
  };
  if (body.action === "confirm") {
    const cutoff = new Date(Date.now() - FRESH_DAYS * 86400000);
    const updated = await Property.findOneAndUpdate(
      {
        ...filter,
        owner: user._id,
        $or: [
          { availabilityConfirmedAt: { $lte: cutoff } },
          { availabilityConfirmedAt: null, createdAt: { $lte: cutoff } },
        ],
      },
      { $currentDate: { availabilityConfirmedAt: true } },
      { returnDocument: "after", timestamps: false },
    )
      .select("availabilityConfirmedAt")
      .lean();
    return updated
      ? json(updated)
      : json(
          {
            message:
              "Only the owner can confirm an available listing when due.",
          },
          409,
        );
  }
  const fields = reportInput(body);
  if (body.action !== "report" || !fields)
    return json(
      { message: "Select a reason and use up to 500 characters." },
      400,
    );
  const denied = await rateLimit("listing-report", user._id, 10);
  if (denied) return denied;
  if (!(await Property.exists({ ...filter, owner: { $ne: user._id } })))
    return json({ message: "This listing cannot be reported." }, 404);
  try {
    await ListingReport.create({ ...fields, property: id, reporter: user._id });
    return json({ message: "Report sent for review." }, 201);
  } catch (e) {
    if (e.code === 11000)
      return json({ message: "Your report is already awaiting review." }, 409);
    throw e;
  }
});
