import mongoose from "mongoose";
const schema = new mongoose.Schema({
  user:{type:mongoose.Schema.Types.ObjectId,ref:"User",required:true,index:true},
  slot:{type:Number,required:true,min:0,max:9},
  name:{type:String,required:true,maxlength:80},
  criteria:{type:mongoose.Schema.Types.Mixed,required:true},
  alertsEnabled:{type:Boolean,default:false},
  revision:{type:Number,default:0},
  snapshot:{type:[mongoose.Schema.Types.Mixed],default:[],select:false},
  initialized:{type:Boolean,default:false,select:false},
  lastCheckedAt:Date,
  trackingStatus:{type:String,enum:["ready","too-broad"],default:"ready"},
}, {timestamps:true});
schema.index({user:1,createdAt:-1});
schema.index({user:1,slot:1},{unique:true});
export default mongoose.models.SavedSearch || mongoose.model("SavedSearch",schema);
