import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { and, eq, gt } from "drizzle-orm";
import { getDb } from "@/db";
import { sessions, users } from "@/db/schema";

export const SESSION_COOKIE = "mm_session";
/** Sessions kept on this device ("Remember me", or accounts created and guests). */
const PERSISTENT_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
/** Sign-in without "Remember me": expires server-side after 12 hours and the cookie ends with the browser session. */
const BROWSER_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const BCRYPT_ROUNDS = 12;

// Used to keep login timing constant when the email does not exist.
const DUMMY_HASH = "$2a$12$CwTycUXWue0Thq9StjUM0uJ8.CtQUoeq9WNWIUQfw2hZpbPbkBQ2y";

export type CurrentUser = {
  id: string;
  email: string | null;
  name: string;
  currency: string;
  isGuest: boolean;
};

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string | null | undefined): Promise<boolean> {
  return bcrypt.compare(password, hash ?? DUMMY_HASH);
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Sets the session cookie on a response: httpOnly, SameSite=Lax, Secure in production.
 * Without `expires` the cookie is a browser-session cookie and is discarded when the browser closes.
 */
export function attachSessionCookie(res: NextResponse, token: string, expires?: Date): void {
  res.cookies.set({
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    ...(expires ? { expires } : {}),
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set({
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

/**
 * Creates a session row and returns the raw token (to be put in the cookie).
 * `persistent` keeps the session on the device for 30 days; otherwise it lasts 12 hours
 * and the cookie ends with the browser session. `expires` is undefined for the latter.
 */
export async function createSession(
  userId: string,
  persistent = true,
): Promise<{ token: string; expires: Date | undefined }> {
  const token = randomBytes(32).toString("base64url");
  const ttl = persistent ? PERSISTENT_TTL_MS : BROWSER_SESSION_TTL_MS;
  const expiresAt = new Date(Date.now() + ttl);
  await getDb().insert(sessions).values({
    tokenHash: hashToken(token),
    userId,
    expiresAt,
  });
  return { token, expires: persistent ? expiresAt : undefined };
}

export async function deleteSession(token: string): Promise<void> {
  await getDb().delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
}

/** Resolves the signed-in user from the session cookie, or null. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 200) return null;

  const rows = await getDb()
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      currency: users.currency,
      isGuest: users.isGuest,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);

  return rows[0] ?? null;
}
