"use client";
import { useState } from "react";
import styles from "./ChibiMascot.module.css";
import { FEATURED_MASCOT_LINEUP } from "@/utils/chibis";

interface ChibiMascotProps {
  images: string[];
}

export default function ChibiMascot({ images }: ChibiMascotProps) {
  const [jumpingIndex, setJumpingIndex] = useState<number | null>(null);
  const [lineup, setLineup] = useState<string[]>(() =>
    FEATURED_MASCOT_LINEUP.slice(0, 8)
  );

  if (!images || images.length === 0) return null;

  const handleJump = (index: number) => {
    setJumpingIndex(index);
    setTimeout(() => setJumpingIndex(null), 500);
  };

  const handleShuffle = () => {
    const pool = [...images];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    setLineup(pool.slice(0, 8));
  };

  return (
    <div className={styles.mascotContainer}>
      {lineup.map((src, index) => (
        <div
          key={`${src}-${index}`}
          className={`${styles.chibi} ${jumpingIndex === index ? styles.jump : ""}`}
          onClick={() => handleJump(index)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={`Chibi Mascot ${index + 1}`} className={styles.chibiImg} />
        </div>
      ))}
      <button
        type="button"
        className={styles.shuffleBtn}
        onClick={handleShuffle}
        title={`随机切换小人（共 ${images.length} 位原版小人）`}
      >
        换一批 ({images.length})
      </button>
    </div>
  );
}
