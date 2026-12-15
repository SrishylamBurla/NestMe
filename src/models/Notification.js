import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true, // faster queries
    },

    title: { type: String, required: true },
    message: { type: String, required: true },

    type: {
      type: String,
      enum: [
        "property-created",
        "property-approved",
        "property-pending",
        "property-rejected",
        "lead-received",
        "system",
      ],
      default: "system",
    },

    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    priority: {
      type: String,
      enum: ["low", "medium", "high"],
      default: "medium",
    },

    isRead: {
      type: Boolean,
      default: false,
    },

    link: String,
    alertKey: { type: String },
    pushState: {type:String,enum:["pending","attempted","sent","skipped","failed"]},
    pushAttemptedAt:Date,
  },
  { timestamps: true }
);

notificationSchema.index({user:1,alertKey:1}, {unique:true,partialFilterExpression:{alertKey:{$type:"string"}}});

notificationSchema.index({pushState:1,createdAt:1});
notificationSchema.index({user:1,createdAt:-1});

export default mongoose.models.Notification ||
  mongoose.model("Notification", notificationSchema);
