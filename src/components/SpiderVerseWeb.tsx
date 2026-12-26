"use client";

import React, { useState, useRef, useMemo } from "react";
import styles from "./SpiderVerseWeb.module.css";
import type {
  LoginProfile,
  PlaylistItem,
  PlayableSongResult,
  SongItem,
} from "@/utils/api";
import type { LyricLine } from "@/utils/lrcParser";
import { isMetadataLyricLine } from "@/utils/jpPhonetics";
import type { KtvFavoriteItem } from "@/utils/ktvFavorites";
import SingAlongText from "./SingAlongText";
import SingAlongEditor from "./SingAlongEditor";

export type PortalId = "search" | "playlists" | "lyrics" | "settings";

interface PortalMeta {
  id: PortalId;
  earth: string;
  heroName: string;
  location: string;
  zhLabel: string;
  imageSrc: string;
  // Center on 1600x1000 coordinate system (matches spideytracker.net composition!)
  cx: number;
  cy: number;
  xPct: number;
  yPct: number;
  rx: number;
  ry: number;
  size: number;
  rimColor: string;
  portalBgStart: string;
  portalBgMid: string;
  portalBgEnd: string;
  glowColor: string;
  clipPoly: string; // normalized 0..100 polygon matching spideytracker.net irregular hexagons
}

