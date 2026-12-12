"use client";

import React, { useState, useRef } from "react";
import styles from "./SpiderVerseWeb.module.css";
import type {
  LoginProfile,
  PlaylistItem,
  PlayableSongResult,
  SongItem,
} from "@/utils/api";
import type { LyricLine } from "@/utils/lrcParser";

export type PortalId = "search" | "playlists" | "lyrics" | "settings";

interface PortalMeta {
  id: PortalId;
  earth: string;
  location: string;
  zhLabel: string;
  xPct: number; // Position on 1600x1000 map
  yPct: number;
  size: number;
  glowColor: string;
  polyPoints: string;
}

const PORTALS: PortalMeta[] = [
  {
    id: "search",
    earth: "EARTH-1610",
    location: "TRACK SEARCH",
    zhLabel: "日语曲库搜索",
    xPct: 36,
    yPct: 44,
    size: 162,
    glowColor: "radial-gradient(circle, rgba(255,94,30,0.9) 0%, rgba(255,24,60,0.45) 58%, transparent 78%)",
    polyPoints: "18,14 82,6 97,52 78,94 14,88 4,46",
  },
  {
    id: "playlists",
    earth: "EARTH-928",
    location: "MY PLAYLISTS",
    zhLabel: "网易云歌单",
    xPct: 64,
    yPct: 52,
    size: 146,
    glowColor: "radial-gradient(circle, rgba(255,7,232,0.85) 0%, rgba(32,228,243,0.45) 58%, transparent 78%)",
    polyPoints: "14,10 86,16 96,56 76,92 18,90 5,50",
  },
  {
    id: "lyrics",
    earth: "EARTH-616B",
    location: "LYRICS & AI",
    zhLabel: "歌词与空耳舞台",
    xPct: 62,
    yPct: 24,
    size: 132,
    glowColor: "radial-gradient(circle, rgba(255,190,11,0.92) 0%, rgba(255,24,60,0.45) 58%, transparent 78%)",
    polyPoints: "22,8 84,12 96,54 74,94 16,86 6,42",
  },
  {
    id: "settings",
    earth: "EARTH-65",
    location: "NETEASE LINK",
    zhLabel: "扫码登录与设置",
    xPct: 42,
    yPct: 67,
    size: 128,
    glowColor: "radial-gradient(circle, rgba(255,46,166,0.9) 0%, rgba(32,228,243,0.4) 58%, transparent 78%)",
    polyPoints: "16,12 80,6 95,48 80,90 22,94 6,54",
  },
];

const QUICK_SEARCH_TAGS = [
  "米津玄师 Lemon",
  "YOASOBI アイドル",
  "Aimer 残響散歌",
  "RADWIMPS 前前前世",
  "千恋万花",
  "残酷天使的行动纲领",
];

function SpiderWebSvg() {
  // Organic asymmetric spider-web lattice anchored to the 4 centered portal hubs:
  // P1(576,440), P2(1024,520), P3(992,240), P4(672,670), Center(805,435)
  return (
    <svg viewBox="0 0 1600 1000" preserveAspectRatio="none" width="100%" height="100%">
      <g fill="none" stroke="#ff183c" strokeLinecap="round" strokeLinejoin="round">
        {/* Major primary tension strands */}
        <path
          strokeWidth="3.4"
          d="M-60,90 L576,440 L805,435 L992,240 L1660,30
             M-60,520 L576,440 L672,670 L530,1060
             M1660,570 L1024,520 L805,435 L790,-60
             M1660,950 L1024,520 L672,670 L-40,940
             M410,-50 L576,440 L1024,520 L1180,1060
             M992,240 L1024,520 M992,240 L1660,300
             M805,435 L672,670 M576,440 L992,240"
        />

        {/* Secondary cross-webbing & organic silk arcs */}
        <path
          strokeWidth="2.0"
          opacity="0.88"
          d="M140,220 Q360,300 576,440 M180,680 Q380,580 576,440
             M650,90 Q740,250 805,435 M910,70 Q960,150 992,240
             M1340,180 Q1180,350 1024,520 M1400,770 Q1210,650 1024,520
             M910,940 Q790,810 672,670 M280,880 Q480,780 672,670
             M650,320 Q805,305 930,330 M710,560 Q860,600 970,580
             M340,360 Q510,290 710,305 M900,385 Q1070,380 1280,410
             M420,620 Q650,640 880,690 M720,165 Q920,150 1220,140
             M260,460 Q360,580 440,740 M1260,320 Q1310,480 1240,680
             M60,340 Q280,390 460,430 M1120,460 Q1360,445 1580,420"
        />

        {/* Woven silk rings around Central Nexus (805,435) */}
        <polygon
          strokeWidth="2.3"
          points="768,408 830,398 854,445 822,482 764,470 748,434"
        />
        <polygon
          strokeWidth="1.5"
          opacity="0.72"
          points="722,374 855,355 900,455 846,526 724,512 695,432"
        />

        {/* Woven concentric web collars around Portal 1 (576,440) */}
        <polygon
          strokeWidth="2.9"
          points="485,358 652,340 688,446 638,546 480,534 452,432"
        />
        <polygon
          strokeWidth="1.7"
          opacity="0.78"
          points="440,316 680,296 730,452 666,586 440,570 408,426"
        />

        {/* Woven concentric web collars around Portal 2 (1024,520) */}
        <polygon
          strokeWidth="2.7"
          points="938,442 1098,452 1122,534 1078,610 944,604 916,516"
        />
        <polygon
          strokeWidth="1.6"
          opacity="0.76"
          points="898,406 1134,418 1166,542 1106,646 908,638 874,512"
        />

        {/* Woven concentric web collars around Portal 3 (992,240) */}
        <polygon
          strokeWidth="2.5"
          points="920,174 1058,180 1078,252 1038,316 922,306 900,234"
        />
        <polygon
          strokeWidth="1.5"
          opacity="0.74"
          points="884,142 1092,150 1118,258 1064,346 890,334 864,228"
        />

        {/* Woven concentric web collars around Portal 4 (672,670) */}
        <polygon
          strokeWidth="2.5"
          points="602,604 736,598 756,672 726,740 610,746 584,676"
        />
        <polygon
          strokeWidth="1.5"
          opacity="0.74"
          points="566,574 766,566 792,676 752,772 578,778 548,678"
        />
      </g>
    </svg>
  );
}

