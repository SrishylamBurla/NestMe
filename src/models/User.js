import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    /* ===== BASIC INFO ===== */

    name: { type: String, required: true },

    email: {
      type: String,
      default: undefined,
      sparse: true,
      unique: true,
    },

    password: {
      type: String,
      required: false,
      default: null,
    },

    phone: {
      type: String,
      unique: true,
      sparse: true,
      set: (val) => val.replace(/\D/g, "").slice(-10), // 🔥 FORCE ALWAYS
    },
    avatar: String,

    fcmTokens: {
      type: [String],
      default: [],
    },
    /* ===== ROLE SYSTEM ===== */

    role: {
      type: String,
      enum: ["user", "agent", "admin"],
      default: "user",
    },

    agentProfileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AgentProfile",
      default: null,
    },

    /* ===== VERIFICATION ===== */

    isVerified: { type: Boolean, default: false },

    emailVerificationOTP: String,
    emailVerificationExpiry: Date,

    phoneOTP: String,
    phoneOTPExpiry: Date,

    /* ===== PASSWORD RESET ===== */

    resetOTP: String,
    resetOTPExpiry: Date,

    /* ===== ACTIVITY ===== */

    propertiesPosted: { type: Number, default: 0 },

    /* ===== PREFERENCES ===== */

    emailSubscribed: { type: Boolean, default: true },

    /* ===== SECURITY ===== */

    lastLogin: Date,
    sessionVersion: { type: Number, default: 0 },
    securityRevision: { type: Number, default: 0 },
    phoneVerifiedAt: Date,
    subscriptionId: { type: mongoose.Schema.Types.ObjectId, ref: "Subscription", default: null },

    loginProvider: {
      type: String,
      enum: ["email", "google", "phone"],
      default: "email",
    },

    googleId: {
      type: String,
      default: null,
    },
    accountStatus: {
      type: String,
      enum: ["active", "suspended", "deleted"],
      default: "active",
    },
    pushTokens: {
      type: [String],
      default: [],
    },
    resetToken: String,
    resetTokenExpiry: Date,
  },
  { timestamps: true },
);

userSchema.index({googleId:1},{unique:true,partialFilterExpression:{googleId:{$type:"string"}},name:"unique_google_identity"});

export default mongoose.models.User || mongoose.model("User", userSchema);
