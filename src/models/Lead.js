import mongoose from "mongoose";

const followEventSchema = new mongoose.Schema({
  action: { type: String, enum: ["note", "schedule", "cancel", "complete", "status"], required: true },
  at: { type: Date, required: true },
  due: Date,
  note: { type: String, maxlength: 500 },
  status: { type: String, enum: ["new", "contacted", "closed", "rejected"] },
}, { _id: false });
const followReminderSchema = new mongoose.Schema({
  agent: { type: mongoose.Schema.Types.ObjectId, ref: "AgentProfile", required: true },
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  scheduleRevision: { type: Number, required: true, min: 1 },
  state: { type: String, enum: ["pending", "recorded", "skipped"], default: "pending" },
  processedAt: Date,
}, { _id: false });
const followPlanSchema = new mongoose.Schema({
  due: { type: Date, default: null },
  revision: { type: Number, default: 0, min: 0 },
  history: { type: [followEventSchema], default: [] },
  reminder: { type: followReminderSchema, default: undefined },
}, { _id: false });

const leadSchema = new mongoose.Schema(
  {
    property: { type: mongoose.Schema.Types.ObjectId, ref: "Property" },

    agent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AgentProfile",
      default: null,
    },

    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },

    name: String,
    email: String,
    phone: String,
    message: String,

    // Agent-private: outgoing enquiry queries must not expose notes or plans.
    plan: { type: followPlanSchema, default: undefined, select: false },

    status: {
      type: String,
      enum: ["new", "contacted", "closed", "rejected"],
      default: "new",
    },
  },
  { timestamps: true }
);


leadSchema.index({"plan.reminder.state":1,"plan.due":1,_id:1});
leadSchema.index({user:1,createdAt:-1});
leadSchema.index({owner:1,createdAt:-1});
leadSchema.index({agent:1,createdAt:-1});
leadSchema.index({property:1,user:1,createdAt:-1});
export default mongoose.models.Lead ||
  mongoose.model("Lead", leadSchema);



//   import mongoose from "mongoose";

// const leadSchema = new mongoose.Schema({
//   property: { type: mongoose.Schema.Types.ObjectId, ref: "Property" },
//   agent: { type: mongoose.Schema.Types.ObjectId, ref: "AgentProfile", default: null },
//   owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
//   user: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, // sender
//   name: String,
//   email: String,
//   phone: String,
//   message: String,
//   status: { type: String, default: "new" }
// }, { timestamps: true });


// export default mongoose.models.Lead ||
//   mongoose.model("Lead", leadSchema);
