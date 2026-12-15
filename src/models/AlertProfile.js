import mongoose from "mongoose";
const schema = new mongoose.Schema({
  user:{type:mongoose.Schema.Types.ObjectId,ref:"User",required:true,unique:true},
  favoriteAlerts:{type:Boolean,default:false},
  favoriteInitialized:{type:Boolean,default:false},
  favoriteSnapshot:{type:[mongoose.Schema.Types.Mixed],default:[]},
  favoriteStatus:{type:String,enum:["ready","too-broad"],default:"ready"},
  revision:{type:Number,default:0},
  nextCheckAt:{type:Date,default:Date.now,index:true},
  lastCheckedAt:Date,
  lockUntil:Date,
  lockToken:String,
},{timestamps:true});
export default mongoose.models.AlertProfile || mongoose.model("AlertProfile",schema);
