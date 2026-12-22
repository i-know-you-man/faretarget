import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  createAdminSessionCookieForRequest,
  isHttpsRequest,
  isLocalhostHost,
  verifyAdminRequest,
  verifyPassphraseAndCreateCookie,
} from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  const envConfigured = Boolean((process.env.ADMIN_API_SECRET || "").trim());
  const localHost = isLocalhostHost(req.headers.get("host"));
  const resp = NextResponse.json({
    authenticated: auth.ok,
    secretConfigured: envConfigured,
    isLocalHost: localHost,
    usingLocalFallback: auth.usingLocalFallback,
  });
  // Sliding session renewal: refresh the 7-day cookie when the user is still valid
  if (auth.ok) {
    const renewed = await createAdminSessionCookieForRequest(req);
    if (renewed) {
      resp.cookies.set(ADMIN_COOKIE_NAME, renewed, {
        httpOnly: true,
        sameSite: "lax",
        secure: isHttpsRequest(req),
        path: "/",
        maxAge: 7 * 24 * 60 * 60,
      });
    }
  }
  return resp;
}

export async function POST(req: NextRequest) {
  let body: { passphrase?: string };
  try {
    body = (await req.json()) as { passphrase?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const result = await verifyPassphraseAndCreateCookie(body.passphrase || "", req);
  if (!result.ok || !result.cookieValue) {
    return NextResponse.json({ error: result.error || "Unauthorized" }, { status: 401 });
  }

  const isHttps = isHttpsRequest(req);
  const resp = NextResponse.json({
    authenticated: true,
    usingLocalFallback: result.usingLocalFallback,
  });
  resp.cookies.set(ADMIN_COOKIE_NAME, result.cookieValue, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
  return resp;
}

export async function DELETE() {
  const resp = NextResponse.json({ authenticated: false });
  resp.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return resp;
}
