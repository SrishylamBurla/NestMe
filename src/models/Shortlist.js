import mongoose from "mongoose";
const schema=new mongoose.Schema({
 user:{type:mongoose.Schema.Types.ObjectId,required:true,index:true},
 name:{type:String,required:true,maxlength:80},
 slot:{type:Number,required:true,min:0,max:9},
 properties:[{type:mongoose.Schema.Types.ObjectId,ref:"Property"}],
 shareHash:{type:String,select:false}
},{timestamps:true});
schema.index({user:1,slot:1},{unique:true});
schema.index({shareHash:1},{unique:true,partialFilterExpression:{shareHash:{$type:"string"}}});
export default mongoose.models.Shortlist||mongoose.model("Shortlist",schema);