const PORTALS: PortalMeta[] = [
  {
    id: "search",
    earth: "EARTH-199999",
    heroName: "TOM HOLLAND",
    location: "TRACK SEARCH",
    zhLabel: "搜歌",
    imageSrc: "/spiderman/tom_masked.png",
    cx: 565,
    cy: 455,
    xPct: 35.3,
    yPct: 45.5,
    rx: 102,
    ry: 96,
    size: 184,
    rimColor: "#ff3b2f",
    portalBgStart: "#fff1c9",
    portalBgMid: "#ff7a29",
    portalBgEnd: "#8a0c28",
    glowColor:
      "radial-gradient(circle, rgba(255,122,41,0.92) 0%, rgba(255,24,60,0.48) 55%, transparent 76%)",
    clipPoly: "18,9 81,5 97,46 80,93 17,90 4,48",
  },
  {
    id: "playlists",
    earth: "EARTH-96283",
    heroName: "TOBEY MAGUIRE",
    location: "MY PLAYLISTS",
    zhLabel: "歌单",
    imageSrc: "/spiderman/tobey_masked.png",
    cx: 1052,
    cy: 530,
    xPct: 65.75,
    yPct: 53.0,
    rx: 88,
    ry: 84,
    size: 164,
    rimColor: "#ff07e8",
    portalBgStart: "#3b1578",
    portalBgMid: "#1b0b4a",
    portalBgEnd: "#071f4d",
    glowColor:
      "radial-gradient(circle, rgba(255,7,232,0.88) 0%, rgba(32,228,243,0.48) 56%, transparent 76%)",
    clipPoly: "15,11 85,7 96,50 77,92 19,93 4,52",
  },
  {
    id: "lyrics",
    earth: "EARTH-120703",
    heroName: "ANDREW GARFIELD",
    location: "LYRICS & AI",
    zhLabel: "歌词/空耳",
    imageSrc: "/spiderman/andrew_masked.png",
    cx: 1018,
    cy: 215,
    xPct: 63.6,
    yPct: 21.5,
    rx: 78,
    ry: 74,
    size: 148,
    rimColor: "#ffbe0b",
    portalBgStart: "#fff59e",
    portalBgMid: "#ffaa00",
    portalBgEnd: "#c91c22",
    glowColor:
      "radial-gradient(circle, rgba(255,190,11,0.94) 0%, rgba(255,48,36,0.48) 56%, transparent 76%)",
    clipPoly: "20,8 83,11 96,52 76,92 16,88 5,44",
  },
  {
    id: "settings",
    earth: "NO WAY HOME",
    heroName: "THREE SPIDER-MEN",
    location: "NETEASE LINK",
    zhLabel: "登录/设置",
    imageSrc: "/spiderman/trio_masked.png",
    cx: 655,
    cy: 715,
    xPct: 40.9,
    yPct: 71.5,
    rx: 86,
    ry: 72,
    size: 158,
    rimColor: "#20e4f3",
    portalBgStart: "#ffd6f5",
    portalBgMid: "#ff2ea6",
    portalBgEnd: "#250b66",
    glowColor:
      "radial-gradient(circle, rgba(255,46,180,0.9) 0%, rgba(32,228,243,0.48) 58%, transparent 78%)",
    clipPoly: "14,13 84,8 97,49 82,90 18,92 3,52",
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

// Mathematically clean, organic scalloped spider-web generator inspired 1:1 by spideytracker.net:
// - One clean central cobweb hub with organic radial spokes & concave catenary silk rings
// - Dedicated concentric cobweb collars wrapping around each hexagonal portal with zero lines crossing over portals
// - Flared crimson silk joint gussets at intersections (authentic Spider-Verse graphic look!)
function buildSpideyTrackerWebGeometry() {
  const mainCenter = { x: 830, y: 428 };
  const spokeAnglesDeg = [
    -158, -124, -88, -50, -14, 22, 56, 94, 132, 168,
  ];
  const spokesPath: string[] = [];
  const ringsPath: string[] = [];
  const jointsPath: string[] = [];

  const ptAt = (cx: number, cy: number, deg: number, r: number) => {
    const rad = (deg * Math.PI) / 180;
    return { x: cx + Math.cos(rad) * r, y: cy + Math.sin(rad) * r };
  };

  // Helper: concave catenary arc between p1 and p2 bowing gently toward (cx, cy)
  const sagArc = (
    p1: { x: number; y: number },
    p2: { x: number; y: number },
    cx: number,
    cy: number,
    sag = 0.11
  ) => {
    const mx = (p1.x + p2.x) / 2;
    const my = (p1.y + p2.y) / 2;
    const qx = mx + (cx - mx) * sag;
    const qy = my + (cy - my) * sag;
    return `M${p1.x.toFixed(1)},${p1.y.toFixed(1)} Q${qx.toFixed(1)},${qy.toFixed(
      1
    )} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  };

  // Helper: small flared triangular silk gusset at a hub vertex
  const addGusset = (
    p: { x: number; y: number },
    dir1: { x: number; y: number },
    dir2: { x: number; y: number },
    len = 13
  ) => {
    const u1 = Math.hypot(dir1.x - p.x, dir1.y - p.y) || 1;
    const u2 = Math.hypot(dir2.x - p.x, dir2.y - p.y) || 1;
    const a = {
      x: p.x + ((dir1.x - p.x) / u1) * len,
      y: p.y + ((dir1.y - p.y) / u1) * len,
    };
    const b = {
      x: p.x + ((dir2.x - p.x) / u2) * len,
      y: p.y + ((dir2.y - p.y) / u2) * len,
    };
    jointsPath.push(
      `M${p.x.toFixed(1)},${p.y.toFixed(1)} L${a.x.toFixed(1)},${a.y.toFixed(
        1
      )} Q${p.x.toFixed(1)},${p.y.toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(
        1
      )} Z`
    );
  };

  // 1. Clean global radial cobweb centered at (830, 428) — exact spideytracker.net sweeping geometry
  const maxR = 1150;
  for (const deg of spokeAnglesDeg) {
    const pStart = ptAt(mainCenter.x, mainCenter.y, deg, 30);
    const pEnd = ptAt(mainCenter.x, mainCenter.y, deg, maxR);
    spokesPath.push(
      `M${pStart.x.toFixed(1)},${pStart.y.toFixed(1)} L${pEnd.x.toFixed(
        1
      )},${pEnd.y.toFixed(1)}`
    );
  }

  // Concentric organic rings around central hub (spaced generously so big purple cosmos breathes!)
  const globalRadii = [34, 62, 138, 255, 395, 555, 735, 930];
  for (let ri = 0; ri < globalRadii.length; ri++) {
    const baseR = globalRadii[ri];
    const pts = spokeAnglesDeg.map((deg, idx) => {
      // Subtle organic asymmetry per spoke (just like hand-drawn Spider-Verse web!)
      const wobble = 1 + Math.sin(idx * 2.1 + ri * 1.4) * 0.055;
      return ptAt(mainCenter.x, mainCenter.y, deg, baseR * wobble);
    });
    for (let i = 0; i < pts.length; i++) {
      const p1 = pts[i];
      const p2 = pts[(i + 1) % pts.length];
      ringsPath.push(sagArc(p1, p2, mainCenter.x, mainCenter.y, ri < 2 ? 0.06 : 0.12));
      if (ri === 0 || ri === 2) {
        addGusset(p1, p2, mainCenter, ri === 0 ? 7 : 10);
      }
    }
  }

  // 2. Dedicated clean concentric cobweb collars wrapping EACH hexagonal portal!
  const portalCollars: string[] = [];
  const portalSpokes: string[] = [];
  const portalGussets: string[] = [];

  for (const portal of PORTALS) {
    // Parse portal's 6 irregular hexagon vertices into 1600x1000 space
    const verts = portal.clipPoly.split(" ").map((pair) => {
      const [px, py] = pair.split(",").map(Number);
      return {
        x: portal.cx + ((px - 50) / 50) * portal.rx,
        y: portal.cy + ((py - 50) / 50) * portal.ry,
      };
    });

    // 3 tight concentric scalloped silk rings around each portal (scales 1.07, 1.24, 1.46)
    const collarScales = [1.06, 1.23, 1.44];
    const ringPoints = collarScales.map((sc) =>
      verts.map((v) => ({
        x: portal.cx + (v.x - portal.cx) * sc,
        y: portal.cy + (v.y - portal.cy) * sc,
      }))
    );

    // Connect 6 outer radial anchor spokes starting FROM the portal rim outward (never crossing inside!)
    for (let i = 0; i < verts.length; i++) {
      const vInner = ringPoints[0][i];
      const vOuter = {
        x: portal.cx + (verts[i].x - portal.cx) * 1.92,
        y: portal.cy + (verts[i].y - portal.cy) * 1.92,
      };
      portalSpokes.push(
        `M${vInner.x.toFixed(1)},${vInner.y.toFixed(1)} L${vOuter.x.toFixed(
          1
        )},${vOuter.y.toFixed(1)}`
      );

      // Flared silk webbing right at each portal corner joint
      const prevRim = ringPoints[0][(i + verts.length - 1) % verts.length];
      const nextRim = ringPoints[0][(i + 1) % verts.length];
      const uOut = Math.hypot(vOuter.x - vInner.x, vOuter.y - vInner.y) || 1;
      const outTip = {
        x: vInner.x + ((vOuter.x - vInner.x) / uOut) * 20,
        y: vInner.y + ((vOuter.y - vInner.y) / uOut) * 20,
      };
      const uN = Math.hypot(nextRim.x - vInner.x, nextRim.y - vInner.y) || 1;
      const nTip = {
        x: vInner.x + ((nextRim.x - vInner.x) / uN) * 16,
        y: vInner.y + ((nextRim.y - vInner.y) / uN) * 16,
      };
      const uP = Math.hypot(prevRim.x - vInner.x, prevRim.y - vInner.y) || 1;
      const pTip = {
        x: vInner.x + ((prevRim.x - vInner.x) / uP) * 16,
        y: vInner.y + ((prevRim.y - vInner.y) / uP) * 16,
      };
      portalGussets.push(
        `M${vInner.x.toFixed(1)},${vInner.y.toFixed(1)} L${outTip.x.toFixed(
          1
        )},${outTip.y.toFixed(1)} Q${vInner.x.toFixed(1)},${vInner.y.toFixed(
          1
        )} ${nTip.x.toFixed(1)},${nTip.y.toFixed(1)} Z`
      );
      portalGussets.push(
        `M${vInner.x.toFixed(1)},${vInner.y.toFixed(1)} L${outTip.x.toFixed(
          1
        )},${outTip.y.toFixed(1)} Q${vInner.x.toFixed(1)},${vInner.y.toFixed(
          1
        )} ${pTip.x.toFixed(1)},${pTip.y.toFixed(1)} Z`
      );
    }

    for (let si = 0; si < ringPoints.length; si++) {
      const rp = ringPoints[si];
      for (let i = 0; i < rp.length; i++) {
        portalCollars.push(
          sagArc(rp[i], rp[(i + 1) % rp.length], portal.cx, portal.cy, si === 0 ? 0.04 : 0.1)
        );
      }
    }
  }

  return {
    spokesD: spokesPath.join(" "),
    ringsD: ringsPath.join(" "),
    jointsD: jointsPath.join(" "),
    portalSpokesD: portalSpokes.join(" "),
    portalCollarsD: portalCollars.join(" "),
    portalGussetsD: portalGussets.join(" "),
  };
}

function SpiderWebSvg({ maskPortals = true }: { maskPortals?: boolean }) {
  const geo = useMemo(() => buildSpideyTrackerWebGeometry(), []);

  return (
    <svg viewBox="0 0 1600 1000" preserveAspectRatio="none" width="100%" height="100%">
      {maskPortals && (
        <defs>
          {/* Mask out exact portal interiors so ZERO background spokes ever cut across a Spider-Man portal! */}
          <mask id="portal-cutout-mask">
            <rect width="1600" height="1000" fill="#ffffff" />
            {PORTALS.map((p) => {
              const pts = p.clipPoly
                .split(" ")
                .map((pair) => {
                  const [px, py] = pair.split(",").map(Number);
                  const x = p.cx + ((px - 50) / 50) * p.rx * 1.03;
                  const y = p.cy + ((py - 50) / 50) * p.ry * 1.03;
                  return `${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(" ");
              return <polygon key={p.id} points={pts} fill="#000000" />;
            })}
          </mask>
        </defs>
      )}

      <g mask={maskPortals ? "url(#portal-cutout-mask)" : undefined}>
        {/* Clean global cobweb spokes & concave silk rings */}
        <path
          d={geo.spokesD}
          fill="none"
          stroke="#d8112d"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d={geo.ringsD}
          fill="none"
          stroke="#c90d28"
          strokeWidth="1.9"
          strokeLinecap="round"
          opacity="0.9"
        />
        <path d={geo.jointsD} fill="#d8112d" opacity="0.88" />

        {/* Dedicated portal collars & flared Spider-Verse web anchor gussets */}
        <path
          d={geo.portalSpokesD}
          fill="none"
          stroke="#e81434"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d={geo.portalCollarsD}
          fill="none"
          stroke="#ff1e42"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <path d={geo.portalGussetsD} fill="#e81434" opacity="0.92" />
      </g>
    </svg>
  );
}

