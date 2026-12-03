import type { NextRequest } from "next/server";
import { clearSessionCookie, deleteSession, SESSION_COOKIE } from "@/lib/auth";
import { json, withApi } from "@/lib/http";

export const POST = withApi(async (req: NextRequest) => {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (token) await deleteSession(token);
  const res = json({ ok: true });
  clearSessionCookie(res);
  return res;
});
