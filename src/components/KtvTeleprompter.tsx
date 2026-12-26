"use client";

import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import styles from "./KtvTeleprompter.module.css";
import type { SongItem } from "@/utils/api";
import type { LyricLine } from "@/utils/lrcParser";
import { isMetadataLyricLine } from "@/utils/jpPhonetics";
import SingAlongText from "./SingAlongText";
import SingAlongEditor from "./SingAlongEditor";

export type KtvSingMode = "konger" | "pinyin" | "romaji";

interface KtvTeleprompterProps {
  song: SongItem;
  parsedLyrics: LyricLine[];
  translatedLyrics: LyricLine[];
  kongerLyrics: string[];
  generationMode: KtvSingMode;
  onChangeMode: (mode: KtvSingMode) => void;
  isGenerating: boolean;
  hasNativeRomaji: boolean;
  onGenerateAi: () => void;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onUpdateLine: (origIdx: number, nextValue: string) => void;
  getDefaultLine: (origIdx: number) => string;
  onClose: () => void;
}

interface SingableEntry {
  origIdx: number;
  time: number;
  text: string;
  singAlong: string;
  translation: string;
}

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}

export default function KtvTeleprompter({
  song,
  parsedLyrics,
  translatedLyrics,
  kongerLyrics,
  generationMode,
  onChangeMode,
  isGenerating,
  hasNativeRomaji,
  onGenerateAi,
  isFavorite,
  onToggleFavorite,
  onUpdateLine,
  getDefaultLine,
  onClose,
}: KtvTeleprompterProps) {
  const [controlMode, setControlMode] = useState<"auto" | "manual">("auto");
  const [editMode, setEditMode] = useState(false);
  const [editingEntry, setEditingEntry] = useState<SingableEntry | null>(null);
  const [fontSize, setFontSize] = useState<"M" | "L" | "XL">("L");
  const [isRunning, setIsRunning] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [virtualTime, setVirtualTime] = useState(0);
  const [lineProgress, setLineProgress] = useState(0);
  const [offsetAccum, setOffsetAccum] = useState(0);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const anchorPerfRef = useRef<number>(0);
  const anchorLyricTimeRef = useRef<number>(0);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);

  // Filter out metadata credit lines so Line 0 is ALWAYS the 1st singable lyric!
  const singableLines: SingableEntry[] = useMemo(() => {
    const findTrans = (time: number): string => {
      if (translatedLyrics.length === 0) return "";
      let best = "";
      let minDiff = 0.5;
      for (const tl of translatedLyrics) {
        const d = Math.abs(tl.time - time);
        if (d < minDiff) {
          minDiff = d;
          best = tl.text;
        }
      }
      return best;
    };

    const list: SingableEntry[] = [];
    parsedLyrics.forEach((line, origIdx) => {
      if (isMetadataLyricLine(line.text)) return;
      list.push({
        origIdx,
        time: line.time,
        text: line.text,
        singAlong: kongerLyrics[origIdx] || "",
        translation: findTrans(line.time),
      });
    });

    // Fallback if every line matched metadata regex
    if (list.length === 0 && parsedLyrics.length > 0) {
      return parsedLyrics.map((line, origIdx) => ({
        origIdx,
        time: line.time,
        text: line.text,
        singAlong: kongerLyrics[origIdx] || "",
        translation: findTrans(line.time),
      }));
    }
    return list;
  }, [parsedLyrics, translatedLyrics, kongerLyrics]);

  const firstLineTime = singableLines[0]?.time ?? 0;

  // Reset clock when song changes
  useEffect(() => {
    setIsRunning(false);
    setHasStarted(false);
    setActiveIdx(0);
    setVirtualTime(firstLineTime);
    setLineProgress(0);
    setOffsetAccum(0);
    anchorLyricTimeRef.current = firstLineTime;
  }, [song.id, firstLineTime]);

  // Acquire Screen Wake Lock so phone never turns dark mid-song in KTV!
  useEffect(() => {
    let active = true;

    const requestWakeLock = async () => {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> };
        };
        if (nav.wakeLock?.request) {
          const sentinel = await nav.wakeLock.request("screen");
          if (active) {
            wakeLockRef.current = sentinel;
            setWakeLockActive(true);
          } else {
            await sentinel.release();
          }
        }
      } catch {
        setWakeLockActive(false);
      }
    };

    requestWakeLock();

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        requestWakeLock();
      }
    };
    const onFullscreenChange = () => {
      setIsNativeFullscreen(Boolean(document.fullscreenElement));
    };

    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("fullscreenchange", onFullscreenChange);

    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  // Scroll active lyric smoothly to ~40% from top (classic KTV ergonomics: shows 2-3 upcoming lines!)
  const scrollToIdx = useCallback((idx: number, behavior: ScrollBehavior = "smooth") => {
    const container = stageRef.current;
    if (!container || idx < 0) return;
    const el = container.children[idx] as HTMLElement | undefined;
    if (!el) return;
    const cRect = container.getBoundingClientRect();
    const lRect = el.getBoundingClientRect();
    if (cRect.height <= 0) return;
    const targetTop =
      container.scrollTop +
      (lRect.top - cRect.top) -
      cRect.height * 0.39 +
      lRect.height / 2;
    container.scrollTo({
      top: Math.max(0, targetTop),
      behavior,
    });
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      scrollToIdx(activeIdx, "smooth");
    });
    return () => cancelAnimationFrame(raf);
  }, [activeIdx, fontSize, generationMode, controlMode, singableLines.length, scrollToIdx]);

  // High-precision silent KTV timer loop (Auto-scroll mode)
  useEffect(() => {
    if (controlMode !== "auto" || !isRunning || singableLines.length === 0) {
      return;
    }

    let frameId = 0;
    const tick = () => {
      const elapsedSec = (performance.now() - anchorPerfRef.current) / 1000;
      const nowTime = anchorLyricTimeRef.current + elapsedSec;
      setVirtualTime(nowTime);

      // Find current line index
      let idx = 0;
      for (let i = 0; i < singableLines.length; i++) {
        if (nowTime >= singableLines[i].time) {
          idx = i;
        } else {
          break;
        }
      }
      setActiveIdx((prev) => (prev !== idx ? idx : prev));

      const curStart = singableLines[idx].time;
      const nextStart =
        idx + 1 < singableLines.length
          ? Math.max(curStart + 0.5, singableLines[idx + 1].time)
          : curStart + 5;
      const pct = Math.min(
        100,
        Math.max(0, ((nowTime - curStart) / (nextStart - curStart)) * 100)
      );
      setLineProgress(pct);

      // Auto-stop smoothly a few seconds past the final lyric
      if (idx === singableLines.length - 1 && nowTime > curStart + 8) {
        setIsRunning(false);
        return;
      }

      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [controlMode, isRunning, singableLines]);

  const handleStartFromFirstLine = () => {
    const startT = singableLines[0]?.time ?? 0;
    anchorLyricTimeRef.current = startT;
    anchorPerfRef.current = performance.now();
    setVirtualTime(startT);
    setActiveIdx(0);
    setLineProgress(0);
    setOffsetAccum(0);
    setHasStarted(true);
    setIsRunning(true);
  };

  const handleTogglePause = () => {
    if (isRunning) {
      const nowTime =
        anchorLyricTimeRef.current +
        (performance.now() - anchorPerfRef.current) / 1000;
      anchorLyricTimeRef.current = nowTime;
      setVirtualTime(nowTime);
      setIsRunning(false);
    } else {
      anchorPerfRef.current = performance.now();
      setHasStarted(true);
      setIsRunning(true);
    }
  };

  const handleResetToStart = () => {
    const startT = singableLines[0]?.time ?? 0;
    anchorLyricTimeRef.current = startT;
    anchorPerfRef.current = performance.now();
    setVirtualTime(startT);
    setActiveIdx(0);
    setLineProgress(0);
    setOffsetAccum(0);
    setIsRunning(false);
    setHasStarted(false);
  };

  const handleNudge = (deltaSec: number) => {
    const currentT = isRunning
      ? anchorLyricTimeRef.current +
        (performance.now() - anchorPerfRef.current) / 1000
      : anchorLyricTimeRef.current;
    const nextT = Math.max(0, currentT + deltaSec);
    anchorLyricTimeRef.current = nextT;
    anchorPerfRef.current = performance.now();
    setVirtualTime(nextT);
    setOffsetAccum((prev) => Number((prev + deltaSec).toFixed(1)));

    // Immediately sync highlighted line so feedback feels instantaneous
    let idx = 0;
    for (let i = 0; i < singableLines.length; i++) {
      if (nextT >= singableLines[i].time) {
        idx = i;
      } else {
        break;
      }
    }
    setActiveIdx(idx);
  };

  const handleJumpToLine = (idx: number) => {
    if (idx < 0 || idx >= singableLines.length) return;
    const t = singableLines[idx].time;
    anchorLyricTimeRef.current = t;
    anchorPerfRef.current = performance.now();
    setVirtualTime(t);
    setActiveIdx(idx);
    setLineProgress(0);
    setHasStarted(true);
  };

  const handleToggleNativeFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        const el = rootRef.current || document.documentElement;
        if (el.requestFullscreen) {
          await el.requestFullscreen();
        }
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // iOS Safari does not support Fullscreen API on divs; 100dvh already fills the viewport
    }
  };

  const cycleFontSize = () => {
    setFontSize((prev) => (prev === "M" ? "L" : prev === "L" ? "XL" : "M"));
  };

  const nextLineObj =
    activeIdx + 1 < singableLines.length ? singableLines[activeIdx + 1] : null;
  const sizeClass =
    fontSize === "M"
      ? styles.sizeM
      : fontSize === "XL"
      ? styles.sizeXL
      : styles.sizeL;

  const canUseNativeFullscreen =
    typeof document !== "undefined" &&
    Boolean(document.documentElement?.requestFullscreen);

  return (
    <div ref={rootRef} className={`${styles.ktvOverlay} ${sizeClass}`}>
      {/* Ultra-slim Top Bar */}
      <div className={styles.topBar}>
        <button type="button" className={styles.exitBtn} onClick={onClose}>
          ← 退出
        </button>

        <div className={styles.songTitleWrap}>
          <div className={styles.songTitle}>{song.name}</div>
          <div className={styles.songMeta}>
            <span>{song.ar?.map((a) => a.name).join(" / ")}</span>
            {wakeLockActive && <span className={styles.wakePill}>● 屏幕常亮</span>}
          </div>
        </div>

        <div className={styles.topActions}>
          <button
            type="button"
            className={`${styles.iconPillBtn} ${
              editMode ? styles.iconPillBtnActive : ""
            }`}
            onClick={() => {
              setEditMode((prev) => {
                const next = !prev;
                if (next) setIsRunning(false);
                return next;
              });
            }}
            title="开启编辑模式：点击任意一句修改拼音/空耳、插入换气/停顿/分段标记"
          >
            {editMode ? "✓ 完成" : "✏️ 改词"}
          </button>
          <button
            type="button"
            className={`${styles.iconPillBtn} ${
              isFavorite ? styles.iconPillBtnActive : ""
            }`}
            onClick={onToggleFavorite}
            title="收藏到手机本地 KTV 必点歌单（离线秒开）"
          >
            {isFavorite ? "★" : "☆"}
          </button>
          <button
            type="button"
            className={styles.iconPillBtn}
            onClick={cycleFontSize}
            title="切换提词字号"
          >
            {fontSize}
          </button>
          {canUseNativeFullscreen && (
            <button
              type="button"
              className={styles.iconPillBtn}
              onClick={handleToggleNativeFullscreen}
              title="浏览器真全屏"
            >
              {isNativeFullscreen ? "退出" : "⛶"}
            </button>
          )}
        </div>
      </div>

      {editMode && (
        <div className={styles.editHintBanner}>
          ✏️ 标记模式已开启：点下方任意一句可修改拼音/空耳，一键插 <b>/ 换气</b> ·{" "}
          <b>⏸ 停顿</b> · <b>｜ 分段</b> · <b>↵ 换行</b>（自动保存锁定）
        </div>
      )}

      {/* Slim Mode Bar: Phonetic Mode + Auto/Manual Teleprompter Mode */}
      <div className={styles.modeBar}>
        <div className={styles.pillGroup}>
          <button
            type="button"
            className={`${styles.modePill} ${
              generationMode === "konger" ? styles.modePillActive : ""
            }`}
            onClick={() => onChangeMode("konger")}
          >
            空耳
          </button>
          <button
            type="button"
            className={`${styles.modePill} ${
              generationMode === "pinyin" ? styles.modePillActive : ""
            }`}
            onClick={() => onChangeMode("pinyin")}
          >
            拼音
          </button>
          <button
            type="button"
            className={`${styles.modePill} ${
              generationMode === "romaji" ? styles.modePillActive : ""
            }`}
            onClick={() => onChangeMode("romaji")}
          >
            罗马
          </button>
        </div>

        <div className={styles.pillGroup}>
          <button
            type="button"
            className={`${styles.modePill} ${
              controlMode === "auto" ? styles.modePillCyan : ""
            }`}
            onClick={() => setControlMode("auto")}
          >
            ⏱ 自动跟拍
          </button>
          <button
            type="button"
            className={`${styles.modePill} ${
              controlMode === "manual" ? styles.modePillCyan : ""
            }`}
            onClick={() => {
              setIsRunning(false);
              setControlMode("manual");
            }}
          >
            👆 手动点屏
          </button>
        </div>
      </div>

      {/* HUGE Full-Bleed Teleprompter Stage */}
      <div className={styles.stageWrap}>
        <div className={styles.stageFadeTop} />
        <div className={styles.stageFadeBottom} />

        {singableLines.length === 0 ? (
          <div className={styles.emptyKtv}>
            这首歌暂无滚动歌词（可能是纯音乐或网易云未收录歌词）。
          </div>
        ) : (
          <div className={styles.lyricsStage} ref={stageRef}>
            {singableLines.map((item, idx) => {
              const isActive = idx === activeIdx;
              const isNext = idx === activeIdx + 1;
              const isPast = idx < activeIdx;

              return (
                <div
                  key={`${item.origIdx}-${item.time}`}
                  className={`${styles.ktvLine} ${
                    editMode
                      ? styles.ktvLineEditable
                      : isActive
                      ? styles.ktvLineActive
                      : isNext
                      ? styles.ktvLineNext
                      : isPast
                      ? styles.ktvLinePast
                      : styles.ktvLineFuture
                  }`}
                  onClick={() => {
                    if (editMode) {
                      setEditingEntry(item);
                    } else {
                      handleJumpToLine(idx);
                    }
                  }}
                >
                  {editMode ? (
                    <span className={styles.editBadge}>✏️ 点我改词 / 标气口</span>
                  ) : (
                    isNext && <span className={styles.nextTag}>NEXT 下一句</span>
                  )}

                  <div className={styles.jpText}>{item.text}</div>

                  {item.singAlong ? (
                    <div className={styles.singText}>
                      <SingAlongText text={item.singAlong} />
                    </div>
                  ) : isActive && !hasNativeRomaji && !editMode ? (
                    <button
                      type="button"
                      className={styles.aiInlineBtn}
                      disabled={isGenerating}
                      onClick={(e) => {
                        e.stopPropagation();
                        onGenerateAi();
                      }}
                    >
                      {isGenerating ? "AI 生成空耳中..." : "✨ 点我 AI 生成本曲空耳"}
                    </button>
                  ) : editMode ? (
                    <div className={styles.emptyEditPlaceholder}>
                      （点击添加自定义拼音/空耳）
                    </div>
                  ) : null}

                  {item.translation && (
                    <div className={styles.transText}>{item.translation}</div>
                  )}

                  {isActive && controlMode === "auto" && (
                    <div className={styles.lineProgressTrack}>
                      <div
                        className={styles.lineProgressFill}
                        style={{ width: `${lineProgress}%` }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* One-Thumb Ergonomic KTV Control Deck */}
      {singableLines.length > 0 && (
        <div className={styles.controlDeck}>
          <div className={styles.statusStrip}>
            <span>
              第 {activeIdx + 1} / {singableLines.length} 句 · 静音提词（不抢 KTV 伴奏）
            </span>
            {controlMode === "auto" ? (
              <span>
                {formatClock(virtualTime)}
                {offsetAccum !== 0 && (
                  <span className={styles.offsetHighlight}>
                    {" "}
                    ({offsetAccum > 0 ? `+${offsetAccum}s` : `${offsetAccum}s`})
                  </span>
                )}
              </span>
            ) : (
              <span className={styles.offsetHighlight}>手动节奏 · 永不跑飞</span>
            )}
          </div>

          {controlMode === "auto" ? (
            <>
              <div className={styles.primaryRow}>
                {!hasStarted ? (
                  <button
                    type="button"
                    className={styles.giantStartBtn}
                    onClick={handleStartFromFirstLine}
                  >
                    <span>🎤 第 1 句开口点我！</span>
                    <span className={styles.giantStartSub}>
                      自动跳过前奏 · 直接从「
                      {(singableLines[0]?.singAlong || singableLines[0]?.text || "").slice(
                        0,
                        14
                      )}
                      」开滚
                    </span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className={styles.pauseBtn}
                      onClick={handleTogglePause}
                    >
                      {isRunning ? "❚❚ 暂停提词" : "▶ 继续跟拍"}
                    </button>
                    <button
                      type="button"
                      className={styles.resetBtn}
                      onClick={handleResetToStart}
                    >
                      ↻ 回到第1句
                    </button>
                  </>
                )}
              </div>

              <div className={styles.nudgeRow}>
                <button
                  type="button"
                  className={styles.nudgeBtn}
                  onClick={() => handleNudge(-1)}
                >
                  -1s
                </button>
                <button
                  type="button"
                  className={styles.nudgeBtn}
                  onClick={() => handleNudge(-0.5)}
                >
                  -0.5s
                </button>
                <button
                  type="button"
                  className={styles.nudgeBtn}
                  onClick={() => handleNudge(0.5)}
                >
                  +0.5s
                </button>
                <button
                  type="button"
                  className={styles.nudgeBtn}
                  onClick={() => handleNudge(1)}
                >
                  +1s
                </button>
                <button
                  type="button"
                  className={styles.nudgeNextBtn}
                  onClick={() =>
                    handleJumpToLine(
                      Math.min(singableLines.length - 1, activeIdx + 1)
                    )
                  }
                >
                  下一句 ↓
                </button>
              </div>
            </>
          ) : (
            <div className={styles.manualDeckRow}>
              <button
                type="button"
                className={styles.manualPrevBtn}
                onClick={() => handleJumpToLine(Math.max(0, activeIdx - 1))}
                disabled={activeIdx <= 0}
              >
                ↑ 上一句
              </button>
              <button
                type="button"
                className={styles.manualNextBtn}
                onClick={() =>
                  handleJumpToLine(
                    Math.min(singableLines.length - 1, activeIdx + 1)
                  )
                }
                disabled={activeIdx >= singableLines.length - 1}
              >
                <span>
                  {activeIdx >= singableLines.length - 1
                    ? "🎉 已到最后一句"
                    : "👇 下一句（唱完点这里）"}
                </span>
                {nextLineObj && (
                  <span className={styles.manualNextPreview}>
                    下句：{nextLineObj.singAlong || nextLineObj.text}
                  </span>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {editingEntry && (
        <SingAlongEditor
          originalText={editingEntry.text}
          initialValue={editingEntry.singAlong}
          defaultValue={getDefaultLine(editingEntry.origIdx)}
          modeLabel={
            generationMode === "pinyin"
              ? "汉语拼音"
              : generationMode === "romaji"
              ? "标准罗马音"
              : "精准空耳"
          }
          onSave={(nextValue) => onUpdateLine(editingEntry.origIdx, nextValue)}
          onClose={() => setEditingEntry(null)}
        />
      )}
    </div>
  );
}