function PortalArtwork({
  portal,
  isPlaying,
}: {
  portal: PortalMeta;
  isPlaying: boolean;
}) {
  const clipId = `hex-clip-${portal.id}`;
  const gradId = `hex-bg-${portal.id}`;
  const patId = `hex-halftone-${portal.id}`;

  return (
    <div className={styles.portalArtStack}>
      <svg
        viewBox="0 0 100 100"
        width="100%"
        height="100%"
        style={{ overflow: "visible" }}
      >
        <defs>
          <clipPath id={clipId}>
            <polygon points={portal.clipPoly} />
          </clipPath>
          <radialGradient id={gradId} cx="50%" cy="46%" r="58%">
            <stop offset="0%" stopColor={portal.portalBgStart} />
            <stop offset="56%" stopColor={portal.portalBgMid} />
            <stop offset="100%" stopColor={portal.portalBgEnd} />
          </radialGradient>
          <pattern
            id={patId}
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="3" cy="3" r="1.15" fill="rgba(255,255,255,0.16)" />
          </pattern>
        </defs>

        {/* Luminous Spider-Verse comic-halftone hexagonal portal backdrop */}
        <g clipPath={`url(#${clipId})`}>
          <rect width="100" height="100" fill={`url(#${gradId})`} />
          <rect width="100" height="100" fill={`url(#${patId})`} />
          {/* Subtle comic skyline & radial speed burst inside portal */}
          <path
            d="M0,74 L14,74 L14,56 L26,56 L26,68 L42,68 L42,48 L56,48 L56,64 L74,64 L74,52 L88,52 L88,68 L100,68 L100,100 L0,100 Z"
            fill="rgba(8,2,24,0.28)"
          />
          {portal.id === "lyrics" && isPlaying && (
            <circle
              cx="50"
              cy="50"
              r="36"
              fill="none"
              stroke="#20e4f3"
              strokeWidth="2.5"
              opacity="0.7"
            />
          )}
        </g>

        {/* Outer crisp neon-crimson polygonal portal rim */}
        <polygon
          points={portal.clipPoly}
          fill="none"
          stroke={portal.rimColor}
          strokeWidth="3.4"
          strokeLinejoin="miter"
        />
        <polygon
          points={portal.clipPoly}
          fill="none"
          stroke="#ffffff"
          strokeWidth="1"
          opacity="0.6"
        />
      </svg>

      {/* 3D Pop-Out Transparent Masked Movie-Poster Spider-Man Cutout breaking out of the portal! */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={portal.imageSrc}
        alt={portal.heroName}
        className={`${styles.portalHeroCutout} ${
          portal.id === "settings" ? styles.portalHeroCutoutWide : ""
        }`}
      />
    </div>
  );
}

export interface SpiderVerseWebProps {
  focusedPortal: PortalId | null;
  setFocusedPortal: (p: PortalId | null) => void;
  onSecretLetterClick: () => void;
  secretClickCount: number;
  keyword: string;
  setKeyword: (val: string) => void;
  songs: SongItem[];
  isSearching: boolean;
  onSearch: (overrideKeyword?: string) => void;
  profile: LoginProfile | null;
  playlists: PlaylistItem[];
  playlistTracks: SongItem[];
  activePlaylistId: number | null;
  setActivePlaylistId: (id: number | null) => void;
  onSelectPlaylist: (id: number) => void;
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
  parsedLyrics: LyricLine[];
  translatedLyrics: LyricLine[];
  nativeRomalrc: LyricLine[];
  kongerLyrics: string[];
  activeLineIndex: number;
  isGenerating: boolean;
  generationMode: "konger" | "pinyin" | "romaji";
  setGenerationMode: (m: "konger" | "pinyin" | "romaji") => void;
  clearKonger: () => void;
  onGenerateKonger: () => void;
  onLyricClick: (time: number) => void;
  lyricsScrollRef: React.RefObject<HTMLDivElement | null>;
  qrImg: string;
  qrStatus: string;
  onStartQrLogin: () => void;
  onLogout: () => void;
  deepSeekKey: string;
  onSaveDeepSeekKey: (key: string) => void;
  onOpenKtvMode: () => void;
  isCurrentSongKtvFav: boolean;
  onToggleKtvFavorite: () => void;
  ktvFavorites: KtvFavoriteItem[];
  onOpenKtvFavorite: (fav: KtvFavoriteItem) => void;
  onRemoveKtvFavorite: (songId: number) => void;
  onUpdateSingAlongLine: (origIdx: number, nextValue: string) => void;
  getDefaultSingAlongLine: (origIdx: number) => string;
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
    onOpenKtvMode,
    isCurrentSongKtvFav,
    onToggleKtvFavorite,
    ktvFavorites,
    onOpenKtvFavorite,
    onRemoveKtvFavorite,
    onUpdateSingAlongLine,
    getDefaultSingAlongLine,
  } = props;

  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1.04);
  const [isDragging, setIsDragging] = useState(false);
  const [crtEnabled, setCrtEnabled] = useState(true);
  const [keyDraft, setKeyDraft] = useState(deepSeekKey);
  const [keySavedToast, setKeySavedToast] = useState(false);
  const [lyricEditMode, setLyricEditMode] = useState(false);
  const [editingLineIdx, setEditingLineIdx] = useState<number | null>(null);

  const dragStartRef = useRef<{
    x: number;
    y: number;
    panX: number;
    panY: number;
  } | null>(null);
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

  let mapTransformStyle: string;
  if (activeMeta) {
    const offsetX = (50 - activeMeta.xPct) * 0.7;
    const offsetY = (50 - activeMeta.yPct) * 0.7;
    mapTransformStyle = `translate(${offsetX}%, ${offsetY}%) scale(1.85)`;
  } else {
    mapTransformStyle = `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`;
  }

  const findTranslation = (time: number, origText: string): string => {
    if (translatedLyrics.length === 0 || isMetadataLyricLine(origText)) {
      return "";
    }
    let best = "";
    let minDiff = 0.5;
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
      {/* Layer 1: Exact spideytracker.net Deep Violet Nebula Backdrop */}
      <div className={styles.nebulaLayer} />

      {/* Layer 2: Far Parallax Subtle Web */}
      <div
        className={styles.parallaxFar}
        style={{
          transform: `translate(${pan.x * 0.35}px, ${pan.y * 0.35}px) scale(${
            1.35 + (zoom - 1) * 0.25
          }) rotate(12deg)`,
        }}
      >
        <SpiderWebSvg maskPortals={false} />
      </div>

      {/* Layer 3: Interactive Pan/Zoom Crimson Cobweb Map + Live-Action Spider-Man Portals */}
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
                    width: `clamp(${Math.round(portal.size * 0.65)}px, ${
                      portal.size / 11.2
                    }vw, ${portal.size}px)`,
                    height: `clamp(${Math.round(portal.size * 0.65)}px, ${
                      portal.size / 11.2
                    }vw, ${portal.size}px)`,
                  }}
                >
                  <div
                    className={styles.portalGlowRing}
                    style={{ background: portal.glowColor }}
                  />
                  <PortalArtwork portal={portal} isPlaying={isPlaying} />
                </div>

                <div className={styles.portalLabelTag}>
                  <span className={styles.portalEarthCode}>
                    {portal.earth} · {portal.zhLabel}
                  </span>
                  <span className={styles.portalSubTitle}>
                    {portal.heroName}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Layer 4: Exact spideytracker.net Vignette & CRT Scanlines */}
      <div className={styles.vignetteOverlay} />
      {crtEnabled && <div className={styles.scanlineOverlay} />}

      {/* Top-Left Corner Web-Anchored HUD Button (Exact spideytracker.net style) */}
      <div className={styles.topLeftCorner}>
        <svg className={styles.cornerWebSvg} viewBox="0 0 180 120" preserveAspectRatio="none">
          <path
            d="M0,12 L175,0 M16,0 L0,115 M0,54 L96,0 M46,16 L128,4 M14,72 L76,34"
            fill="none"
            stroke="#ff07e8"
            strokeWidth="2.8"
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
              setZoom(1.04);
              setCrtEnabled((v) => !v);
            }
          }}
        >
          <span className={styles.chromaticIcon}>
            {focusedPortal ? "↺" : crtEnabled ? "◈" : "◇"}
          </span>
        </button>
      </div>

      {/* Top-Right Corner Web-Anchored Banner (Exact spideytracker.net WATCH TRAILER truss) */}
      <div className={styles.topRightCorner}>
        <svg className={styles.cornerWebSvg} viewBox="0 0 360 130" preserveAspectRatio="none">
          <path
            d="M80,0 L360,86 M220,0 L360,126 M130,6 L360,38 M265,0 L230,68 M312,50 L360,24 M195,28 L295,64"
            fill="none"
            stroke="#ff07e8"
            strokeWidth="2.8"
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
        <div
          className={`${styles.miniPlayer} ${
            focusedPortal ? styles.miniPlayerCompact : ""
          }`}
        >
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
                <span className={styles.miniArtistText}>
                  {selectedSong.ar?.map((a) => a.name).join(" / ") || "Unknown"}
                </span>
                {audioStatus === "loading" && (
                  <span className={styles.statusPill}>解析播放源...</span>
                )}
                {audioStatus === "ready" && playableInfo?.isTrial && (
                  <span
                    className={`${styles.statusPill} ${styles.statusPillWarn}`}
                  >
                    VIP 试听 (
                    {Math.round(
                      (playableInfo.trialEnd || 30) -
                        (playableInfo.trialStart || 0)
                    )}
                    s)
                  </span>
                )}
                {audioStatus === "ready" &&
                !playableInfo?.isTrial &&
                playableInfo?.br ? (
                  <span className={styles.statusPill}>
                    {Math.round(playableInfo.br / 1000)}kbps
                    {usingProxy ? " · 代理" : ""}
                  </span>
                ) : null}
                {audioStatus === "error" && (
                  <span
                    className={`${styles.statusPill} ${styles.statusPillErr}`}
                  >
                    {audioError || "播放失败"}
                  </span>
                )}
              </div>
              {focusedPortal !== "lyrics" &&
                activeLineIndex >= 0 &&
                parsedLyrics[activeLineIndex]?.text && (
                  <div
                    className={styles.miniLiveLyric}
                    onClick={() => setFocusedPortal("lyrics")}
                  >
                    ♪ {parsedLyrics[activeLineIndex].text}
                  </div>
                )}
            </div>

            {audioStatus === "error" &&
              playableInfo?.proxyUrl &&
              !usingProxy && (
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
              className={styles.ktvMiniBtn}
              onClick={onOpenKtvMode}
              title="进入 KTV 全屏大字提词模式（静音不串音）"
            >
              🎤 KTV
            </button>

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
      <div
        className={`${styles.bottomBrand} ${
          focusedPortal ? styles.bottomBrandHiddenMobile : ""
        }`}
      >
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
          className={`${styles.portalBackdrop} ${
            selectedSong ? styles.portalBackdropWithPlayer : ""
          }`}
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

          <div
            className={`${styles.portalFrame} ${
              focusedPortal === "lyrics" ? styles.portalFrameLyrics : ""
            }`}
          >
            <div className={styles.earthTag3D}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeMeta.imageSrc}
                alt={activeMeta.heroName}
                className={styles.earthTagThumb}
              />
              <div>
                <span className={styles.earthTagTitle}>{activeMeta.earth}</span>
                <span className={styles.earthTagLoc}>
                  {activeMeta.heroName} · {activeMeta.zhLabel}
                </span>
              </div>
            </div>

            <button
              type="button"
              className={styles.closePortalBtn}
              aria-label="Close portal"
              onClick={() => setFocusedPortal(null)}
            >
              ×
            </button>

            <div
              className={`${styles.portalBody} ${
                focusedPortal === "lyrics" ? styles.portalBodyLyrics : ""
              }`}
            >
              {/* EARTH-199999: TRACK SEARCH (TOM HOLLAND) */}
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

                  {ktvFavorites.length > 0 && (
                    <div className={styles.ktvFavShelf}>
                      <div className={styles.ktvFavHeader}>
                        <span>⭐ 我的 KTV 必点歌单 ({ktvFavorites.length})</span>
                        <span className={styles.ktvFavSub}>
                          离线 0 秒直开全屏提词
                        </span>
                      </div>
                      <div className={styles.ktvFavChips}>
                        {ktvFavorites.map((fav) => (
                          <div
                            key={fav.song.id}
                            className={styles.ktvFavItem}
                            onClick={() => onOpenKtvFavorite(fav)}
                          >
                            <span className={styles.ktvFavName}>
                              🎤 {fav.song.name}
                            </span>
                            <button
                              type="button"
                              className={styles.ktvFavDel}
                              aria-label={`移除 ${fav.song.name}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                onRemoveKtvFavorite(fav.song.id);
                              }}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {songs.length === 0 ? (
                    <div className={styles.emptyNotice}>
                      输入歌名或点击上方推荐标签，即可直接检索网易云日语曲库并播放。
                      <br />
                      点击任意歌曲会自动播放并进入歌词与 AI 空耳舞台！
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

              {/* EARTH-96283: MY PLAYLISTS (TOBEY MAGUIRE) */}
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
                        前往扫码登录网易云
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
                              <div className={styles.trackTitle}>
                                {song.name}
                              </div>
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

              {/* EARTH-120703: LYRICS & AI STAGE (ANDREW GARFIELD) */}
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
                        前往搜歌选一首曲目
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className={styles.lyricsTopBar}>
                        <div className={styles.lyricsSongRow}>
                          <div className={styles.lyricsSongMeta}>
                            <div className={styles.lyricsSongTitle}>
                              {selectedSong.name}
                            </div>
                            <div className={styles.lyricsSongArtist}>
                              {selectedSong.ar?.map((a) => a.name).join(" / ")}
                            </div>
                          </div>

                          <div className={styles.ktvLaunchGroup}>
                            <button
                              type="button"
                              className={`${styles.ktvFavBtn} ${
                                isCurrentSongKtvFav ? styles.ktvFavBtnActive : ""
                              }`}
                              onClick={onToggleKtvFavorite}
                              title="收藏到本地 KTV 必点歌单（离线秒开）"
                            >
                              {isCurrentSongKtvFav ? "★ 已收藏" : "☆ 收藏"}
                            </button>
                            <button
                              type="button"
                              className={styles.ktvFullscreenBtn}
                              disabled={parsedLyrics.length === 0}
                              onClick={onOpenKtvMode}
                            >
                              🎤 KTV 全屏提词
                            </button>
                          </div>
                        </div>

                        <div className={styles.lyricsToolbarBtns}>
                          <button
                            type="button"
                            className={`${styles.cyberBtnSecondary} ${
                              generationMode === "konger"
                                ? styles.cyberBtnActive
                                : ""
                            }`}
                            onClick={() => setGenerationMode("konger")}
                          >
                            精准空耳
                          </button>
                          <button
                            type="button"
                            className={`${styles.cyberBtnSecondary} ${
                              generationMode === "pinyin"
                                ? styles.cyberBtnActive
                                : ""
                            }`}
                            onClick={() => setGenerationMode("pinyin")}
                          >
                            汉语拼音
                          </button>
                          <button
                            type="button"
                            className={`${styles.cyberBtnSecondary} ${
                              generationMode === "romaji"
                                ? styles.cyberBtnActive
                                : ""
                            }`}
                            onClick={() => setGenerationMode("romaji")}
                          >
                            罗马音
                          </button>
                          <button
                            type="button"
                            className={`${styles.cyberBtnSecondary} ${
                              lyricEditMode ? styles.cyberBtnActive : ""
                            }`}
                            onClick={() => setLyricEditMode((v) => !v)}
                            title="点击任意一句自定义修改拼音/空耳或插入换气/停顿标记"
                          >
                            {lyricEditMode ? "✓ 完成标注" : "✏️ 标注"}
                          </button>
                          <button
                            type="button"
                            className={styles.cyberBtn}
                            disabled={isGenerating || parsedLyrics.length === 0}
                            onClick={onGenerateKonger}
                          >
                            {isGenerating
                              ? "AI 精校中..."
                              : nativeRomalrc.length > 0
                              ? "AI 精校 ✨"
                              : "AI 生成 ✨"}
                          </button>
                        </div>
                      </div>

                      {lyricEditMode && (
                        <div
                          style={{
                            fontSize: 12,
                            padding: "6px 10px",
                            border: "1px solid rgba(255,237,56,0.55)",
                            background: "rgba(255,237,56,0.12)",
                            color: "#fff3a1",
                            textAlign: "center",
                          }}
                        >
                          ✏️ 点下方任意一句歌词，即可修改拼音/空耳并插 <b>/ 换气</b> ·{" "}
                          <b>⏸ 停顿</b> · <b>｜ 分段</b> · <b>↵ 换行</b>（自动保存锁定）
                        </div>
                      )}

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

                      <div
                        className={styles.lyricsScrollBox}
                        ref={lyricsScrollRef}
                      >
                        {parsedLyrics.length === 0 ? (
                          <div className={styles.emptyNotice}>
                            暂无滚动歌词（纯音乐或网易云未收录歌词）
                          </div>
                        ) : (
                          parsedLyrics.map((line, idx) => {
                            const trans = findTranslation(line.time, line.text);
                            return (
                              <div
                                key={`${line.time}-${idx}`}
                                className={`${styles.spiderLyricLine} ${
                                  idx === activeLineIndex
                                    ? styles.spiderLyricLineActive
                                    : ""
                                }`}
                                onClick={() => {
                                  if (lyricEditMode && !isMetadataLyricLine(line.text)) {
                                    setEditingLineIdx(idx);
                                  } else {
                                    onLyricClick(line.time);
                                  }
                                }}
                              >
                                <div className={styles.spiderOriginalText}>
                                  {line.text}
                                </div>
                                {kongerLyrics[idx] && (
                                  <div className={styles.spiderKongerText}>
                                    <SingAlongText text={kongerLyrics[idx]} />
                                  </div>
                                )}
                                {lyricEditMode &&
                                  !isMetadataLyricLine(line.text) && (
                                    <div
                                      style={{
                                        marginTop: 4,
                                        fontSize: 11,
                                        color: "#ffed38",
                                        opacity: 0.9,
                                      }}
                                    >
                                      ✏️ 点我改词 / 标气口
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

              {/* NO WAY HOME TRIO: NETEASE LINK & SETTINGS */}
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
                          <img
                            src={qrImg}
                            alt="Netease QR"
                            className={styles.qrImg}
                          />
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
                    <div className={styles.settingsTitle}>
                      播放音质 & AI 配置
                    </div>
                    <div>
                      <div
                        style={{
                          fontSize: 12,
                          color: "#96e0f7",
                          marginBottom: 6,
                        }}
                      >
                        优先音质（自动降级保证可播）
                      </div>
                      <div
                        style={{ display: "flex", gap: 6, flexWrap: "wrap" }}
                      >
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
                      <div
                        style={{
                          fontSize: 12,
                          color: "#96e0f7",
                          marginBottom: 6,
                        }}
                      >
                        DeepSeek API Key（选填，仅保存在你本地浏览器，用于 AI
                        空耳）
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
      {editingLineIdx !== null && parsedLyrics[editingLineIdx] && (
        <SingAlongEditor
          originalText={parsedLyrics[editingLineIdx].text}
          initialValue={kongerLyrics[editingLineIdx] || ""}
          defaultValue={getDefaultSingAlongLine(editingLineIdx)}
          modeLabel={
            generationMode === "pinyin"
              ? "汉语拼音"
              : generationMode === "romaji"
              ? "标准罗马音"
              : "精准空耳"
          }
          onSave={(nextVal) => onUpdateSingAlongLine(editingLineIdx, nextVal)}
          onClose={() => setEditingLineIdx(null)}
        />
      )}
    </div>
  );
}
