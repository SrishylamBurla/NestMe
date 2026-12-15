import {getApps, initializeApp,cert} from "firebase-admin/app";
import {getMessaging} from "firebase-admin/messaging";
import {getAuth} from "firebase-admin/auth";
import fs from "node:fs";
import path from "node:path";
export function firebaseApp(){
 const existing=getApps().find(a=>a.name==="nestme-server"); if(existing)return existing;
 let credential;
 if(process.env.FIREBASE_PROJECT_ID&&process.env.FIREBASE_CLIENT_EMAIL&&process.env.FIREBASE_PRIVATE_KEY){
  credential=cert({projectId:process.env.FIREBASE_PROJECT_ID,clientEmail:process.env.FIREBASE_CLIENT_EMAIL,privateKey:process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g,"\n")});
 }else if(process.env.NODE_ENV!=="production"&&fs.existsSync(path.join(process.cwd(),"serviceAccountKey.json"))){
  credential=cert(JSON.parse(fs.readFileSync(path.join(process.cwd(),"serviceAccountKey.json"),"utf8")));
 }else throw new Error("Firebase Admin credentials are not configured");
 return initializeApp({credential},"nestme-server");
}
export const firebaseAuth=()=>getAuth(firebaseApp());
export const firebaseMessaging=()=>getMessaging(firebaseApp());
// Keep existing callers compatible; initialization occurs only on actual use.
export const messaging={send:(...a)=>firebaseMessaging().send(...a),sendEachForMulticast:(...a)=>firebaseMessaging().sendEachForMulticast(...a)};