function PortalArtwork({ id, isPlaying }: { id: PortalId; isPlaying: boolean }) {
  if (id === "search") {
    return (
      <svg viewBox="0 0 100 100" width="100%" height="100%">
        <defs>
          <clipPath id="hex-search">
            <polygon points="18,14 82,6 97,52 78,94 14,88 4,46" />
          </clipPath>
          <radialGradient id="grad-search" cx="50%" cy="48%" r="55%">
            <stop offset="0%" stopColor="#fff3d6" />
            <stop offset="48%" stopColor="#ff8c42" />
            <stop offset="85%" stopColor="#e61c34" />
            <stop offset="100%" stopColor="#5a041a" />
          </radialGradient>
        </defs>
        <g clipPath="url(#hex-search)">
          <rect width="100" height="100" fill="url(#grad-search)" />
          {/* Subtle skyline stripes */}
          <path
            d="M0,62 L18,62 L18,45 L30,45 L30,58 L46,58 L46,38 L62,38 L62,55 L82,55 L82,42 L100,42 L100,100 L0,100 Z"
            fill="rgba(120,16,24,0.22)"
          />
          {/* Miles spray-paint style spider emblem */}
          <g fill="#9e0415" stroke="#c8061c" strokeWidth="1.4">
            <ellipse cx="50" cy="40" rx="6.5" ry="7.5" />
            <ellipse cx="50" cy="57" rx="9" ry="12" />
            <path
              fill="none"
              strokeWidth="4.2"
              strokeLinecap="round"
              d="M44,44 C30,30 22,22 18,36
                 M56,44 C70,30 78,22 82,36
                 M43,50 C26,44 18,48 16,64
                 M57,50 C74,44 82,48 84,64
                 M43,57 C28,58 22,68 24,84
                 M57,57 C72,58 78,68 76,84
                 M45,63 C35,70 32,78 36,90
                 M55,63 C65,70 68,78 64,90"
            />
          </g>
        </g>
        <polygon
          points="18,14 82,6 97,52 78,94 14,88 4,46"
          fill="none"
          stroke="#ff315f"
          strokeWidth="3.2"
        />
      </svg>
    );
  }

  if (id === "playlists") {
    return (
      <svg viewBox="0 0 100 100" width="100%" height="100%">
        <defs>
          <clipPath id="hex-playlists">
            <polygon points="14,10 86,16 96,56 76,92 18,90 5,50" />
          </clipPath>
          <linearGradient id="grad-2099" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#120636" />
            <stop offset="52%" stopColor="#2c0d68" />
            <stop offset="100%" stopColor="#091a45" />
          </linearGradient>
        </defs>
        <g clipPath="url(#hex-playlists)">
          <rect width="100" height="100" fill="url(#grad-2099)" />
          {/* Nueva York neon grid */}
          <path
            d="M0,72 L100,72 M0,84 L100,84 M20,62 L10,100 M40,62 L35,100 M60,62 L65,100 M80,62 L90,100"
            stroke="#20e4f3"
            strokeWidth="1"
            opacity="0.45"
          />
          <rect x="16" y="26" width="12" height="44" fill="#20e4f3" opacity="0.22" />
          <rect x="34" y="18" width="14" height="52" fill="#ff07e8" opacity="0.2" />
          <rect x="64" y="22" width="16" height="48" fill="#20e4f3" opacity="0.22" />
          {/* Angular Spider-2099 magenta emblem */}
          <path
            d="M22,38 L38,48 L50,34 L62,48 L78,38 L68,58 L56,54 L50,74 L44,54 L32,58 Z"
            fill="none"
            stroke="#ff07e8"
            strokeWidth="4.2"
            strokeLinejoin="miter"
          />
          <path
            d="M36,42 L50,30 L64,42"
            fill="none"
            stroke="#20e4f3"
            strokeWidth="2.2"
          />
        </g>
        <polygon
          points="14,10 86,16 96,56 76,92 18,90 5,50"
          fill="none"
          stroke="#ff07e8"
          strokeWidth="3.2"
        />
      </svg>
    );
  }

  if (id === "lyrics") {
    return (
      <svg viewBox="0 0 100 100" width="100%" height="100%">
        <defs>
          <clipPath id="hex-lyrics">
            <polygon points="22,8 84,12 96,54 74,94 16,86 6,42" />
          </clipPath>
          <radialGradient id="grad-lyrics" cx="50%" cy="50%" r="58%">
            <stop offset="0%" stopColor="#fff799" />
            <stop offset="55%" stopColor="#ffbe0b" />
            <stop offset="100%" stopColor="#ff5400" />
          </radialGradient>
        </defs>
        <g clipPath="url(#hex-lyrics)">
          <rect width="100" height="100" fill="url(#grad-lyrics)" />
          {/* Comic starburst rays */}
          <path
            d="M50,50 L20,0 L35,0 Z M50,50 L70,0 L86,0 Z M50,50 L100,32 L100,48 Z M50,50 L100,78 L86,95 Z M50,50 L14,95 L0,82 Z M50,50 L0,36 L0,20 Z"
            fill="rgba(255,24,60,0.22)"
          />
          {/* Soundwave + lyric bars */}
          <g stroke="#140636" strokeWidth="4.5" strokeLinecap="round">
            <line x1="28" y1={isPlaying ? "38" : "44"} x2="28" y2={isPlaying ? "64" : "58"} />
            <line x1="39" y1={isPlaying ? "26" : "34"} x2="39" y2={isPlaying ? "76" : "68"} />
            <line x1="50" y1="22" x2="50" y2="80" stroke="#e61c34" />
            <line x1="61" y1={isPlaying ? "28" : "36"} x2="61" y2={isPlaying ? "74" : "66"} />
            <line x1="72" y1={isPlaying ? "38" : "44"} x2="72" y2={isPlaying ? "64" : "58"} />
          </g>
        </g>
        <polygon
          points="22,8 84,12 96,54 74,94 16,86 6,42"
          fill="none"
          stroke="#ffed38"
          strokeWidth="3.2"
        />
      </svg>
    );
  }

  // settings / Netease Link (Gwen Earth-65 palette)
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%">
      <defs>
        <clipPath id="hex-settings">
          <polygon points="16,12 80,6 95,48 80,90 22,94 6,54" />
        </clipPath>
        <radialGradient id="grad-gwen" cx="50%" cy="45%" r="58%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="46%" stopColor="#ff9ce6" />
          <stop offset="85%" stopColor="#ff1fa8" />
          <stop offset="100%" stopColor="#42064d" />
        </radialGradient>
      </defs>
      <g clipPath="url(#hex-settings)">
        <rect width="100" height="100" fill="url(#grad-gwen)" />
        {/* Gwen-style sleek spider emblem */}
        <g fill="#ff07a8" stroke="#190533" strokeWidth="1.5">
          <circle cx="50" cy="40" r="6" />
          <ellipse cx="50" cy="56" rx="7.5" ry="11" />
          <path
            fill="none"
            stroke="#d9027d"
            strokeWidth="3.8"
            strokeLinecap="round"
            d="M44,44 L24,28 M56,44 L76,28 M43,51 L20,52 M57,51 L80,52 M44,58 L24,74 M56,58 L76,74 M46,64 L36,84 M54,64 L64,84"
          />
        </g>
      </g>
      <polygon
        points="16,12 80,6 95,48 80,90 22,94 6,54"
        fill="none"
        stroke="#20e4f3"
        strokeWidth="3.2"
      />
    </svg>
  );
}

