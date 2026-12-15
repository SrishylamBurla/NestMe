import mongoose from "mongoose";
const id=mongoose.Schema.Types.ObjectId;
const schema=new mongoose.Schema({
 property:{type:id,ref:"Property",required:true},buyer:{type:id,ref:"User",required:true},host:{type:id,ref:"User",required:true},
 startsAt:{type:Date,required:true},phone:{type:String,required:true,maxlength:18},note:{type:String,maxlength:500,default:""},
 status:{type:String,enum:["requested","confirmed","declined","cancelled","completed"],default:"requested"},
 reminderRevision:{type:Number},revision:{type:Number,default:0},active:{type:Boolean,default:true}
},{timestamps:true});
schema.index({buyer:1,property:1,startsAt:1},{unique:true,partialFilterExpression:{active:true}});
schema.index({host:1,startsAt:1},{unique:true,partialFilterExpression:{status:"confirmed"}});
schema.index({buyer:1,startsAt:1},{unique:true,partialFilterExpression:{status:"confirmed"}});
schema.index({status:1,startsAt:1});
schema.index({buyer:1,startsAt:-1});schema.index({host:1,startsAt:-1});
schema.index({host:1,createdAt:-1});
schema.index({createdAt:-1});
export default mongoose.models.SiteVisit||mongoose.model("SiteVisit",schema);
