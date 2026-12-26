"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import styles from "./page.module.css";
import spiderStyles from "@/components/SpiderVerseWeb.module.css";
import {
  searchSongs,
  getLyric,
  getPlayableSong,
  createQrKey,
  createQrImage,
  checkQrStatus,
  getLoginStatus,
  logoutNetease,
  getUserPlaylists,
  getPlaylistTracks,
  getStoredDeepSeekKey,
  setStoredDeepSeekKey,
  type LoginProfile,
  type PlaylistItem,
  type PlayableSongResult,
  type SongItem,
} from "@/utils/api";
import { parseLrc, type LyricLine } from "@/utils/lrcParser";
import {
  convertRomajiLine,
  isMetadataLyricLine,
} from "@/utils/jpPhonetics";
import SakuraParticles from "@/components/SakuraParticles";
import ChibiMascot from "@/components/ChibiMascot";
import ClickEffect from "@/components/ClickEffect";
import SpiderVerseWeb, { type PortalId } from "@/components/SpiderVerseWeb";
import KtvTeleprompter from "@/components/KtvTeleprompter";
import SingAlongText from "@/components/SingAlongText";
import {
  getKtvFavorites,
  saveKtvFavorite,
  removeKtvFavorite,
  type KtvFavoriteItem,
} from "@/utils/ktvFavorites";
import { ALL_CHIBI_IMAGES } from "@/utils/chibis";

type DimensionMode = "spiderverse" | "yuzusoft";
export type SingAlongMode = "konger" | "pinyin" | "romaji";

function alignRomalrcToLyrics(
  parsedLyrics: LyricLine[],
  nativeRomalrc: LyricLine[]
): string[] {
  if (nativeRomalrc.length === 0) return [];
  return parsedLyrics.map((pl) => {
    if (isMetadataLyricLine(pl.text)) return "";
    let bestText = "";
    let minDiff = 0.55;
    for (const r of nativeRomalrc) {
      const diff = Math.abs(r.time - pl.time);
      if (diff < minDiff) {
        minDiff = diff;
        bestText = r.text;
      }
    }
    return bestText;
  });
}

function buildInstantSingAlong(
  parsedLyrics: LyricLine[],
  nativeRomalrc: LyricLine[],
  mode: SingAlongMode
): string[] {
  const aligned = alignRomalrcToLyrics(parsedLyrics, nativeRomalrc);
  if (aligned.length === 0) return [];
  if (mode === "romaji") return aligned;
  return aligned.map((roma) =>
    roma ? convertRomajiLine(roma, mode) : ""
  );
}

const SINGALONG_CACHE_PREFIX = "ktv_singalong_v2_";

