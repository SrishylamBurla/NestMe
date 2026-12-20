import { supportReplyRoute } from "@/lib/supportReply";
export const POST = supportReplyRoute({ admin: true, status: 200, populate: false });
