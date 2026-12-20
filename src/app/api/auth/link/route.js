import bcrypt from "bcryptjs";
import User from "@/models/User";
import { firebaseAuth } from "@/lib/firebaseAdmin";
import { authResponse } from "@/lib/authResponses";
import { clearRecovery } from "@/lib/enrollment";
import { protectedRoute, rateLimit, readJson, ApiError } from "@/lib/apiProtection";
import { confirmExisting, linkPlan, unchangedAccount } from "@/lib/linkIdentity";

async function verify(token) {
  if (typeof token !== "string" || !token || token.length > 12000) throw new ApiError("Verification required.", 401);
  try {
    return await firebaseAuth().verifyIdToken(token, true);
  } catch {
    throw new ApiError("Identity verification failed. Start again.", 401);
  }
}

export const POST = protectedRoute(async (req, ctx, user) => {
  const denied = await rateLimit("link-identity", user._id, 8, 900);
  if (denied) return denied;
  const { provider, currentPassword, currentIdToken, idToken } = await readJson(req, 26000);
  if (provider !== "phone" && provider !== "google") throw new ApiError("Unsupported sign-in method.");
  if (user.password) {
    if (typeof currentPassword !== "string" || !currentPassword || Buffer.byteLength(currentPassword) > 72 ||
        !await bcrypt.compare(currentPassword, user.password)) throw new ApiError("Check your current NestMe password.", 401);
  } else {
    confirmExisting(user, provider === "google" ? "phone" : "google", await verify(currentIdToken));
  }
  const { fields, conflict } = linkPlan(user, provider, await verify(idToken));
  const taken = new ApiError("That sign-in method is in use. Accounts cannot be merged.", 409);
  if (await User.exists({ _id: { $ne: user._id }, ...conflict })) throw taken;
  let updated;
  try {
    updated = await User.findOneAndUpdate(unchangedAccount(user), {
      $set: fields, $inc: { sessionVersion: 1 }, $unset: clearRecovery,
    }, { returnDocument: "after", runValidators: true });
  } catch (error) {
    if (error.code === 11000) throw taken;
    throw error;
  }
  if (!updated) throw new ApiError("Account changed. Sign in again.", 409);
  return authResponse(updated,200,req,"rotation",user.$locals.factor);
});
