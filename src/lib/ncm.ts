import type { NextRequest } from "next/server";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const api = require("@neteasecloudmusicapienhanced/api");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const generateConfig = require("@neteasecloudmusicapienhanced/api/generateConfig");

const DEFAULT_CN_IP = process.env.NCM_REAL_IP || "116.25.146.177";

let initPromise: Promise<void> | null = null;
let cachedAnonCookie = "";

export async function ensureNcmInitialized(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      try {
        await generateConfig();
      } catch (err) {
        console.warn("[NCM] generateConfig partial warning:", err);
      }
      // Run register_anonimous after xeapi_public_key has been written to tmpdir
      try {
        const res = await api.register_anonimous({ realIP: DEFAULT_CN_IP });
        if (res?.body?.cookie) {
          cachedAnonCookie = res.body.cookie;
        } else if (Array.isArray(res?.cookie) && res.cookie.length > 0) {
          cachedAnonCookie = res.cookie.join("; ");
        }
      } catch (err) {
        console.warn("[NCM] anonymous registration fallback warning:", err);
      }
    })();
  }
  await initPromise;
}

export function extractUserCookie(req: NextRequest, fallbackCookie?: string): string {
  const headerCookie = req.headers.get("x-ncm-cookie");
  if (headerCookie && headerCookie.trim()) {
    try {
      return decodeURIComponent(headerCookie.trim());
    } catch {
      return headerCookie.trim();
    }
  }

  const browserCookie = req.cookies.get("ncm_cookie")?.value;
  if (browserCookie && browserCookie.trim()) {
    try {
      return decodeURIComponent(browserCookie.trim());
    } catch {
      return browserCookie.trim();
    }
  }

  if (fallbackCookie && fallbackCookie.trim()) {
    return fallbackCookie.trim();
  }

  return "";
}

export function getRealIP(): string {
  const g = globalThis as unknown as { cnIp?: string };
  return process.env.NCM_REAL_IP || g.cnIp || DEFAULT_CN_IP;
}

export function getAnonCookie(): string {
  return cachedAnonCookie;
}

export function normalizeCookieString(raw: string | string[] | undefined): string {
  if (!raw) return "";
  if (Array.isArray(raw)) {
    return raw
      .map((item) => item.split(";")[0]?.trim())
      .filter(Boolean)
      .join("; ");
  }
  // Keep key=value pairs while stripping cookie attributes like Path/Domain/Expires/SameSite/HttpOnly
  const skipAttrs = new Set([
    "path",
    "domain",
    "expires",
    "max-age",
    "samesite",
    "secure",
    "httponly",
    "priority",
  ]);
  const pairs: string[] = [];
  for (const part of raw.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    if (skipAttrs.has(key.toLowerCase())) continue;
    pairs.push(trimmed);
  }
  return pairs.join("; ");
}

const ALLOWED_ENDPOINTS = new Set([
  "cloudsearch",
  "search",
  "lyric",
  "song_url_v1",
  "song_url",
  "song_detail",
  "check_music",
  "login_qr_key",
  "login_qr_create",
  "login_qr_check",
  "login_status",
  "user_playlist",
  "playlist_track_all",
  "playlist_detail",
  "personalized",
  "top_playlist",
  "logout",
  "register_anonimous",
]);

export function resolveNcmFunction(pathSegments: string[]) {
  const fnName = pathSegments.join("_").replace(/-/g, "_");
  if (!ALLOWED_ENDPOINTS.has(fnName)) {
    return null;
  }
  const fn = api[fnName];
  if (typeof fn !== "function") {
    return null;
  }
  return { fnName, fn };
}

export { api };
