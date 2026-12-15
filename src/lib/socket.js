import {Server} from "socket.io";
import jwt from "jsonwebtoken";
import connectDB from "./db.js";
import User from "../models/User.js";
import {accountActive} from "./productionRules.js";
let io;
export const initSocket=server=>{
 if(io)return io;
 const origins=["http://localhost:3000","https://nestme.in","https://www.nestme.in",process.env.CLIENT_URL].filter(Boolean);
 io=new Server(server,{cors:{origin:origins,methods:["GET","POST"],credentials:true},allowRequest:(req,cb)=>cb(null,!req.headers.origin||origins.includes(req.headers.origin))});
 io.use(async(socket,next)=>{
  try{
   const cookie=socket.request.headers.cookie?.split(";").map(s=>s.trim()).find(s=>s.startsWith("token="))?.slice(6);
   const token=socket.handshake.auth?.token||socket.request.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1]||(cookie?decodeURIComponent(cookie):null);
   if(typeof token!=="string")return next(new Error("Unauthorized"));
   const claims=jwt.verify(token,process.env.JWT_SECRET);
   await connectDB();const user=await User.findById(claims.id).select("_id accountStatus").lean();
   if(!accountActive(user))return next(new Error("Unauthorized"));
   socket.data.userId=String(user._id);socket.data.expiresAt=claims.exp*1000;next();
  }catch{return next(new Error("Unauthorized"));}
 });
 io.on("connection",socket=>{
  socket.join(socket.data.userId);
  const expiry=setTimeout(()=>socket.disconnect(true),Math.min(2147483647,Math.max(0,socket.data.expiresAt-Date.now())));
  socket.on("disconnect",()=>clearTimeout(expiry));
  socket.on("join",id=>{if(String(id)===socket.data.userId)socket.join(socket.data.userId);});
  // Support messages must be written through authenticated REST routes, never relayed from arbitrary clients.
 });
 return io;
};
export const sendNotification=(userId,data)=>(global.io||io)?.to(String(userId)).emit("notification",data);
export const sendMessageToUser=(userId,message)=>io?.to(String(userId)).emit("support-message",message);
export const getIO=()=>{if(!io)throw new Error("Socket not initialized");return io;};
