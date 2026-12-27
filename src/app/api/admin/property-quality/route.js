import {checks} from "@/lib/propertyChecks";
import { protectedRoute, readJson, json } from "@/lib/apiProtection";
import { validObjectId } from "@/lib/securityRules";
import {
  assessListing,
  hasDuplicateKey,
  isDue,
  revisionFilter,
} from "@/lib/listingQuality";
import Property from "@/models/Property";
import ListingReport from "@/models/ListingReport";

const pageSize = 30;
const fields =
  "title city state address areaSqFt beds baths listingType propertyType listingStatus approvalStatus location priceValue priceLabel description amenities images.url createdAt listingVerifiedAt availabilityConfirmedAt qualityRevision";
function summary(p) {
  const {
    _id,
    title,
    city,
    state,
    address,
    areaSqFt,
    listingType,
    propertyType,
    listingStatus,
    approvalStatus,
    location,
    priceValue,
    priceLabel,
    listingVerifiedAt,
    qualityRevision = 0,
  } = p;
  return {
    _id,
    title,
    city,
    state,
    address,
    areaSqFt,
    listingType,
    propertyType,
    listingStatus,
    approvalStatus,
    location,
    priceValue,
    priceLabel,
    listingVerifiedAt,
    qualityRevision,
    due: isDue(p),
    flags:checks(p),
    preview:(Array.isArray(p.images)?p.images:[]).map(i=>i?.url).filter(u=>typeof u==="string"&&/^https:\/\/res\.cloudinary\.com\/[a-z0-9_-]+\/image\/upload\//i.test(u)).slice(0,6),
    ...assessListing(p),
  };
}

export const GET = protectedRoute(
  async (req) => {
    const params = new URL(req.url).searchParams;
    const cursor = params.get("before");
    if (cursor && !validObjectId(cursor))
      return json({ message: "Invalid cursor" }, 400);
    const filter = cursor ? { _id: { $lt: cursor } } : {};
    const open = await ListingReport.countDocuments({
      status: "open",
    }).maxTimeMS(5000);
    const reports = params.get("view") === "reports";
    const rows = reports
      ? await ListingReport.find({ ...filter, status: "open" })
          .select("property reason detail createdAt")
          .populate("property", fields)
          .sort({ _id: -1 })
          .limit(pageSize + 1)
          .lean()
          .maxTimeMS(8000)
      : await Property.find(filter)
          .select(fields)
          .sort({ _id: -1 })
          .limit(pageSize + 1)
          .lean()
          .maxTimeMS(8000);
    const next = rows.length > pageSize ? rows[pageSize - 1]._id : null;
    const page = rows.slice(0, pageSize);
    if (reports)
      return json({
        open,
        next,
        items: page.map(({ _id, reason, detail, createdAt, property }) => ({
          _id,
          reason,
          detail,
          createdAt,
          property: property ? summary(property) : null,
        })),
      });
    // Match against all inventory, including records outside this page.
    const matches = await Property.aggregate([
      {
        $match: {
          _id: { $in: page.filter(hasDuplicateKey).map((p) => p._id) },
        },
      },
      {
        $lookup: {
          from: Property.collection.name,
          localField: "city",
          foreignField: "city",
          let: {
            id: "$_id",
            state: "$state",
            address: "$address",
            kind: "$propertyType",
            area: "$areaSqFt",
            beds: "$beds",
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $ne: ["$_id", "$$id"] },
                    { $eq: ["$state", "$$state"] },
                    { $eq: ["$address", "$$address"] },
                    { $eq: ["$propertyType", "$$kind"] },
                    { $eq: ["$areaSqFt", "$$area"] },
                    { $eq: ["$beds", "$$beds"] },
                  ],
                },
              },
            },
            { $limit: 3 },
            { $project: { _id: 1, title: 1 } },
          ],
          as: "similar",
        },
      },
      { $project: { similar: 1 } },
    ])
      .collation({ locale: "en", strength: 2 })
      .option({ maxTimeMS: 8000 });
    const byId = new Map(matches.map((m) => [String(m._id), m.similar]));
    return json({
      open,
      next,
      items: page.map((p) => ({
        _id: p._id,
        property: summary(p),
        similar: byId.get(String(p._id)) || [],
      })),
    });
  },
  ["admin"],
);

export const POST = protectedRoute(
  async (req, ctx, user) => {
    const { id, action, revision } = await readJson(req, 2048);
    if (!validObjectId(id)) return json({ message: "Invalid ID" }, 400);
    if (["resolved", "dismissed"].includes(action)) {
      const result = await ListingReport.updateOne(
        { _id: id, status: "open" },
        {
          $set: {
            status: action,
            reviewedBy: user._id,
            reviewedAt: new Date(),
          },
        },
      );
      return result.matchedCount
        ? json({ ok: true })
        : json({ message: "Report already closed. Refresh the queue." }, 409);
    }
    if (
      !["verify", "revoke"].includes(action) ||
      !Number.isSafeInteger(revision) ||
      revision < 0
    )
      return json({ message: "Invalid review" }, 400);
    const filter = { _id: id, ...revisionFilter(revision) };
    const p = await Property.findOne(filter).select(fields).lean();
    if (!p)
      return json(
        { message: "Listing changed. Refresh before reviewing." },
        409,
      );
    if (action === "verify" && !assessListing(p).canVerify)
      return json(
        {
          message:
            "Check approval, availability, price, photo, address, title, purpose and map pin first.",
        },
        409,
      );
    const result = await Property.updateOne(
      filter,
      {
        $set: { listingVerifiedAt: action === "verify" ? new Date() : null },
        $inc: { qualityRevision: 1 },
      },
      { timestamps: false },
    );
    return result.matchedCount
      ? json({ ok: true })
      : json({ message: "Listing changed. Please refresh." }, 409);
  },
  ["admin"],
);
