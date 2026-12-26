"use client";

import React, { useRef, useState } from "react";
import styles from "./SingAlongEditor.module.css";
import SingAlongText from "./SingAlongText";

interface SingAlongEditorProps {
  originalText: string;
  initialValue: string;
  defaultValue: string;
  modeLabel: string;
  onSave: (nextValue: string) => void;
  onClose: () => void;
}

export default function SingAlongEditor({
  originalText,
  initialValue,
  defaultValue,
  modeLabel,
  onSave,
  onClose,
}: SingAlongEditorProps) {
  const [draft, setDraft] = useState(initialValue);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const insertAtCursor = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      setDraft((prev) => prev + snippet);
      return;
    }
    const start = el.selectionStart ?? draft.length;
    const end = el.selectionEnd ?? draft.length;
    const next = draft.slice(0, start) + snippet + draft.slice(end);
    setDraft(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  };

  return (
    <div
      className={styles.backdrop}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={styles.sheet}>
        <div className={styles.header}>
          <span className={styles.title}>✏️ 自定义跟唱 & 气口停顿标记</span>
          <span className={styles.modeTag}>{modeLabel}</span>
        </div>

        <div className={styles.origBox}>
          <div className={styles.origLabel}>原句日语：</div>
          <div>{originalText}</div>
        </div>

        <textarea
          ref={textareaRef}
          className={styles.textarea}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="输入你最顺口的拼音或空耳，点下方按钮可一键插换气/停顿/换行..."
        />

        <div className={styles.chipBar}>
          <button
            type="button"
            className={styles.insertChip}
            onClick={() => insertAtCursor(" / ")}
          >
            + / 换气
          </button>
          <button
            type="button"
            className={`${styles.insertChip} ${styles.insertChipPause}`}
            onClick={() => insertAtCursor(" ⏸ ")}
          >
            + ⏸ 停顿
          </button>
          <button
            type="button"
            className={`${styles.insertChip} ${styles.insertChipSplit}`}
            onClick={() => insertAtCursor(" ｜ ")}
          >
            + ｜ 分段
          </button>
          <button
            type="button"
            className={styles.insertChip}
            onClick={() => insertAtCursor("·")}
          >
            + · 顿挫
          </button>
          <button
            type="button"
            className={styles.insertChip}
            onClick={() => insertAtCursor("\n")}
          >
            + ↵ 换行分段
          </button>
        </div>

        <div className={styles.previewBox}>
          <div className={styles.previewLabel}>提词屏实时预览（保存后永久锁定在手机本地）：</div>
          <div className={styles.previewText}>
            {draft.trim() ? <SingAlongText text={draft} /> : "（空）"}
          </div>
        </div>

        <div className={styles.actions}>
          {defaultValue && defaultValue !== draft && (
            <button
              type="button"
              className={styles.resetBtn}
              onClick={() => setDraft(defaultValue)}
            >
              ↺ 还原
            </button>
          )}
          <button type="button" className={styles.cancelBtn} onClick={onClose}>
            取消
          </button>
          <button
            type="button"
            className={styles.saveBtn}
            onClick={() => {
              onSave(draft.trim());
              onClose();
            }}
          >
            ✓ 保存并锁定
          </button>
        </div>
      </div>
    </div>
  );
}
