import mongoose from "mongoose";
const schema=new mongoose.Schema({
 _id:String,provider:{type:String,enum:["razorpay","stripe"],required:true},externalId:{type:String,required:true},
 user:{type:mongoose.Schema.Types.ObjectId,ref:"User",required:true},plan:{type:String,enum:["basic"],required:true},
 amount:{type:Number,required:true},currency:{type:String,required:true},status:{type:String,enum:["pending","credited"],default:"pending"},
 paymentKey:String,creditedAt:Date,subscriptionId:{type:mongoose.Schema.Types.ObjectId,ref:"Subscription"},agentProfileId:{type:mongoose.Schema.Types.ObjectId,ref:"AgentProfile"},
},{timestamps:true});
schema.index({paymentKey:1},{unique:true,sparse:true});
schema.index({user:1,createdAt:-1});
export default mongoose.models.PaymentOrder || mongoose.model("PaymentOrder",schema);
