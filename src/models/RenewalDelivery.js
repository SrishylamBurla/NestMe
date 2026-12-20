import mongoose from "mongoose";

const schema = new mongoose.Schema({
  _id: String,
  user: { type:mongoose.Schema.Types.ObjectId, required:true },
  plan: { type:mongoose.Schema.Types.ObjectId, required:true },
  endDate: {type:Date,required:true},
  stage: {type:String,enum:["7d","3d","1d","expired"],required:true},
  channel: {type:String,enum:["email","push"],required:true},
  recipientHash: {type:String,required:true},
  state: {type:String,enum:["queued","sending","retry","accepted","failed","skipped"],default:"queued"},
  attempts: {type:Number,default:0},
  dueAt: Date, lease: String, reason: String, acceptedAt: Date,
}, {timestamps:true});
schema.index({state:1,dueAt:1});
schema.index({createdAt:1},{expireAfterSeconds:90*86400});
export default mongoose.models.RenewalDelivery || mongoose.model("RenewalDelivery",schema);
