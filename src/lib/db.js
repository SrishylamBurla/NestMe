import mongoose from "mongoose";
let pending;
export default async function connectDB(){
 if(mongoose.connection.readyState===1)return mongoose.connection;
 const uri=process.env.MONGO_URI;
 if(!uri)throw new Error("MONGO_URI is missing");
 if(!pending)pending=mongoose.connect(uri,{dbName:process.env.MONGO_DB_NAME||"irealestate",serverSelectionTimeoutMS:5000,maxPoolSize:10,minPoolSize:0,waitQueueTimeoutMS:5000}).then(conn=>conn.connection).finally(()=>{pending=null;});
 return pending;
}
