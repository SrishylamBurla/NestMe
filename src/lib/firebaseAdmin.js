import { getApps, initializeApp, cert } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import { getAuth } from "firebase-admin/auth";
import fs from "node:fs";
import path from "node:path";
export function firebaseAdminApp() {
  if(getApps().length)return getApps()[0];
  const projectId=process.env.FIREBASE_PROJECT_ID,clientEmail=process.env.FIREBASE_CLIENT_EMAIL,privateKey=process.env.FIREBASE_PRIVATE_KEY;
  if(projectId&&clientEmail&&privateKey)return initializeApp({credential:cert({projectId,clientEmail,privateKey:privateKey.replace(/\\n/g,"\n")})});
  if(process.env.NODE_ENV!=="production" && fs.existsSync(path.join(process.cwd(),"serviceAccountKey.json"))) return initializeApp({credential:cert(JSON.parse(fs.readFileSync(path.join(process.cwd(),"serviceAccountKey.json"),"utf8")))});
  throw new Error("Firebase Admin credentials are not configured");
}
export function firebaseAuth(){return getAuth(firebaseAdminApp());}
// Preserve existing messaging.send(...) usage while deferring credential loading until runtime.
export const messaging={send(...args){return getMessaging(firebaseAdminApp()).send(...args);},sendEachForMulticast(...args){return getMessaging(firebaseAdminApp()).sendEachForMulticast(...args);}};
