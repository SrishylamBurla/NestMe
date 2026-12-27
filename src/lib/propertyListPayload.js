// Only the explicit compact-card request changes response fields.
const fullFields = "title description listingType propertyType approvalStatus listingStatus priceLabel priceValue pricePerSqFt city state address location beds baths areaSqFt furnishing facing images amenities owner agent viewsCount createdAt updatedAt";
const cardFields = "title listingType propertyType approvalStatus listingStatus priceLabel priceValue pricePerSqFt city state address location beds baths areaSqFt furnishing images viewsCount createdAt updatedAt";
export function listingPayload(params) {
  const compact = params.get("card") === "1";
  return { fields: compact ? cardFields : fullFields, photoLimit: compact ? 3 : null, populateAgent: !compact };
}
export function applyListingPayload(query, options) {
  query.select(options.fields);
  if (options.photoLimit) query.slice("images", options.photoLimit);
  if (options.populateAgent) query.populate({path:"agent",select:"user designation city verified rating",populate:{path:"user",select:"name avatar"}});
  return query;
}
