import { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_HOST_SUFFIXES = [".music.126.net", ".126.net", ".127.net"];

function isAllowedAudioHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return ALLOWED_HOST_SUFFIXES.some(
    (suffix) => lower === suffix.slice(1) || lower.endsWith(suffix)
  );
}

export async function GET(req: NextRequest) {
  const rawUrl = req.nextUrl.searchParams.get("url");
  if (!rawUrl) {
    return new Response(JSON.stringify({ error: "Missing url parameter" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return new Response(JSON.stringify({ error: "Invalid audio URL" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (
    (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
    !isAllowedAudioHost(parsed.hostname)
  ) {
    return new Response(JSON.stringify({ error: "Host not allowed" }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }

  const upstreamHeaders: Record<string, string> = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    Accept: "*/*",
  };

  const range = req.headers.get("range");
  if (range) {
    upstreamHeaders["Range"] = range;
  }

  // Try original protocol first; Netease CDN nodes sometimes have mismatched HTTPS certs,
  // so fetching server-side over HTTP and serving via our own HTTPS endpoint avoids Mixed Content.
  const tryUrls =
    parsed.protocol === "https:"
      ? [parsed.toString(), parsed.toString().replace(/^https:/, "http:")]
      : [parsed.toString(), parsed.toString().replace(/^http:/, "https:")];

  let upstreamRes: Response | null = null;
  let lastError: unknown = null;

  for (const target of tryUrls) {
    try {
      const res = await fetch(target, {
        headers: upstreamHeaders,
        redirect: "follow",
      });
      if (res.ok || res.status === 206) {
        upstreamRes = res;
        break;
      }
      lastError = new Error(`Upstream HTTP ${res.status}`);
    } catch (err) {
      lastError = err;
    }
  }

  if (!upstreamRes || !upstreamRes.body) {
    console.error("Audio proxy failed:", lastError);
    return new Response(JSON.stringify({ error: "Failed to stream audio" }), {
      status: 502,
      headers: { "Content-Type": "application/json" },
    });
  }

  const responseHeaders = new Headers();
  const passthroughHeaders = [
    "content-type",
    "content-length",
    "content-range",
    "accept-ranges",
  ];
  for (const key of passthroughHeaders) {
    const val = upstreamRes.headers.get(key);
    if (val) responseHeaders.set(key, val);
  }
  if (!responseHeaders.has("content-type")) {
    responseHeaders.set("content-type", "audio/mpeg");
  }
  if (!responseHeaders.has("accept-ranges")) {
    responseHeaders.set("accept-ranges", "bytes");
  }
  responseHeaders.set("cache-control", "private, max-age=1800");

  return new Response(upstreamRes.body, {
    status: upstreamRes.status,
    headers: responseHeaders,
  });
}