function loadLockedSingAlong(
  songId: number,
  mode: SingAlongMode,
  expectedLen: number
): string[] | null {
  if (typeof window === "undefined" || expectedLen <= 0) return null;
  try {
    const raw = window.localStorage.getItem(
      `${SINGALONG_CACHE_PREFIX}${songId}_${mode}`
    );
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length === expectedLen) {
      return parsed.map(String);
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function saveLockedSingAlong(
  songId: number,
  mode: SingAlongMode,
  lines: string[]
): void {
  if (typeof window === "undefined" || lines.length === 0) return;
  try {
    window.localStorage.setItem(
      `${SINGALONG_CACHE_PREFIX}${songId}_${mode}`,
      JSON.stringify(lines)
    );
  } catch {
    // ignore quota errors
  }
}

const YUZU_BGS = [
  "/cover_1.jpg",
  "/cover_2.jpg",
  "/cover_3.jpg",
  "/cover_4.jpg",
  "/cover_5.jpg",
  "/cover_6.jpg",
  "/cover_7.jpg",
];

const CHIBI_IMAGES = ALL_CHIBI_IMAGES;

const SECRET_REQUIRED_CLICKS = 6;

export default function Home() {
  // Always boot into Spider-Verse front! Secret 6-click unlocks Yuzusoft dimension.
  const [dimension, setDimension] = useState<DimensionMode>("spiderverse");
  const [glitchBanner, setGlitchBanner] = useState<{
    title: string;
    sub: string;
  } | null>(null);
  const [secretClicks, setSecretClicks] = useState(0);
  const secretResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Spider-Verse portal state
  const [focusedPortal, setFocusedPortal] = useState<PortalId | null>(null);

  // Yuzusoft mode state
  const [activeTab, setActiveTab] = useState<"search" | "playlists">("search");
  const [showYuzuLyrics, setShowYuzuLyrics] = useState(false);
  const [yuzuBgIndex, setYuzuBgIndex] = useState(0);

  // Search state
  const [keyword, setKeyword] = useState("");
  const [songs, setSongs] = useState<SongItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Account & Playlist state
  const [profile, setProfile] = useState<LoginProfile | null>(null);
  const [playlists, setPlaylists] = useState<PlaylistItem[]>([]);
  const [playlistTracks, setPlaylistTracks] = useState<SongItem[]>([]);
  const [activePlaylistId, setActivePlaylistId] = useState<number | null>(null);

  // Player & reliable audio state
  const [selectedSong, setSelectedSong] = useState<SongItem | null>(null);
  const [playableInfo, setPlayableInfo] = useState<PlayableSongResult | null>(
    null
  );
  const [activeAudioSrc, setActiveAudioSrc] = useState("");
  const [usingProxy, setUsingProxy] = useState(false);
  const [audioStatus, setAudioStatus] = useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");
  const [audioError, setAudioError] = useState("");
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [quality, setQuality] = useState<
    "auto" | "exhigh" | "higher" | "standard"
  >("auto");
  const shouldAutoPlayRef = useRef(false);
  const songReqIdRef = useRef(0);

  // Lyrics & AI state
  const [parsedLyrics, setParsedLyrics] = useState<LyricLine[]>([]);
  const [translatedLyrics, setTranslatedLyrics] = useState<LyricLine[]>([]);
  const [nativeRomalrc, setNativeRomalrc] = useState<LyricLine[]>([]);
  const [kongerLyrics, setKongerLyrics] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationMode, setGenerationMode] = useState<SingAlongMode>(
    "konger"
  );
  const [activeLineIndex, setActiveLineIndex] = useState(-1);
  const [deepSeekKey, setDeepSeekKey] = useState("");

  // Fullscreen KTV Teleprompter & Offline KTV Favorites state
  const [ktvModeOpen, setKtvModeOpen] = useState(false);
  const [ktvFavorites, setKtvFavorites] = useState<KtvFavoriteItem[]>([]);

  // QR Login state
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [qrImg, setQrImg] = useState("");
  const [qrStatus, setQrStatus] = useState("");
  const qrTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const audioRef = useRef<HTMLAudioElement>(null);
  const lyricsScrollRef = useRef<HTMLDivElement>(null);

  const stopQrPolling = useCallback(() => {
    if (qrTimerRef.current) {
      clearInterval(qrTimerRef.current);
      qrTimerRef.current = null;
    }
  }, []);

  const fetchPlaylists = useCallback(async (uid: number) => {
    try {
      const lists = await getUserPlaylists(uid);
      setPlaylists(lists);
    } catch (e) {
      console.error("Failed to fetch playlists", e);
    }
  }, []);

  const checkLogin = useCallback(async () => {
    try {
      const user = await getLoginStatus();
      setProfile(user);
      if (user?.userId) {
        fetchPlaylists(user.userId);
      } else {
        setPlaylists([]);
      }
    } catch (e) {
      console.error("Login check failed", e);
    }
  }, [fetchPlaylists]);

  // Initial mount: check Netease session, stored DeepSeek key & offline KTV favorites
  useEffect(() => {
    setDeepSeekKey(getStoredDeepSeekKey());
    setKtvFavorites(getKtvFavorites());
    checkLogin();
    return () => {
      stopQrPolling();
      if (secretResetTimerRef.current) clearTimeout(secretResetTimerRef.current);
    };
  }, [checkLogin, stopQrPolling]);

  // Apply body theme attribute
  useEffect(() => {
    document.body.setAttribute("data-theme", dimension);
    document.title =
      dimension === "spiderverse"
        ? "SPIDER-MAN.CV | Multiverse Audio Tracker"
        : "幻音 (Gen'on) - Yuzusoft Edition";
  }, [dimension]);

  // Yuzusoft slideshow only runs while in Yuzusoft dimension
  useEffect(() => {
    if (dimension !== "yuzusoft") return;
    const interval = setInterval(() => {
      setYuzuBgIndex((prev) => (prev + 1) % YUZU_BGS.length);
    }, 10000);
    return () => clearInterval(interval);
  }, [dimension]);

  // Secret 6-click handler (works both Spider-Verse -> Yuzusoft and back!)
  const handleSecretClick = () => {
    if (secretResetTimerRef.current) {
      clearTimeout(secretResetTimerRef.current);
    }
    const next = secretClicks + 1;
    if (next >= SECRET_REQUIRED_CLICKS) {
      setSecretClicks(0);
      const target: DimensionMode =
        dimension === "spiderverse" ? "yuzusoft" : "spiderverse";
      setGlitchBanner(
        target === "yuzusoft"
          ? { title: "DIMENSIONAL RIFT", sub: "ENTERING EARTH-YUZU // 幻音" }
          : { title: "DIMENSIONAL RIFT", sub: "RETURNING TO EARTH-1610 // SPIDER-MAN.CV" }
      );
      setTimeout(() => {
        setDimension(target);
      }, 260);
      setTimeout(() => {
        setGlitchBanner(null);
      }, 760);
    } else {
      setSecretClicks(next);
      secretResetTimerRef.current = setTimeout(() => {
        setSecretClicks(0);
      }, 3500);
    }
  };

  const handleSearch = async (overrideKeyword?: string) => {
    const q = (overrideKeyword ?? keyword).trim();
    if (!q) return;
    setIsSearching(true);
    try {
      const results = await searchSongs(q);
      setSongs(results);
    } catch (error) {
      console.error("Search failed", error);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectPlaylist = async (id: number) => {
    setActivePlaylistId(id);
    try {
      const tracks = await getPlaylistTracks(id);
      setPlaylistTracks(tracks);
    } catch (error) {
      console.error("Failed to load playlist tracks", error);
    }
  };

  const handleSelectSong = async (song: SongItem) => {
    const reqId = ++songReqIdRef.current;
    setSelectedSong(song);
    setShowYuzuLyrics(true);
    setKongerLyrics([]);
    setParsedLyrics([]);
    setTranslatedLyrics([]);
    setNativeRomalrc([]);
    setActiveLineIndex(-1);
    setPlayableInfo(null);
    setActiveAudioSrc("");
    setUsingProxy(false);
    setAudioStatus("loading");
    setAudioError("");
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    shouldAutoPlayRef.current = true;

    try {
      const [playRes, lyricData] = await Promise.all([
        getPlayableSong(song.id, quality),
        getLyric(song.id),
      ]);

      if (reqId !== songReqIdRef.current) return;

      const nextParsed = parseLrc(lyricData.lrc);
      const nextTrans = parseLrc(lyricData.tlyric);
      const nextRoma = lyricData.romalrc ? parseLrc(lyricData.romalrc) : [];

      setPlayableInfo(playRes);
      setParsedLyrics(nextParsed);
      setTranslatedLyrics(nextTrans);
      setNativeRomalrc(nextRoma);

      // 1. Prefer previously locked KTV version cached locally for this song + mode (never changes!)
      // 2. Otherwise instant 0ms deterministic acoustic sing-along from Netease official romalrc
      const locked = loadLockedSingAlong(
        song.id,
        generationMode,
        nextParsed.length
      );
      if (locked) {
        setKongerLyrics(locked);
      } else if (nextRoma.length > 0) {
        setKongerLyrics(buildInstantSingAlong(nextParsed, nextRoma, generationMode));
      }

      if (playRes.playable && (playRes.proxyUrl || playRes.url)) {
        // Prefer direct HTTPS first; if Netease CDN fails/403s, audio onError automatically switches to proxyUrl
        setActiveAudioSrc(playRes.url || playRes.proxyUrl);
        setUsingProxy(!playRes.url);
        setAudioStatus("ready");
      } else {
        setAudioStatus("error");
        setAudioError(playRes.reason || "该歌曲暂无可用播放源");
      }
    } catch (error) {
      if (reqId !== songReqIdRef.current) return;
      console.error("Failed to load song details", error);
      setAudioStatus("error");
      setAudioError("获取播放链接失败，请稍后重试");
    }
  };

  // Trigger load/play cleanly whenever activeAudioSrc updates
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !activeAudioSrc) return;
    audio.load();
    if (shouldAutoPlayRef.current) {
      audio.play().catch((err) => {
        console.warn("Autoplay deferred by browser:", err);
      });
    }
  }, [activeAudioSrc]);

  const handleAudioError = () => {
    if (!activeAudioSrc) return;
    // Automatic failover from direct Netease CDN URL -> our own /api/audio proxy!
    if (!usingProxy && playableInfo?.proxyUrl) {
      console.warn("Direct CDN failed, switching seamlessly to /api/audio proxy");
      setUsingProxy(true);
      shouldAutoPlayRef.current = true;
      setActiveAudioSrc(playableInfo.proxyUrl);
      return;
    }
    setAudioStatus("error");
    setAudioError("音频流加载失败（可能是链接过期或版权限制）");
    setIsPlaying(false);
  };

  const handleSwitchToProxy = () => {
    if (playableInfo?.proxyUrl) {
      setUsingProxy(true);
      setAudioStatus("ready");
      setAudioError("");
      shouldAutoPlayRef.current = true;
      setActiveAudioSrc(playableInfo.proxyUrl);
    }
  };

  const handleChangeSingAlongMode = (nextMode: SingAlongMode) => {
    setGenerationMode(nextMode);
    if (selectedSong && parsedLyrics.length > 0) {
      const locked = loadLockedSingAlong(
        selectedSong.id,
        nextMode,
        parsedLyrics.length
      );
      if (locked) {
        setKongerLyrics(locked);
        return;
      }
    }
    if (nativeRomalrc.length > 0 && parsedLyrics.length > 0) {
      setKongerLyrics(buildInstantSingAlong(parsedLyrics, nativeRomalrc, nextMode));
    } else {
      setKongerLyrics([]);
    }
  };

  const handleGenerateKonger = async (
    mode: SingAlongMode = generationMode,
    forceAi = false
  ) => {
    if (parsedLyrics.length === 0) return;

    // If not explicitly requesting AI polish and official romalrc exists, apply instant phonetic engine
    if (!forceAi && nativeRomalrc.length > 0 && kongerLyrics.length === 0) {
      setKongerLyrics(buildInstantSingAlong(parsedLyrics, nativeRomalrc, mode));
      return;
    }

    setIsGenerating(true);
    try {
      const alignedRomaji = alignRomalrcToLyrics(parsedLyrics, nativeRomalrc);
      const res = await fetch("/api/konger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lyrics: parsedLyrics.map((l) => l.text),
          romalrc: alignedRomaji.length > 0 ? alignedRomaji : undefined,
          mode,
          customApiKey: deepSeekKey || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "生成失败");
      }
      if (data.konger && Array.isArray(data.konger)) {
        setKongerLyrics(data.konger);
        if (selectedSong) {
          saveLockedSingAlong(selectedSong.id, mode, data.konger);
        }
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : "未知错误";
      alert(`生成失败: ${msg}`);
    } finally {
      setIsGenerating(false);
    }
  };

  const startQrLogin = async (openYuzuModal = false) => {
    stopQrPolling();
    if (openYuzuModal) setShowLoginModal(true);
    setQrStatus("正在生成二维码...");
    setQrImg("");
    try {
      const keyRes = await createQrKey();
      const key = keyRes?.data?.unikey;
      if (!key) {
        setQrStatus("生成二维码失败，请重试");
        return;
      }
      const imgRes = await createQrImage(key);
      setQrImg(imgRes?.data?.qrimg || "");
      setQrStatus("请打开手机网易云音乐 App 扫码登录");

      qrTimerRef.current = setInterval(async () => {
        try {
          const statusRes = await checkQrStatus(key);
          if (statusRes.code === 800) {
            setQrStatus("二维码已过期，请点击刷新二维码");
            stopQrPolling();
          } else if (statusRes.code === 801) {
            setQrStatus("等待扫码...");
          } else if (statusRes.code === 802) {
            setQrStatus("已扫码，请在手机上点击确认登录");
          } else if (statusRes.code === 803) {
            stopQrPolling();
            setQrStatus("登录成功！正在同步歌单...");
            setShowLoginModal(false);
            await checkLogin();
          }
        } catch (err) {
          console.error("QR poll error", err);
        }
      }, 2500);
    } catch (error) {
      console.error("Login failed", error);
      setQrStatus("连接网易云服务失败，请重试");
    }
  };

  const closeLoginModal = () => {
    setShowLoginModal(false);
    stopQrPolling();
  };

  const handleLogout = async () => {
    stopQrPolling();
    await logoutNetease();
    setProfile(null);
    setPlaylists([]);
    setPlaylistTracks([]);
    setActivePlaylistId(null);
    setQrImg("");
    setQrStatus("");
  };

  const handleSaveDeepSeekKey = (key: string) => {
    setDeepSeekKey(key);
    setStoredDeepSeekKey(key);
  };

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || audioStatus !== "ready") return;
    if (isPlaying) {
      audio.pause();
    } else {
      audio.play().catch((err) => {
        console.error("Play failed:", err);
      });
    }
  };

  const scrollActiveLyricIntoCenter = useCallback(
    (index: number, behavior: ScrollBehavior = "smooth") => {
      const container = lyricsScrollRef.current;
      if (!container || index < 0) return;
      const lineEl = container.children[index] as HTMLElement | undefined;
      if (!lineEl) return;
      const containerRect = container.getBoundingClientRect();
      const lineRect = lineEl.getBoundingClientRect();
      if (containerRect.height <= 0) return;
      const targetTop =
        container.scrollTop +
        (lineRect.top - containerRect.top) -
        containerRect.height / 2 +
        lineRect.height / 2;
      container.scrollTo({
        top: Math.max(0, targetTop),
        behavior,
      });
    },
    []
  );

  // Keep active lyric centered whenever the active line changes, or when opening lyrics / shifting dimensions
  useEffect(() => {
    if (activeLineIndex < 0) return;
    const isLyricsVisible =
      (dimension === "spiderverse" && focusedPortal === "lyrics") ||
      (dimension === "yuzusoft" && showYuzuLyrics);
    if (!isLyricsVisible) return;
    const rafId = requestAnimationFrame(() => {
      scrollActiveLyricIntoCenter(activeLineIndex, "smooth");
    });
    return () => cancelAnimationFrame(rafId);
  }, [
    activeLineIndex,
    focusedPortal,
    dimension,
    showYuzuLyrics,
    parsedLyrics.length,
    kongerLyrics.length,
    scrollActiveLyricIntoCenter,
  ]);

  const handleTimeUpdate = () => {
    const audio = audioRef.current;
    if (!audio) return;
    const current = audio.currentTime;
    setCurrentTime(current);

    let newIndex = -1;
    for (let i = 0; i < parsedLyrics.length; i++) {
      if (current >= parsedLyrics[i].time) {
        newIndex = i;
      } else {
        break;
      }
    }

    if (newIndex !== activeLineIndex) {
      setActiveLineIndex(newIndex);
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!audioRef.current || !duration) return;
    const bounds = e.currentTarget.getBoundingClientRect();
    const percent = Math.min(
      1,
      Math.max(0, (e.clientX - bounds.left) / bounds.width)
    );
    audioRef.current.currentTime = percent * duration;
  };

  const handleLyricClick = (time: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = time;
    if (!isPlaying && audioStatus === "ready") {
      audio.play().catch(console.error);
    }
  };

  const isCurrentSongKtvFav = Boolean(
    selectedSong && ktvFavorites.some((f) => f.song.id === selectedSong.id)
  );

  const handleOpenKtvMode = () => {
    if (!selectedSong) return;
    // Pause phone audio cleanly so it never clashes with KTV room speakers!
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
    }
    setKtvModeOpen(true);
  };

  const handleToggleKtvFavorite = () => {
    if (!selectedSong) return;
    if (ktvFavorites.some((f) => f.song.id === selectedSong.id)) {
      setKtvFavorites(removeKtvFavorite(selectedSong.id));
    } else {
      setKtvFavorites(
        saveKtvFavorite({
          song: selectedSong,
          parsedLyrics,
          translatedLyrics,
          nativeRomalrc,
          savedAt: Date.now(),
        })
      );
    }
  };

  const handleRemoveKtvFavorite = (songId: number) => {
    setKtvFavorites(removeKtvFavorite(songId));
  };

  // Save a user-customized sing-along line (Pinyin / Konger / Romaji + breath/pause marks) and lock in localStorage
  const handleUpdateSingAlongLine = (origIdx: number, nextValue: string) => {
    const base =
      kongerLyrics.length === parsedLyrics.length
        ? [...kongerLyrics]
        : Array.from(
            { length: parsedLyrics.length },
            (_, i) => kongerLyrics[i] || ""
          );
    if (origIdx >= 0 && origIdx < base.length) {
      base[origIdx] = nextValue;
      setKongerLyrics(base);
      if (selectedSong) {
        saveLockedSingAlong(selectedSong.id, generationMode, base);
      }
    }
  };

  const getDefaultSingAlongLine = (origIdx: number): string => {
    if (nativeRomalrc.length === 0 || parsedLyrics.length === 0) return "";
    const autoList = buildInstantSingAlong(
      parsedLyrics,
      nativeRomalrc,
      generationMode
    );
    return autoList[origIdx] || "";
  };

  // Instant 0ms offline launch from KTV Favorites directly into Fullscreen Teleprompter!
  const handleOpenKtvFavorite = (fav: KtvFavoriteItem) => {
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
    }
    songReqIdRef.current += 1; // cancel any pending network song load
    setSelectedSong(fav.song);
    setParsedLyrics(fav.parsedLyrics);
    setTranslatedLyrics(fav.translatedLyrics);
    setNativeRomalrc(fav.nativeRomalrc);
    setActiveLineIndex(0);
    setPlayableInfo(null);
    setActiveAudioSrc("");
    setAudioStatus("idle");
    setAudioError("");
    setIsPlaying(false);

    const locked = loadLockedSingAlong(
      fav.song.id,
      generationMode,
      fav.parsedLyrics.length
    );
    if (locked) {
      setKongerLyrics(locked);
    } else if (fav.nativeRomalrc.length > 0) {
      setKongerLyrics(
        buildInstantSingAlong(
          fav.parsedLyrics,
          fav.nativeRomalrc,
          generationMode
        )
      );
    } else {
      setKongerLyrics([]);
    }
    setFocusedPortal("lyrics");
    setShowYuzuLyrics(true);
    setKtvModeOpen(true);
  };

  const progressPct =
    duration > 0 && Number.isFinite(currentTime)
      ? Math.min(100, Math.max(0, (currentTime / duration) * 100))
      : 0;

  return (
    <>
      {/* Persistent Audio Engine — survives dimension shifts without interrupting playback! */}
      <audio
        ref={audioRef}
        src={activeAudioSrc || undefined}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={() =>
          setDuration(audioRef.current?.duration || 0)
        }
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onError={handleAudioError}
      />

      {/* Dimensional Rift Glitch Transition Overlay */}
      {glitchBanner && (
        <div className={spiderStyles.glitchOverlay}>
          <div className={spiderStyles.glitchText}>{glitchBanner.title}</div>
          <div className={spiderStyles.glitchSub}>{glitchBanner.sub}</div>
        </div>
      )}

      {dimension === "spiderverse" ? (
        <SpiderVerseWeb
          focusedPortal={focusedPortal}
          setFocusedPortal={setFocusedPortal}
          onSecretLetterClick={handleSecretClick}
          secretClickCount={secretClicks}
          keyword={keyword}
          setKeyword={setKeyword}
          songs={songs}
          isSearching={isSearching}
          onSearch={handleSearch}
          profile={profile}
          playlists={playlists}
          playlistTracks={playlistTracks}
          activePlaylistId={activePlaylistId}
          setActivePlaylistId={setActivePlaylistId}
          onSelectPlaylist={handleSelectPlaylist}
          selectedSong={selectedSong}
          playableInfo={playableInfo}
          audioStatus={audioStatus}
          audioError={audioError}
          usingProxy={usingProxy}
          isPlaying={isPlaying}
          currentTime={currentTime}
          duration={duration}
          quality={quality}
          setQuality={setQuality}
          onSelectSong={handleSelectSong}
          onTogglePlay={togglePlay}
          onSeek={handleSeek}
          onSwitchToProxy={handleSwitchToProxy}
          parsedLyrics={parsedLyrics}
          translatedLyrics={translatedLyrics}
          nativeRomalrc={nativeRomalrc}
          kongerLyrics={kongerLyrics}
          activeLineIndex={activeLineIndex}
          isGenerating={isGenerating}
          generationMode={generationMode}
          setGenerationMode={handleChangeSingAlongMode}
          clearKonger={() => setKongerLyrics([])}
          onGenerateKonger={() => handleGenerateKonger(generationMode, true)}
          onLyricClick={handleLyricClick}
          lyricsScrollRef={lyricsScrollRef}
          qrImg={qrImg}
          qrStatus={qrStatus}
          onStartQrLogin={() => startQrLogin(false)}
          onLogout={handleLogout}
          deepSeekKey={deepSeekKey}
          onSaveDeepSeekKey={handleSaveDeepSeekKey}
          onOpenKtvMode={handleOpenKtvMode}
          isCurrentSongKtvFav={isCurrentSongKtvFav}
          onToggleKtvFavorite={handleToggleKtvFavorite}
          ktvFavorites={ktvFavorites}
          onOpenKtvFavorite={handleOpenKtvFavorite}
          onRemoveKtvFavorite={handleRemoveKtvFavorite}
          onUpdateSingAlongLine={handleUpdateSingAlongLine}
          getDefaultSingAlongLine={getDefaultSingAlongLine}
        />
      ) : (
        /* SECRET DIMENSION: Classic Yuzusoft Edition (Click "幻" 6 times to return!) */
        <main className={styles.main}>
          <div
            className={`${styles.bgSliderContainer} ${
              selectedSong ? styles.bgDimmed : ""
            }`}
          >
            {YUZU_BGS.map((bg, idx) => (
              <div
                key={bg}
                className={`${styles.bgSlide} ${
                  idx === yuzuBgIndex ? styles.bgSlideActive : ""
                }`}
                style={{ backgroundImage: `url('${bg}')` }}
              />
            ))}
            <div className={styles.bgOverlay} />
          </div>

          <SakuraParticles type="sakura" disableChibis={!!(selectedSong && showYuzuLyrics)} />
          <ClickEffect />
          {!(selectedSong && showYuzuLyrics) && <ChibiMascot images={CHIBI_IMAGES} />}

          <header className={`${styles.header} glass-panel`} style={{ position: "relative", zIndex: 60 }}>
            <div className={styles.headerTop}>
              <h1 className="text-gradient">
                <span
                  onClick={handleSecretClick}
                  style={{ cursor: "default", display: "inline-block" }}
                >
                  幻
                </span>
                音 (Gen&apos;on) - Yuzusoft Edition
              </h1>
              <div className={styles.themeToggle}>
                {profile ? (
                  <>
                    <span className={styles.userBadge}>{profile.nickname}</span>
                    <button className={styles.loginBtn} onClick={handleLogout}>
                      退出
                    </button>
                  </>
                ) : (
                  <button
                    className={styles.loginBtn}
                    onClick={() => startQrLogin(true)}
                  >
                    网易云登录
                  </button>
                )}
              </div>
            </div>
          </header>

          {!(selectedSong && showYuzuLyrics) ? (
            <>
              <div className={styles.tabs}>
                <div
                  className={`${styles.tab} ${
                    activeTab === "search" ? styles.tabActive : ""
                  }`}
                  onClick={() => setActiveTab("search")}
                >
                  搜索
                </div>
                <div
                  className={`${styles.tab} ${
                    activeTab === "playlists" ? styles.tabActive : ""
                  }`}
                  onClick={() => setActiveTab("playlists")}
                >
                  我的歌单
                </div>
              </div>

              {activeTab === "search" && (
                <div className={styles.searchBox}>
                  <input
                    type="text"
                    className={styles.searchInput}
                    placeholder="搜索日语歌曲..."
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                  />
                  <button
                    className={styles.searchBtn}
                    onClick={() => handleSearch()}
                  >
                    {isSearching ? "搜索中..." : "搜索"}
                  </button>
                </div>
              )}

              <div className={styles.content}>
                {activeTab === "search" ? (
                  songs.map((song) => (
                    <div
                      key={song.id}
                      className={`${styles.songCard} ${styles.glassPanel}`}
                      onClick={() => handleSelectSong(song)}
                    >
                      {song.al?.picUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={song.al.picUrl}
                          alt="cover"
                          className={styles.songCover}
                        />
                      )}
                      <div className={styles.songInfo}>
                        <div className={styles.songName}>{song.name}</div>
                        <div className={styles.artistName}>
                          {song.ar?.map((a) => a.name).join(", ")}
                        </div>
                      </div>
                    </div>
                  ))
                ) : !profile ? (
                  <div style={{ textAlign: "center", padding: 20 }}>
                    请先登录网易云获取个人歌单
                  </div>
                ) : activePlaylistId ? (
                  <>
                    <button
                      className={styles.backBtn}
                      onClick={() => setActivePlaylistId(null)}
                      style={{ marginBottom: 16 }}
                    >
                      ← 返回歌单列表
                    </button>
                    {playlistTracks.map((song) => (
                      <div
                        key={song.id}
                        className={`${styles.songCard} ${styles.glassPanel}`}
                        onClick={() => handleSelectSong(song)}
                      >
                        {song.al?.picUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={song.al.picUrl}
                            alt="cover"
                            className={styles.songCover}
                          />
                        )}
                        <div className={styles.songInfo}>
                          <div className={styles.songName}>{song.name}</div>
                          <div className={styles.artistName}>
                            {song.ar?.map((a) => a.name).join(", ")}
                          </div>
                        </div>
                      </div>
                    ))}
                  </>
                ) : (
                  playlists.map((p) => (
                    <div
                      key={p.id}
                      className={`${styles.playlistCard} ${styles.glassPanel}`}
                      onClick={() => handleSelectPlaylist(p.id)}
                    >
                      {p.coverImgUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={p.coverImgUrl}
                          alt="cover"
                          className={styles.songCover}
                        />
                      )}
                      <div className={styles.songInfo}>
                        <div className={styles.songName}>{p.name}</div>
                        <div className={styles.artistName}>
                          {p.trackCount} 首
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          ) : (
            <div className={styles.lyricsView}>
              <div className={styles.lyricsHeader}>
                <button
                  className={styles.backBtn}
                  onClick={() => setShowYuzuLyrics(false)}
                >
                  ← 返回
                </button>
                <div className={styles.modeToggle}>
                  <button
                    className={`${styles.modeBtn} ${
                      generationMode === "konger" ? styles.modeActive : ""
                    }`}
                    onClick={() => handleChangeSingAlongMode("konger")}
                  >
                    精准空耳
                  </button>
                  <button
                    className={`${styles.modeBtn} ${
                      generationMode === "pinyin" ? styles.modeActive : ""
                    }`}
                    onClick={() => handleChangeSingAlongMode("pinyin")}
                  >
                    汉语拼音
                  </button>
                  <button
                    className={`${styles.modeBtn} ${
                      generationMode === "romaji" ? styles.modeActive : ""
                    }`}
                    onClick={() => handleChangeSingAlongMode("romaji")}
                  >
                    罗马音
                  </button>
                </div>
                <button
                  className={styles.generateBtn}
                  onClick={() => handleGenerateKonger(generationMode, true)}
                  disabled={isGenerating || parsedLyrics.length === 0}
                >
                  {isGenerating
                    ? "AI 精校中..."
                    : nativeRomalrc.length > 0
                    ? "AI 精校 ✨"
                    : "AI 生成 ✨"}
                </button>
                <button
                  className={styles.generateBtn}
                  onClick={handleOpenKtvMode}
                  disabled={parsedLyrics.length === 0}
                  style={{
                    background: "linear-gradient(135deg, #f59e0b, #ef4444)",
                  }}
                >
                  🎤 KTV 全屏
                </button>
              </div>

              <div className={styles.lyricsScroll} ref={lyricsScrollRef}>
                {parsedLyrics.map((line, idx) => (
                  <div
                    key={`${line.time}-${idx}`}
                    className={`${styles.lyricLine} ${
                      idx === activeLineIndex ? styles.lyricLineActive : ""
                    }`}
                    onClick={() => handleLyricClick(line.time)}
                    style={{ cursor: "pointer" }}
                  >
                    <div className={styles.originalLyric}>{line.text}</div>
                    {kongerLyrics[idx] && (
                      <div className={styles.kongerLyric}>
                        <SingAlongText text={kongerLyrics[idx]} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {selectedSong && (
            <div className={`${styles.playerArea} ${styles.glassPanel}`}>
              <div
                className={styles.songName}
                style={{ marginBottom: 4, textAlign: "center" }}
              >
                {selectedSong.name}
              </div>
              <div
                className={styles.artistName}
                style={{ textAlign: "center", marginBottom: 8 }}
              >
                {selectedSong.ar?.map((a) => a.name).join(", ")}
                {playableInfo?.isTrial ? " · VIP 试听片段" : ""}
              </div>

              {audioStatus === "ready" ? (
                <div className={styles.playerControls}>
                  <button className={styles.playPauseBtn} onClick={togglePlay}>
                    {isPlaying ? "⏸" : "▶"}
                  </button>
                  <div className={styles.progressContainer}>
                    <span>
                      {Math.floor(currentTime / 60)}:
                      {Math.floor(currentTime % 60)
                        .toString()
                        .padStart(2, "0")}
                    </span>
                    <div className={styles.progressBar} onClick={handleSeek}>
                      <div
                        className={styles.progressFill}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <span>
                      {Math.floor(duration / 60)}:
                      {Math.floor(duration % 60)
                        .toString()
                        .padStart(2, "0")}
                    </span>
                  </div>
                </div>
              ) : audioStatus === "error" ? (
                <div
                  style={{
                    fontSize: 12,
                    color: "#e11d48",
                    textAlign: "center",
                  }}
                >
                  {audioError}
                </div>
              ) : (
                <div
                  style={{
                    fontSize: 12,
                    color: "#6b7280",
                    textAlign: "center",
                  }}
                >
                  正在解析播放链接...
                </div>
              )}
            </div>
          )}

          {showLoginModal && (
            <div className={styles.modal}>
              <div className={styles.modalContent}>
                <h3>使用网易云 App 扫码登录</h3>
                {qrImg ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={qrImg} alt="QR Code" className={styles.qrImage} />
                ) : (
                  <p>加载中...</p>
                )}
                <p>{qrStatus || "请扫码"}</p>
                <button
                  className={styles.closeModalBtn}
                  onClick={closeLoginModal}
                >
                  关闭
                </button>
              </div>
            </div>
          )}
        </main>
      )}

      {/* Fullscreen Stage-Ready KTV Teleprompter (works over both dimensions!) */}
      {ktvModeOpen && selectedSong && (
        <KtvTeleprompter
          song={selectedSong}
          parsedLyrics={parsedLyrics}
          translatedLyrics={translatedLyrics}
          kongerLyrics={kongerLyrics}
          generationMode={generationMode}
          onChangeMode={handleChangeSingAlongMode}
          isGenerating={isGenerating}
          hasNativeRomaji={nativeRomalrc.length > 0}
          onGenerateAi={() => handleGenerateKonger(generationMode, true)}
          isFavorite={isCurrentSongKtvFav}
          onToggleFavorite={handleToggleKtvFavorite}
          onUpdateLine={handleUpdateSingAlongLine}
          getDefaultLine={getDefaultSingAlongLine}
          onClose={() => setKtvModeOpen(false)}
        />
      )}
    </>
  );
}
