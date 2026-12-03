import { NextRequest, NextResponse } from "next/server";
import type { ZodType, z } from "zod";

export function json<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export function apiError(status: number, message: string, issues?: { path: string; message: string }[]) {
  return NextResponse.json({ error: message, ...(issues ? { issues } : {}) }, { status });
}

export const unauthorized = () => apiError(401, "Please sign in to continue");
export const notFound = (what = "Item") => apiError(404, `${what} not found`);

/** Parses and validates a JSON body against a zod schema. */
export async function parseBody<S extends ZodType>(
  req: NextRequest,
  schema: S,
): Promise<{ ok: true; data: z.output<S> } | { ok: false; response: NextResponse }> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return { ok: false, response: apiError(400, "Request body must be valid JSON") };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
    return { ok: false, response: apiError(400, issues[0]?.message ?? "Invalid input", issues) };
  }
  return { ok: true, data: parsed.data as z.output<S> };
}

/** Parses and validates URL search params against a zod object schema. */
export function parseSearch<S extends ZodType>(
  req: NextRequest,
  schema: S,
): { ok: true; data: z.output<S> } | { ok: false; response: NextResponse } {
  const obj = Object.fromEntries(req.nextUrl.searchParams.entries());
  const parsed = schema.safeParse(obj);
  if (!parsed.success) {
    return { ok: false, response: apiError(400, parsed.error.issues[0]?.message ?? "Invalid query") };
  }
  return { ok: true, data: parsed.data as z.output<S> };
}

/**
 * Basic CSRF defence for cookie-authenticated mutations: when the browser sends an
 * Origin header it must match the host the request was made to.
 */
export function isSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser clients / same-origin GETs
  try {
    return new URL(origin).host === req.nextUrl.host;
  } catch {
    return false;
  }
}

type RouteFn<C> = (req: NextRequest, ctx: C) => Promise<Response>;

/**
 * Wraps a route handler: enforces same-origin for mutating methods and turns
 * unexpected exceptions into a generic 500 (details are logged server-side only).
 */
export function withApi<C>(fn: RouteFn<C>): RouteFn<C> {
  return async (req, ctx) => {
    const mutating = !["GET", "HEAD", "OPTIONS"].includes(req.method);
    if (mutating && !isSameOrigin(req)) {
      return apiError(403, "Cross-site request blocked");
    }
    try {
      return await fn(req, ctx);
    } catch (err) {
      console.error(`[api] ${req.method} ${req.nextUrl.pathname} failed:`, err);
      return apiError(500, "Something went wrong. Please try again.");
    }
  };
}