export interface SpiderVerseWebProps {
  focusedPortal: PortalId | null;
  setFocusedPortal: (p: PortalId | null) => void;
  // Secret 6-click easter egg
  onSecretLetterClick: () => void;
  secretClickCount: number;
  // Search
  keyword: string;
  setKeyword: (val: string) => void;
  songs: SongItem[];
  isSearching: boolean;
  onSearch: (overrideKeyword?: string) => void;
  // Playlists
  profile: LoginProfile | null;
  playlists: PlaylistItem[];
  playlistTracks: SongItem[];
  activePlaylistId: number | null;
  setActivePlaylistId: (id: number | null) => void;
  onSelectPlaylist: (id: number) => void;
  // Player & Playback
  selectedSong: SongItem | null;
  playableInfo: PlayableSongResult | null;
  audioStatus: "idle" | "loading" | "ready" | "error";
  audioError: string;
  usingProxy: boolean;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  quality: "auto" | "exhigh" | "higher" | "standard";
  setQuality: (q: "auto" | "exhigh" | "higher" | "standard") => void;
  onSelectSong: (song: SongItem) => void;
  onTogglePlay: () => void;
  onSeek: (e: React.MouseEvent<HTMLDivElement>) => void;
  onSwitchToProxy: () => void;
  // Lyrics & AI
  parsedLyrics: LyricLine[];
  translatedLyrics: LyricLine[];
  nativeRomalrc: LyricLine[];
  kongerLyrics: string[];
  activeLineIndex: number;
  isGenerating: boolean;
  generationMode: "konger" | "romaji";
  setGenerationMode: (m: "konger" | "romaji") => void;
  clearKonger: () => void;
  onGenerateKonger: () => void;
  onLyricClick: (time: number) => void;
  lyricsScrollRef: React.RefObject<HTMLDivElement | null>;
  // Login & Settings
  qrImg: string;
  qrStatus: string;
  onStartQrLogin: () => void;
  onLogout: () => void;
  deepSeekKey: string;
  onSaveDeepSeekKey: (key: string) => void;
}

