import mongoose from "mongoose";
const schema=new mongoose.Schema({_id:{type:String,required:true},user:{type:mongoose.Schema.Types.ObjectId,ref:"User",required:true},agent:{type:mongoose.Schema.Types.ObjectId,ref:"AgentProfile"},provider:{type:String,required:true},amount:{type:Number,required:true},currency:{type:String,required:true}},{timestamps:true});
export default mongoose.models.PaymentReceipt||mongoose.model("PaymentReceipt",schema);
