import fs from "fs";
import os from "os";
import path from "path";
import type { NextRequest } from "next/server";

/* eslint-disable @typescript-eslint/no-explicit-any */
type NcmResponse = {
  status?: number;
  body?: any;
  cookie?: string[];
};

type NcmModuleFn = (
  query: Record<string, any>,
  request: (...args: any[]) => Promise<any>
) => Promise<NcmResponse>;

type NcmWrappedFn = (data?: Record<string, any>) => Promise<NcmResponse>;
/* eslint-enable @typescript-eslint/no-explicit-any */

// Directly import only the utilities and 18 endpoints we actually use,
// avoiding `@neteasecloudmusicapienhanced/api/main.js` which dynamically
// `fs.readdirSync`s all 450+ modules (including unused ones like voice_upload -> xml2js)
// that break serverless file tracing on Netlify/AWS Lambda.
/* eslint-disable @typescript-eslint/no-require-imports */
const {
  cookieToJson,
  generateRandomChineseIP,
} = require("@neteasecloudmusicapienhanced/api/util/index");
const {
  getXeapiPublicKey,
} = require("@neteasecloudmusicapienhanced/api/util/xeapiKey");
const {
  loadNeapiKey,
} = require("@neteasecloudmusicapienhanced/api/util/neapiKey");
const registerNeapikey = require("@neteasecloudmusicapienhanced/api/module/register_neapikey");

let cachedRequestModule: ((...args: unknown[]) => Promise<unknown>) | null = null;
function getRequestModule(): (...args: unknown[]) => Promise<unknown> {
  if (!cachedRequestModule) {
    // util/request.js synchronously reads `<tmpdir>/anonymous_token` at module load time!
    // Guarantee the file exists BEFORE requiring util/request on serverless cold starts.
    const anonymousTokenPath = path.resolve(os.tmpdir(), "anonymous_token");
    if (!fs.existsSync(anonymousTokenPath)) {
      fs.writeFileSync(anonymousTokenPath, "", "utf-8");
    }
    cachedRequestModule = require("@neteasecloudmusicapienhanced/api/util/request");
  }
  return cachedRequestModule!;
}

const RAW_MODULES: Record<string, NcmModuleFn> = {
  cloudsearch: require("@neteasecloudmusicapienhanced/api/module/cloudsearch"),
  search: require("@neteasecloudmusicapienhanced/api/module/search"),
  lyric: require("@neteasecloudmusicapienhanced/api/module/lyric"),
  song_url_v1: require("@neteasecloudmusicapienhanced/api/module/song_url_v1"),
  song_url: require("@neteasecloudmusicapienhanced/api/module/song_url"),
  song_detail: require("@neteasecloudmusicapienhanced/api/module/song_detail"),
  check_music: require("@neteasecloudmusicapienhanced/api/module/check_music"),
  login_qr_key: require("@neteasecloudmusicapienhanced/api/module/login_qr_key"),
  login_qr_create: require("@neteasecloudmusicapienhanced/api/module/login_qr_create"),
  login_qr_check: require("@neteasecloudmusicapienhanced/api/module/login_qr_check"),
  login_status: require("@neteasecloudmusicapienhanced/api/module/login_status"),
  user_playlist: require("@neteasecloudmusicapienhanced/api/module/user_playlist"),
  playlist_track_all: require("@neteasecloudmusicapienhanced/api/module/playlist_track_all"),
  playlist_detail: require("@neteasecloudmusicapienhanced/api/module/playlist_detail"),
  personalized: require("@neteasecloudmusicapienhanced/api/module/personalized"),
  top_playlist: require("@neteasecloudmusicapienhanced/api/module/top_playlist"),
  logout: require("@neteasecloudmusicapienhanced/api/module/logout"),
  register_anonimous: require("@neteasecloudmusicapienhanced/api/module/register_anonimous"),
};
/* eslint-enable @typescript-eslint/no-require-imports */

function wrapModule(fileModule: NcmModuleFn): NcmWrappedFn {
  return (data: Record<string, unknown> = {}) => {
    const cookie =
      typeof data.cookie === "string" ? cookieToJson(data.cookie) : data.cookie;
    return fileModule(
      {
        ...data,
        cookie,
      },
      async (...args: unknown[]) => getRequestModule()(...args)
    );
  };
}

const api: Record<string, NcmWrappedFn> = Object.fromEntries(
  Object.entries(RAW_MODULES).map(([name, mod]) => [name, wrapModule(mod)])
);

const DEFAULT_CN_IP = process.env.NCM_REAL_IP || "116.25.146.177";

let initPromise: Promise<void> | null = null;
let cachedAnonCookie = "";

export async function ensureNcmInitialized(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      const tmpPath = os.tmpdir();
      const g = globalThis as unknown as {
        cnIp?: string;
        deviceId?: string;
      };

      const anonymousTokenPath = path.resolve(tmpPath, "anonymous_token");
      try {
        if (!fs.existsSync(anonymousTokenPath)) {
          fs.writeFileSync(anonymousTokenPath, "", "utf-8");
        }
      } catch (err) {
        console.warn("[NCM] anonymous_token touch warning:", err);
      }

      if (!g.cnIp) {
        try {
          g.cnIp = generateRandomChineseIP();
        } catch {
          g.cnIp = DEFAULT_CN_IP;
        }
      }

      // 1. Ensure xeapi_public_key exists in tmpdir before calling register_anonimous
      const xeapiKeyPath = path.resolve(tmpPath, "xeapi_public_key");
      try {
        let currentPublicKey: Record<string, unknown> = {};
        try {
          currentPublicKey = JSON.parse(fs.readFileSync(xeapiKeyPath, "utf-8"));
        } catch {
          // fresh cold start
        }
        const publicKey = await getXeapiPublicKey(currentPublicKey, g.deviceId);
        if (publicKey) {
          fs.writeFileSync(xeapiKeyPath, JSON.stringify(publicKey), "utf-8");
        }
      } catch (err) {
        console.warn("[NCM] xeapi_public_key warning:", err);
      }

      // 2. Initialize neapi key
      try {
        const current = loadNeapiKey();
        await registerNeapikey(
          {
            version: current ? current.version : 0,
            behavior: current ? "update" : "open",
          },
          null
        );
      } catch (err) {
        console.warn("[NCM] register_neapikey warning:", err);
      }

      // 3. Register anonymous session so searches/playable URLs work without login
      try {
        const res = await api.register_anonimous({ realIP: getRealIP() });
        const rawCookie =
          typeof res?.body?.cookie === "string"
            ? res.body.cookie
            : Array.isArray(res?.cookie)
            ? res.cookie.join("; ")
            : "";

        if (rawCookie) {
          cachedAnonCookie = rawCookie;
          const cookieObj = cookieToJson(rawCookie);
          if (cookieObj?.MUSIC_A) {
            fs.writeFileSync(anonymousTokenPath, cookieObj.MUSIC_A, "utf-8");
          }
        }
      } catch (err) {
        console.warn("[NCM] anonymous registration fallback warning:", err);
      }
    })();
  }
  await initPromise;
}

export function extractUserCookie(
  req: NextRequest,
  fallbackCookie?: string
): string {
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

export function normalizeCookieString(
  raw: string | string[] | undefined
): string {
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

export function resolveNcmFunction(pathSegments: string[]) {
  const fnName = pathSegments.join("_").replace(/-/g, "_");
  const fn = api[fnName];
  if (typeof fn !== "function") {
    return null;
  }
  return { fnName, fn };
}

export { api };
