import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import User from "@/models/User";
import Challenge from "@/models/RegistrationChallenge";
import { authResponse } from "@/lib/authResponses";
import { sendEmail } from "@/lib/sendEmail";
import { readJson,json,rateLimit,clientKey,apiFailure,ApiError } from "@/lib/apiProtection";
import { normalizeEmail,validPassword } from "@/lib/securityRules";
import { issueChallenge, challengeFilter } from "@/lib/enrollment";

export async function POST(req) {
  try {
    const { email: input, action, name, password, challengeId, otp } = await readJson(req);
    const email = normalizeEmail(input);
    if (!email || /[,;<>]/.test(email)) return json({message:"Enter a valid email address."},400);
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
      return json({message:"Registration is temporarily unavailable."},503);
    }
    if (action === "send") {
      const denied = await rateLimit("signup-ip",clientKey(req),30) ||
        await rateLimit("signup-email",email,4) || await rateLimit("signup-minute",email,1,60);
      if (denied) return denied;
      const issued = issueChallenge(email);
      const exists = await User.exists({email});
      if (!exists) {
        await Challenge.updateOne({_id:issued.key},{$set:issued.record},{upsert:true});
      }
      try {
        await sendEmail({to:email,subject:"Your NestMe registration request",html:exists
          ? "<p>This email already has a NestMe account. Sign in or use Forgot password on NestMe to recover access. Ignore this message if you did not request it.</p>"
          : `<p>Enter this code on NestMe to finish creating your account.</p><h2>${issued.code}</h2><p>It expires in 10 minutes. Never share it. If you did not request it, ignore this email.</p>`});
      } catch {
        if (!exists) await Challenge.deleteOne({_id:issued.key,proof:issued.record.proof});
        return json({message:"Unable to send email. Please try again later."},503);
      }
      return json({verificationRequired:true,challengeId:issued.challengeId,expiresIn:600},202);
    }
    if (action !== "verify") return json({code:"EMAIL_VERIFICATION_REQUIRED",message:"Update NestMe or use the website to verify your email before registration."},428);
    if (typeof name !== "string" || !name.trim() || name.trim().length > 100 || !validPassword(password))
      return json({message:"Enter your name and a password of at least 8 characters and at most 72 UTF-8 bytes."},400);
    const denied = await rateLimit("signup-verify-ip",clientKey(req),80,900) || await rateLimit("signup-verify",email,5,600);
    if (denied) return denied;
    const invalid = () => new ApiError("The code is incorrect or expired. Use the latest email.",400);
    const filter = challengeFilter(email,challengeId,otp);
    if (!filter || !await Challenge.exists(filter)) throw invalid();
    const hash = await bcrypt.hash(password,12);
    const user = await mongoose.connection.transaction(async session => {
      const consumed = await Challenge.findOneAndDelete(challengeFilter(email,challengeId,otp),{session});
      if (!consumed) throw invalid();
      if (await User.exists({email}).session(session)) throw new ApiError("Please sign in to your existing account.",409);
      const [created] = await User.create([{name:name.trim(),email,password:hash,role:"user",isVerified:true,loginProvider:"email"}],{session});
      return created;
    });
    return await authResponse(user,201,req,"registration");
  } catch (error) { return apiFailure(error); }
}
