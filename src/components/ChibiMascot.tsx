"use client";
import { useState, useEffect } from 'react';
import styles from './ChibiMascot.module.css';

interface ChibiMascotProps {
  images: string[];
}

export default function ChibiMascot({ images }: ChibiMascotProps) {
  const [jumpingIndex, setJumpingIndex] = useState<number | null>(null);

  if (!images || images.length === 0) return null;

  const handleJump = (index: number) => {
    setJumpingIndex(index);
    setTimeout(() => setJumpingIndex(null), 500); // 500ms jump animation
  };

  return (
    <div className={styles.mascotContainer}>
      {images.map((src, index) => (
        <div 
          key={index} 
          className={`${styles.chibi} ${jumpingIndex === index ? styles.jump : ''}`}
          onClick={() => handleJump(index)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={`Chibi Mascot ${index}`} className={styles.chibiImg} />
        </div>
      ))}
    </div>
  );
}
