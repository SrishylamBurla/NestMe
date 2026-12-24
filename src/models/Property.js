import mongoose from "mongoose";

const propertySchema = new mongoose.Schema(
  {
    /* ---------------- BASIC INFO ---------------- */
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
    },

    description: {
      type: String,
      trim: true,
    },

    listingType: {
      type: String,
      enum: ["sale", "rent", "lease"],
      required: true,
    },

    propertyType: {
      type: String,
      enum: ["apartment", "villa", "plot", "commercial"],
      required: true,
    },

    approvalStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },

    listingStatus: {
      type: String,
      enum: ["available", "sold", "rented"],
      default: "available",
    },

    rejectionReason: String,
    
    /* ---------------- PRICING ---------------- */
    priceLabel: String,
    priceValue: {
      type: Number,
      required: true,
    },
    pricePerSqFt: String,

    /* ---------------- LOCATION ---------------- */
    city: {
      type: String,
      required: true,
      index: true,
    },

    state: {
      type: String,
      required: true,
    },

    address: String,

    location: {
      lat: { type: Number, min: -90, max: 90 },
      lng: { type: Number, min: -180, max: 180 },
    },

    /* ---------------- PROPERTY DETAILS ---------------- */
    beds: { type: Number, default: 0 },
    baths: { type: Number, default: 0 },
    areaSqFt: Number,

    furnishing: {
      type: String,
      enum: ["none", "semi", "full"],
      default: "none",
    },

    facing: String,

    /* ---------------- MEDIA ---------------- */
    images: [
  {
    url: String,
    public_id: String,
  }
],


    floorPlanUrl: { type: String, default: "", maxlength: 2048 },
    videoTourUrl: { type: String, default: "", maxlength: 2048 },
    virtualTourUrl: { type: String, default: "", maxlength: 2048 },

    /* ---------------- AMENITIES ---------------- */
    amenities: {
      type: [String],
      default: [],
    },

    /* ---------------- RELATIONS ---------------- */
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    agent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AgentProfile",
    },

    /* ---------------- META ---------------- */
  
    listingVerifiedAt: Date,
    availabilityConfirmedAt: Date,
    qualityRevision: {type:Number,default:0},
    viewsCount: { type: Number, default: 0 },
    leadsCount: { type: Number, default: 0 },
    isFeatured: { type: Boolean, default: false },
  },
  { timestamps: true },
);

/* -------- INDEXES -------- */
propertySchema.index({city:1,state:1,address:1,propertyType:1,areaSqFt:1,beds:1},{collation:{locale:"en",strength:2}});
propertySchema.index({owner:1,createdAt:-1});
propertySchema.index({agent:1,createdAt:-1});
propertySchema.index({approvalStatus:1,listingStatus:1,listingType:1,propertyType:1,city:1,createdAt:-1});
propertySchema.index({approvalStatus:1,listingStatus:1,createdAt:-1});
propertySchema.index({ city: 1, priceValue: 1 });
propertySchema.index({ approvalStatus: 1, listingStatus: 1, "location.lat": 1, "location.lng": 1 });
propertySchema.index({ listingType: 1 });
propertySchema.index({ approvalStatus: 1 });
propertySchema.index({ propertyType: 1 });

export default mongoose.models.Property ||
  mongoose.model("Property", propertySchema);
