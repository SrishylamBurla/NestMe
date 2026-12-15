import mongoose from "mongoose";
import dns from "node:dns";
dns.setServers(["8.8.8.8","8.8.4.4"]);
let pending;
export default async function connectDB(){
 if(mongoose.connection.readyState===1)return mongoose.connection;
 const uri=process.env.MONGO_URI;
 if(!uri)throw new Error("MONGO_URI is missing in environment variables");
 if(!pending)pending=mongoose.connect(uri,{dbName:"irealestate",serverSelectionTimeoutMS:5000}).then(conn=>conn.connection).finally(()=>{pending=null});
 return pending;
}
