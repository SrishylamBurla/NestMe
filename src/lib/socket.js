import { Server } from "socket.io";
import connectDB from "./db.js";
import User from "../models/User.js";
import { sessionClaims,validSession } from "./sessionIdentity.js";
let io;
function cookieToken(header=""){
 const part=header.split(";").map(v=>v.trim()).find(v=>v.startsWith("token="));
 try{return part?decodeURIComponent(part.slice(6)):null;}catch{return null;}
}
export const initSocket=server=>{
 if(io)return io;
 const origins=["http://localhost:3000","https://nestme.in","https://www.nestme.in",process.env.NEXT_PUBLIC_APP_URL].filter(Boolean);
 io=new Server(server,{cors:{origin:origins,methods:["GET","POST"],credentials:true},allowRequest:(req,done)=>done(null,!req.headers.origin||origins.includes(req.headers.origin))});
 io.use(async(socket,next)=>{
  try{
   const claims=sessionClaims(socket.handshake.auth?.token||cookieToken(socket.handshake.headers.cookie));
   if(!claims)return next(new Error("Unauthorized"));
   await connectDB();
   const user=await User.findById(claims.id).select("_id role accountStatus sessionVersion");
   if(!validSession(user,claims))return next(new Error("Unauthorized"));
   socket.data.userId=String(user._id);socket.data.role=user.role;
   next();
  }catch{next(new Error("Unauthorized"));}
 });
 io.on("connection",socket=>{
  const room=socket.data.userId;
  socket.join(room);
  socket.on("join",userId=>{if(String(userId)===room)socket.join(room);});
  // Chat writes and typing events must use authenticated HTTP endpoints, never untrusted socket relays.
  const timer=setInterval(async()=>{
   try{
    const claims=sessionClaims(socket.handshake.auth?.token||cookieToken(socket.handshake.headers.cookie));
    const user=await User.findById(room).select("_id accountStatus sessionVersion");
    if(!validSession(user,claims))socket.disconnect(true);
   }catch{socket.disconnect(true);}
  },60000);
  timer.unref?.();
  socket.on("disconnect",()=>clearInterval(timer));
 });
 return io;
};
export const sendNotification=(userId,data)=>{(global.io||io)?.to(String(userId)).emit("notification",data)};
export const sendMessageToUser=(userId,message)=>{(global.io||io)?.to(String(userId)).emit("support-message",message)};
export const getIO=()=>{if(!(global.io||io))throw new Error("Socket not initialized");return global.io||io;};