function formatTime(sec: number) {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function SpiderVerseWeb(props: SpiderVerseWebProps) {
  const {
    focusedPortal,
    setFocusedPortal,
    onSecretLetterClick,
    secretClickCount,
    keyword,
    setKeyword,
    songs,
    isSearching,
    onSearch,
    profile,
    playlists,
    playlistTracks,
    activePlaylistId,
    setActivePlaylistId,
    onSelectPlaylist,
    selectedSong,
    playableInfo,
    audioStatus,
    audioError,
    usingProxy,
    isPlaying,
    currentTime,
    duration,
    quality,
    setQuality,
    onSelectSong,
    onTogglePlay,
    onSeek,
    onSwitchToProxy,
    parsedLyrics,
    translatedLyrics,
    nativeRomalrc,
    kongerLyrics,
    activeLineIndex,
    isGenerating,
    generationMode,
    setGenerationMode,
    clearKonger,
    onGenerateKonger,
    onLyricClick,
    lyricsScrollRef,
    qrImg,
    qrStatus,
    onStartQrLogin,
    onLogout,
    deepSeekKey,
    onSaveDeepSeekKey,
  } = props;

  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1.06);
  const [isDragging, setIsDragging] = useState(false);
  const [crtEnabled, setCrtEnabled] = useState(true);
  const [keyDraft, setKeyDraft] = useState(deepSeekKey);
  const [keySavedToast, setKeySavedToast] = useState(false);

  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const didDragMoveRef = useRef(false);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (focusedPortal) return;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    didDragMoveRef.current = false;
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current || focusedPortal) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    if (Math.hypot(dx, dy) > 6) {
      didDragMoveRef.current = true;
    }
    const maxPan = 240;
    const nx = Math.max(-maxPan, Math.min(maxPan, dragStartRef.current.panX + dx));
    const ny = Math.max(-maxPan, Math.min(maxPan, dragStartRef.current.panY + dy));
    setPan({ x: nx, y: ny });
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
    setIsDragging(false);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (focusedPortal) return;
    const delta = e.deltaY > 0 ? -0.08 : 0.08;
    setZoom((z) => Math.max(0.76, Math.min(1.85, Number((z + delta).toFixed(2)))));
  };

  const handlePortalClick = (id: PortalId) => {
    if (didDragMoveRef.current) return;
    setFocusedPortal(id);
    if (id === "settings" && !profile && !qrImg) {
      onStartQrLogin();
    }
  };

  const cyclePortal = (dir: -1 | 1) => {
    if (!focusedPortal) return;
    const idx = PORTALS.findIndex((p) => p.id === focusedPortal);
    const next = PORTALS[(idx + dir + PORTALS.length) % PORTALS.length];
    setFocusedPortal(next.id);
    if (next.id === "settings" && !profile && !qrImg) {
      onStartQrLogin();
    }
  };

  const activeMeta = PORTALS.find((p) => p.id === focusedPortal) || null;

  // Compute map transform: when focused on a portal, fly smoothly toward it!
  let mapTransformStyle: string;
  if (activeMeta) {
    const offsetX = (50 - activeMeta.xPct) * 0.72;
    const offsetY = (50 - activeMeta.yPct) * 0.72;
    mapTransformStyle = `translate(${offsetX}%, ${offsetY}%) scale(1.85)`;
  } else {
    mapTransformStyle = `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`;
  }

  const findTranslation = (time: number): string => {
    if (translatedLyrics.length === 0) return "";
    let best = "";
    let minDiff = 1.6;
    for (const line of translatedLyrics) {
      const diff = Math.abs(line.time - time);
      if (diff < minDiff) {
        minDiff = diff;
        best = line.text;
      }
    }
    return best;
  };

  const progressPct =
    duration > 0 && Number.isFinite(currentTime)
      ? Math.min(100, Math.max(0, (currentTime / duration) * 100))
      : 0;

  return (
    <div className={styles.stage}>
      {/* Layer 1: Cosmic Violet Nebula */}
      <div className={styles.nebulaLayer} />

      {/* Layer 2: Far Parallax Web */}
      <div
        className={styles.parallaxFar}
        style={{
          transform: `translate(${pan.x * 0.36}px, ${pan.y * 0.36}px) scale(${
            1.28 + (zoom - 1) * 0.25
          }) rotate(6deg)`,
        }}
      >
        <SpiderWebSvg />
      </div>

      {/* Layer 3: Interactive Pan/Zoom Crimson Web Map + Hexagonal Portals */}
      <div
        className={`${styles.mapViewport} ${
          isDragging ? styles.mapViewportDragging : ""
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
      >
        <div
          className={`${styles.mapTransform} ${
            isDragging ? styles.mapTransformInstant : ""
          }`}
          style={{ transform: mapTransformStyle }}
        >
          <div className={styles.mapFloat}>
            <div className={`${styles.webLayer} ${styles.webShadow}`}>
              <SpiderWebSvg />
            </div>
            <div className={`${styles.webLayer} ${styles.webBloom}`}>
              <SpiderWebSvg />
            </div>
            <div className={`${styles.webLayer} ${styles.webCrisp}`}>
              <SpiderWebSvg />
            </div>

            {PORTALS.map((portal) => (
              <div
                key={portal.id}
                role="button"
                tabIndex={0}
                className={`${styles.portalNode} ${
                  focusedPortal === portal.id ? styles.portalNodeActive : ""
                }`}
                style={{
                  left: `${portal.xPct}%`,
                  top: `${portal.yPct}%`,
                }}
                onClick={() => handlePortalClick(portal.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handlePortalClick(portal.id);
                  }
                }}
              >
                <div
                  className={`${styles.portalHexWrap} ${
                    portal.id === "lyrics" && isPlaying
                      ? styles.portalPulsePlaying
                      : ""
                  }`}
                  style={{
                    width: `clamp(${Math.round(portal.size * 0.62)}px, ${
                      portal.size / 11.5
                    }vw, ${portal.size}px)`,
                    height: `clamp(${Math.round(portal.size * 0.62)}px, ${
                      portal.size / 11.5
                    }vw, ${portal.size}px)`,
                  }}
                >
                  <div
                    className={styles.portalGlowRing}
                    style={{ background: portal.glowColor }}
                  />
                  <PortalArtwork id={portal.id} isPlaying={isPlaying} />
                </div>

                <div className={styles.portalLabelTag}>
                  <span className={styles.portalEarthCode}>{portal.earth}</span>
                  <span className={styles.portalSubTitle}>
                    {portal.location} · {portal.zhLabel}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Layer 4: Post-processing Vignette & CRT Scanlines */}
      <div className={styles.vignetteOverlay} />
      {crtEnabled && <div className={styles.scanlineOverlay} />}

      {/* Top-Left Corner Web-Anchored HUD Button (Reset / CRT FX) */}
      <div className={styles.topLeftCorner}>
        <svg className={styles.cornerWebSvg} viewBox="0 0 150 110" preserveAspectRatio="none">
          <path
            d="M0,18 L140,0 M18,0 L0,104 M0,56 L92,0 M36,36 L112,20 M16,66 L64,46"
            fill="none"
            stroke="#ff07e8"
            strokeWidth="3.2"
          />
        </svg>
        <button
          type="button"
          className={styles.topLeftBtn}
          title={crtEnabled ? "重置视角 / 切换扫描线效果" : "开启扫描线效果"}
          onClick={() => {
            if (focusedPortal) {
              setFocusedPortal(null);
            } else {
              setPan({ x: 0, y: 0 });
              setZoom(1.06);
              setCrtEnabled((v) => !v);
            }
          }}
        >
          <span className={styles.chromaticIcon}>
            {focusedPortal ? "↺" : crtEnabled ? "◈" : "◇"}
          </span>
        </button>
      </div>

      {/* Top-Right Corner Web-Anchored Banner (Netease Login / Profile) */}
      <div className={styles.topRightCorner}>
        <svg className={styles.cornerWebSvg} viewBox="0 0 340 120" preserveAspectRatio="none">
          <path
            d="M120,0 L340,78 M235,0 L340,115 M160,12 L340,34 M270,0 L240,62 M298,42 L340,22"
            fill="none"
            stroke="#ff07e8"
            strokeWidth="3.4"
          />
        </svg>
        <button
          type="button"
          className={styles.topRightBtn}
          onClick={() => {
            setFocusedPortal("settings");
            if (!profile && !qrImg) onStartQrLogin();
          }}
        >
          {profile && <span className={styles.liveDot} />}
          <span className={styles.topRightLabel}>
            {profile ? profile.nickname : "NETEASE LOGIN"}
          </span>
        </button>
      </div>

      {/* Persistent Floating Mini-Player whenever a song is loaded */}
      {selectedSong && (
        <div className={styles.miniPlayer}>
          <div className={styles.miniTopRow}>
            {selectedSong.al?.picUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={selectedSong.al.picUrl}
                alt={selectedSong.name}
                className={styles.miniCover}
              />
            )}
            <div className={styles.miniSongInfo}>
              <div className={styles.miniSongTitle}>{selectedSong.name}</div>
              <div className={styles.miniSongSub}>
                <span>
                  {selectedSong.ar?.map((a) => a.name).join(" / ") || "Unknown"}
                </span>
                {audioStatus === "loading" && (
                  <span className={styles.statusPill}>解析播放源...</span>
                )}
                {audioStatus === "ready" && playableInfo?.isTrial && (
                  <span className={`${styles.statusPill} ${styles.statusPillWarn}`}>
                    VIP 试听片段 ({Math.round((playableInfo.trialEnd || 30) - (playableInfo.trialStart || 0))}s)
                  </span>
                )}
                {audioStatus === "ready" && !playableInfo?.isTrial && playableInfo?.br ? (
                  <span className={styles.statusPill}>
                    {Math.round(playableInfo.br / 1000)}kbps
                    {usingProxy ? " · 代理通道" : " · 完整版"}
                  </span>
                ) : null}
                {audioStatus === "error" && (
                  <span className={`${styles.statusPill} ${styles.statusPillErr}`}>
                    {audioError || "播放失败"}
                  </span>
                )}
              </div>
            </div>

            {audioStatus === "error" && playableInfo?.proxyUrl && !usingProxy && (
              <button
                type="button"
                className={styles.cyberBtnSecondary}
                onClick={onSwitchToProxy}
              >
                切代理播放
              </button>
            )}

            <button
              type="button"
              className={styles.cyberBtnSecondary}
              onClick={() =>
                setFocusedPortal(focusedPortal === "lyrics" ? null : "lyrics")
              }
            >
              {focusedPortal === "lyrics" ? "回蛛网" : "歌词 / 空耳"}
            </button>
          </div>

          <div className={styles.miniControls}>
            <button
              type="button"
              className={styles.playBtnCyber}
              onClick={onTogglePlay}
              disabled={audioStatus !== "ready"}
              title={isPlaying ? "暂停" : "播放"}
            >
              {isPlaying ? "❚❚" : "▶"}
            </button>
            <div className={styles.progressWrap}>
              <span>{formatTime(currentTime)}</span>
              <div className={styles.progressTrack} onClick={onSeek}>
                <div
                  className={styles.progressBarFill}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <span>{formatTime(duration)}</span>
            </div>
          </div>
        </div>
      )}

      {/* Bottom-Center Spider-Verse Emblem (Secret 6-click on letter "S") */}
      <div className={styles.bottomBrand}>
        <div className={styles.brandTitle}>
          <span
            className={`${styles.secretLetter} ${
              secretClickCount >= 4 ? styles.secretLetterArmed : ""
            }`}
            onClick={onSecretLetterClick}
          >
            S
          </span>
          PIDER-MAN.CV
        </div>
        <div className={styles.brandSubtitle}>BEYOND THE LYRICS-VERSE</div>
        <div className={styles.mapHint}>
          DRAG TO PAN · SCROLL TO ZOOM · CLICK ANY PORTAL TO ENTER
        </div>
      </div>

      {/* Focused Portal Panel Overlay */}
      {focusedPortal && activeMeta && (
        <div
          className={styles.portalBackdrop}
          onClick={(e) => {
            if (e.target === e.currentTarget) setFocusedPortal(null);
          }}
        >
          <button
            type="button"
            className={`${styles.navArrow} ${styles.navArrowLeft}`}
            aria-label="Previous portal"
            onClick={() => cyclePortal(-1)}
          >
            ‹
          </button>

          <div className={styles.portalFrame}>
            <div className={styles.earthTag3D}>
              <span className={styles.earthTagTitle}>{activeMeta.earth}</span>
              <span className={styles.earthTagLoc}>
                {activeMeta.location} · {activeMeta.zhLabel}
              </span>
            </div>

            <button
              type="button"
              className={styles.closePortalBtn}
              aria-label="Close portal"
              onClick={() => setFocusedPortal(null)}
            >
              ×
            </button>

            <div className={styles.portalBody}>
              {/* EARTH-1610: TRACK SEARCH */}
              {focusedPortal === "search" && (
                <>
                  <div className={styles.cyberSearchRow}>
                    <input
                      type="text"
                      className={styles.cyberInput}
                      placeholder="搜索日语歌曲、动漫 OP/ED、歌手..."
                      value={keyword}
                      onChange={(e) => setKeyword(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && onSearch()}
                    />
                    <button
                      type="button"
                      className={styles.cyberBtn}
                      onClick={() => onSearch()}
                      disabled={isSearching}
                    >
                      {isSearching ? "检索中..." : "搜索"}
                    </button>
                  </div>

                  <div className={styles.quickChips}>
                    {QUICK_SEARCH_TAGS.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        className={styles.chip}
                        onClick={() => {
                          setKeyword(tag);
                          onSearch(tag);
                        }}
                      >
                        # {tag}
                      </button>
                    ))}
                  </div>

                  {songs.length === 0 ? (
                    <div className={styles.emptyNotice}>
                      输入歌名或点击上方推荐标签，即可直接检索网易云日语曲库并播放。
                      <br />
                      点击任意歌曲会自动播放并进入 EARTH-616B 歌词与 AI 空耳舞台！
                    </div>
                  ) : (
                    <div className={styles.trackGrid}>
                      {songs.map((song) => (
                        <div
                          key={song.id}
                          className={`${styles.trackCard} ${
                            selectedSong?.id === song.id
                              ? styles.trackCardPlaying
                              : ""
                          }`}
                          onClick={() => {
                            onSelectSong(song);
                            setFocusedPortal("lyrics");
                          }}
                        >
                          {song.al?.picUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={song.al.picUrl}
                              alt={song.name}
                              className={styles.trackCover}
                            />
                          )}
                          <div className={styles.trackMeta}>
                            <div className={styles.trackTitle}>{song.name}</div>
                            <div className={styles.trackArtist}>
                              {song.ar?.map((a) => a.name).join(" / ")}
                            </div>
                            <div className={styles.badgeRow}>
                              {song.fee === 1 ? (
                                <span className={styles.badgeVip}>VIP</span>
                              ) : (
                                <span className={styles.badgeFree}>FREE</span>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {/* EARTH-928: MY PLAYLISTS */}
              {focusedPortal === "playlists" && (
                <>
                  {!profile ? (
                    <div className={styles.emptyNotice}>
                      还没有连接你的网易云账号。
                      <br />
                      <button
                        type="button"
                        className={styles.cyberBtn}
                        style={{ marginTop: 14 }}
                        onClick={() => {
                          setFocusedPortal("settings");
                          if (!qrImg) onStartQrLogin();
                        }}
                      >
                        前往 EARTH-65 扫码登录
                      </button>
                    </div>
                  ) : activePlaylistId ? (
                    <>
                      <div>
                        <button
                          type="button"
                          className={styles.cyberBtnSecondary}
                          onClick={() => setActivePlaylistId(null)}
                        >
                          ← 返回全部歌单
                        </button>
                      </div>
                      <div className={styles.trackGrid}>
                        {playlistTracks.map((song) => (
                          <div
                            key={song.id}
                            className={`${styles.trackCard} ${
                              selectedSong?.id === song.id
                                ? styles.trackCardPlaying
                                : ""
                            }`}
                            onClick={() => {
                              onSelectSong(song);
                              setFocusedPortal("lyrics");
                            }}
                          >
                            {song.al?.picUrl && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={song.al.picUrl}
                                alt={song.name}
                                className={styles.trackCover}
                              />
                            )}
                            <div className={styles.trackMeta}>
                              <div className={styles.trackTitle}>{song.name}</div>
                              <div className={styles.trackArtist}>
                                {song.ar?.map((a) => a.name).join(" / ")}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className={styles.trackGrid}>
                      {playlists.map((pl) => (
                        <div
                          key={pl.id}
                          className={styles.trackCard}
                          onClick={() => onSelectPlaylist(pl.id)}
                        >
                          {pl.coverImgUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={pl.coverImgUrl}
                              alt={pl.name}
                              className={styles.trackCover}
                            />
                          )}
                          <div className={styles.trackMeta}>
                            <div className={styles.trackTitle}>{pl.name}</div>
                            <div className={styles.trackArtist}>
                              {pl.trackCount} 首曲目
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {/* EARTH-616B: LYRICS & AI KONGER STAGE */}
              {focusedPortal === "lyrics" && (
                <>
                  {!selectedSong ? (
                    <div className={styles.emptyNotice}>
                      当前还没有播放曲目。
                      <br />
                      <button
                        type="button"
                        className={styles.cyberBtn}
                        style={{ marginTop: 14 }}
                        onClick={() => setFocusedPortal("search")}
                      >
                        前往 EARTH-1610 选一首歌
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className={styles.lyricsTopBar}>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 17 }}>
                            {selectedSong.name}
                          </div>
                          <div style={{ fontSize: 12, color: "#96e0f7" }}>
                            {selectedSong.ar?.map((a) => a.name).join(" / ")}
                          </div>
                        </div>

                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className={`${styles.cyberBtnSecondary} ${
                              generationMode === "konger"
                                ? styles.cyberBtnActive
                                : ""
                            }`}
                            onClick={() => {
                              setGenerationMode("konger");
                              clearKonger();
                            }}
                          >
                            中文空耳
                          </button>
                          <button
                            type="button"
                            className={`${styles.cyberBtnSecondary} ${
                              generationMode === "romaji"
                                ? styles.cyberBtnActive
                                : ""
                            }`}
                            onClick={() => {
                              setGenerationMode("romaji");
                              clearKonger();
                            }}
                          >
                            罗马音
                          </button>
                          <button
                            type="button"
                            className={styles.cyberBtn}
                            disabled={isGenerating || parsedLyrics.length === 0}
                            onClick={onGenerateKonger}
                          >
                            {isGenerating
                              ? "AI 生成中..."
                              : generationMode === "romaji" &&
                                nativeRomalrc.length > 0
                              ? "显示自带罗马音"
                              : "DeepSeek AI 生成 ✨"}
                          </button>
                        </div>
                      </div>

                      {playableInfo?.reason && (
                        <div
                          style={{
                            fontSize: 12,
                            padding: "8px 12px",
                            border: "1px solid rgba(255,237,56,0.5)",
                            background: "rgba(255,237,56,0.08)",
                            color: "#ffed38",
                          }}
                        >
                          ⚡ {playableInfo.reason}
                        </div>
                      )}

                      <div className={styles.lyricsScrollBox} ref={lyricsScrollRef}>
                        {parsedLyrics.length === 0 ? (
                          <div className={styles.emptyNotice}>
                            暂无滚动歌词（纯音乐或网易云未收录歌词）
                          </div>
                        ) : (
                          parsedLyrics.map((line, idx) => {
                            const trans = findTranslation(line.time);
                            return (
                              <div
                                key={`${line.time}-${idx}`}
                                className={`${styles.spiderLyricLine} ${
                                  idx === activeLineIndex
                                    ? styles.spiderLyricLineActive
                                    : ""
                                }`}
                                onClick={() => onLyricClick(line.time)}
                              >
                                <div className={styles.spiderOriginalText}>
                                  {line.text}
                                </div>
                                {kongerLyrics[idx] && (
                                  <div className={styles.spiderKongerText}>
                                    {kongerLyrics[idx]}
                                  </div>
                                )}
                                {trans && (
                                  <div className={styles.spiderTransText}>
                                    {trans}
                                  </div>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    </>
                  )}
                </>
              )}

              {/* EARTH-65: NETEASE LINK & SETTINGS */}
              {focusedPortal === "settings" && (
                <div className={styles.settingsGrid}>
                  <div className={styles.settingsCard}>
                    <div className={styles.settingsTitle}>
                      网易云账号连接 (QR Login)
                    </div>
                    {profile ? (
                      <>
                        <div className={styles.profileRow}>
                          {profile.avatarUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={profile.avatarUrl}
                              alt={profile.nickname}
                              className={styles.profileAvatar}
                            />
                          )}
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 16 }}>
                              {profile.nickname}
                            </div>
                            <div style={{ fontSize: 12, color: "#96e0f7" }}>
                              UID: {profile.userId} ·{" "}
                              {profile.vipType && profile.vipType > 0
                                ? "黑胶 VIP 已激活"
                                : "普通账号（免费曲完整播放）"}
                            </div>
                          </div>
                        </div>
                        <div style={{ display: "flex", gap: 10 }}>
                          <button
                            type="button"
                            className={styles.cyberBtn}
                            onClick={() => setFocusedPortal("playlists")}
                          >
                            查看我的歌单
                          </button>
                          <button
                            type="button"
                            className={styles.cyberBtnSecondary}
                            onClick={onLogout}
                          >
                            退出登录
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className={styles.qrBox}>
                        {qrImg ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={qrImg} alt="Netease QR" className={styles.qrImg} />
                        ) : (
                          <div style={{ fontSize: 13, color: "#96e0f7" }}>
                            点击下方按钮生成网易云 App 扫码二维码
                          </div>
                        )}
                        <div style={{ fontSize: 13, color: "#ffed38" }}>
                          {qrStatus || "使用网易云音乐 App 扫码登录"}
                        </div>
                        <button
                          type="button"
                          className={styles.cyberBtn}
                          onClick={onStartQrLogin}
                        >
                          {qrImg ? "刷新二维码" : "生成登录二维码"}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className={styles.settingsCard}>
                    <div className={styles.settingsTitle}>播放音质 & AI 配置</div>
                    <div>
                      <div style={{ fontSize: 12, color: "#96e0f7", marginBottom: 6 }}>
                        优先音质（自动降级保证可播）
                      </div>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {(
                          [
                            ["auto", "自动最佳"],
                            ["standard", "标准稳定"],
                            ["higher", "较高"],
                            ["exhigh", "极高"],
                          ] as const
                        ).map(([val, label]) => (
                          <button
                            key={val}
                            type="button"
                            className={`${styles.cyberBtnSecondary} ${
                              quality === val ? styles.cyberBtnActive : ""
                            }`}
                            onClick={() => setQuality(val)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div style={{ fontSize: 12, color: "#96e0f7", marginBottom: 6 }}>
                        DeepSeek API Key（选填，仅保存在你本地浏览器，用于 AI 空耳）
                      </div>
                      <div style={{ display: "flex", gap: 8 }}>
                        <input
                          type="password"
                          className={styles.cyberInput}
                          placeholder="sk-..."
                          value={keyDraft}
                          onChange={(e) => setKeyDraft(e.target.value)}
                          style={{ padding: "8px 12px", fontSize: 13 }}
                        />
                        <button
                          type="button"
                          className={styles.cyberBtnSecondary}
                          onClick={() => {
                            onSaveDeepSeekKey(keyDraft);
                            setKeySavedToast(true);
                            setTimeout(() => setKeySavedToast(false), 1800);
                          }}
                        >
                          {keySavedToast ? "已保存 ✓" : "保存"}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            className={`${styles.navArrow} ${styles.navArrowRight}`}
            aria-label="Next portal"
            onClick={() => cyclePortal(1)}
          >
            ›
          </button>
        </div>
      )}
    </div>
  );
}
