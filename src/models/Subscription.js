import mongoose from "mongoose";

const subscriptionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    plan: {
      type: String,
      enum: ["basic", "pro", "enterprise"],
      required: true,
    },

    currency: { type: String, enum: ["INR","USD"] },
    provider: { type: String, enum: ["razorpay","stripe"] },
    price: {
      type: Number,
      required: true,
    },

    startDate: {
      type: Date,
      default: Date.now,
    },

    endDate: {
      type: Date,
      required: true,
    },

    status: {
      type: String,
      enum: ["active", "expired", "cancelled"],
      default: "active",
    },

    nextReminderAt: { type: Date, default: null },
    paymentId: String, // Razorpay / Stripe ID
  },
  { timestamps: true }
);

subscriptionSchema.index({user:1,status:1,endDate:-1});
subscriptionSchema.index({status:1,endDate:1,_id:1});
export default mongoose.models.Subscription ||
  mongoose.model("Subscription", subscriptionSchema);
