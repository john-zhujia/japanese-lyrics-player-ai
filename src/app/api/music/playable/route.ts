import { NextRequest, NextResponse } from "next/server";
import {
  api,
  ensureNcmInitialized,
  extractUserCookie,
  getAnonCookie,
  getRealIP,
} from "@/lib/ncm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface TrackUrlCandidate {
  url: string;
  br: number;
  level: string;
  isTrial: boolean;
  trialStart: number;
  trialEnd: number;
  fee: number;
}

function buildResult(candidate: TrackUrlCandidate) {
  const httpsUrl = candidate.url.replace(/^http:\/\//i, "https://");
  const proxyUrl = `/api/audio?url=${encodeURIComponent(candidate.url)}`;
  return {
    playable: true,
    url: httpsUrl,
    rawUrl: candidate.url,
    proxyUrl,
    br: candidate.br,
    level: candidate.level,
    isTrial: candidate.isTrial,
    trialStart: candidate.trialStart,
    trialEnd: candidate.trialEnd,
    fee: candidate.fee,
    reason: candidate.isTrial
      ? `该歌曲为网易云 VIP 曲目，当前返回 ${Math.max(
          1,
          Math.round(candidate.trialEnd - candidate.trialStart)
        )} 秒试听片段（登录黑胶 VIP 账号可解锁完整版）`
      : "",
  };
}

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  const preferred = req.nextUrl.searchParams.get("level") || "auto";

  if (!id) {
    return NextResponse.json(
      { playable: false, url: "", proxyUrl: "", reason: "缺少歌曲 ID" },
      { status: 400 }
    );
  }

  await ensureNcmInitialized();

  const userCookie = extractUserCookie(req);
  const effectiveCookie = userCookie || getAnonCookie();
  const realIP = getRealIP();

  const levelsToTry =
    preferred === "standard"
      ? ["standard"]
      : preferred === "higher"
      ? ["higher", "standard"]
      : ["exhigh", "higher", "standard"];

  let bestTrial: TrackUrlCandidate | null = null;
  let detectedFee = -1;

  // 1. Try modern song_url_v1 across quality levels, preferring full non-trial audio over 30s trials
  for (const level of levelsToTry) {
    try {
      const res = await api.song_url_v1({
        id,
        level,
        cookie: effectiveCookie,
        realIP,
      });
      const item = res?.body?.data?.[0];
      if (!item) continue;

      if (typeof item.fee === "number") detectedFee = item.fee;

      if (item.url && typeof item.url === "string") {
        const isTrial = Boolean(item.freeTrialInfo);
        const candidate: TrackUrlCandidate = {
          url: item.url,
          br: Number(item.br || 0),
          level: item.level || level,
          isTrial,
          trialStart: Number(item.freeTrialInfo?.start || 0),
          trialEnd: Number(item.freeTrialInfo?.end || 30),
          fee: Number(item.fee ?? detectedFee),
        };

        if (!isTrial) {
          return NextResponse.json(buildResult(candidate), {
            headers: { "Cache-Control": "no-store" },
          });
        }

        if (!bestTrial || candidate.br > bestTrial.br) {
          bestTrial = candidate;
        }
      }
    } catch (err) {
      console.warn(`[NCM playable] song_url_v1(${level}) error:`, err);
    }
  }

  // 2. Legacy song_url fallback (sometimes resolves full standard track when v1 fails)
  try {
    const legacy = await api.song_url({
      id,
      br: 128000,
      cookie: effectiveCookie,
      realIP,
    });
    const item = legacy?.body?.data?.[0];
    if (item?.url && typeof item.url === "string") {
      const isTrial = Boolean(item.freeTrialInfo);
      const candidate: TrackUrlCandidate = {
        url: item.url,
        br: Number(item.br || 128000),
        level: "standard",
        isTrial,
        trialStart: Number(item.freeTrialInfo?.start || 0),
        trialEnd: Number(item.freeTrialInfo?.end || 30),
        fee: Number(item.fee ?? detectedFee),
      };
      if (!isTrial) {
        return NextResponse.json(buildResult(candidate), {
          headers: { "Cache-Control": "no-store" },
        });
      }
      if (!bestTrial) {
        bestTrial = candidate;
      }
    }
  } catch (err) {
    console.warn("[NCM playable] legacy song_url fallback error:", err);
  }

  // 3. If only a VIP preview clip is available, return it with clear trial metadata
  if (bestTrial) {
    return NextResponse.json(buildResult(bestTrial), {
      headers: { "Cache-Control": "no-store" },
    });
  }

  // 4. Otherwise explain accurately why Netease returned no playable audio
  let reason = "该歌曲暂无版权或播放链接失效，建议搜索同一首歌的其他版本";
  if (detectedFee === 1) {
    reason = userCookie
      ? "该歌曲为网易云黑胶 VIP 专属，当前账号暂无该曲目完整播放权限"
      : "该歌曲为网易云 VIP 专属，请先在 EARTH-65 扫码登录网易云账号后再试";
  } else if (detectedFee === 4) {
    reason = "该歌曲属于网易云付费数字专辑，需购买后才能播放";
  }

  return NextResponse.json(
    {
      playable: false,
      url: "",
      proxyUrl: "",
      br: 0,
      level: "",
      isTrial: false,
      fee: detectedFee,
      reason,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
