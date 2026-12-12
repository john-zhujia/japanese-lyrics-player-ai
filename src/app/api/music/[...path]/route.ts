import { NextRequest, NextResponse } from "next/server";
import {
  ensureNcmInitialized,
  extractUserCookie,
  getAnonCookie,
  getRealIP,
  normalizeCookieString,
  resolveNcmFunction,
} from "@/lib/ncm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handleRequest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  const resolved = resolveNcmFunction(path);
  if (!resolved) {
    return NextResponse.json(
      { code: 404, message: `Unsupported Netease endpoint: /${path.join("/")}` },
      { status: 404 }
    );
  }

  await ensureNcmInitialized();

  const queryParams: Record<string, string> = {};
  req.nextUrl.searchParams.forEach((value, key) => {
    queryParams[key] = value;
  });

  if (req.method === "POST") {
    try {
      const body = await req.json();
      if (body && typeof body === "object") {
        for (const [k, v] of Object.entries(body)) {
          if (v !== undefined && v !== null) {
            queryParams[k] = String(v);
          }
        }
      }
    } catch {
      // ignore empty or non-JSON POST body
    }
  }

  const userCookie = extractUserCookie(req, queryParams.cookie);
  const effectiveCookie =
    resolved.fnName.startsWith("login_qr_")
      ? userCookie || ""
      : userCookie || getAnonCookie();

  const payload: Record<string, unknown> = {
    ...queryParams,
    realIP: queryParams.realIP || getRealIP(),
  };

  if (effectiveCookie) {
    payload.cookie = effectiveCookie;
  }

  try {
    const result = await resolved.fn(payload);
    const responseBody =
      result?.body && typeof result.body === "object"
        ? { ...result.body }
        : { data: result?.body };

    // On QR login success (803), normalize and expose the clean cookie string
    let cleanAuthCookie = "";
    if (resolved.fnName === "login_qr_check" && responseBody?.code === 803) {
      cleanAuthCookie =
        normalizeCookieString(responseBody.cookie) ||
        normalizeCookieString(result?.cookie);
      if (cleanAuthCookie) {
        responseBody.cookie = cleanAuthCookie;
      }
    }

    const res = NextResponse.json(responseBody, {
      status: result?.status || 200,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    });

    if (cleanAuthCookie) {
      res.cookies.set("ncm_cookie", encodeURIComponent(cleanAuthCookie), {
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
        sameSite: "lax",
        httpOnly: false,
      });
    }

    if (resolved.fnName === "logout") {
      res.cookies.set("ncm_cookie", "", {
        path: "/",
        maxAge: 0,
        sameSite: "lax",
      });
    }

    return res;
  } catch (err: unknown) {
    console.error(`[NCM] Error in ${resolved.fnName}:`, err);
    const errObj = err as { status?: number; body?: unknown; message?: string };
    if (errObj?.body && typeof errObj.body === "object") {
      return NextResponse.json(errObj.body, {
        status: errObj.status || 500,
      });
    }
    return NextResponse.json(
      {
        code: 500,
        message: errObj?.message || "Netease API request failed",
      },
      { status: 500 }
    );
  }
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return handleRequest(req, context);
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return handleRequest(req, context);
}
