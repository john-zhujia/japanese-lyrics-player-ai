"use client";
import { useEffect, useState } from 'react';
import styles from './SakuraParticles.module.css';

export default function SakuraParticles({ type = 'sakura', disableChibis = false }: { type?: 'sakura' | 'light' | 'none', disableChibis?: boolean }) {
  const [particles, setParticles] = useState<any[]>([]);

  useEffect(() => {
    // Generate petals, and falling chibis for Yuzusoft theme (if not disabled)
    const particleCount = type === 'sakura' && !disableChibis ? 80 : 45;
    const newParticles = Array.from({ length: particleCount }).map((_, i) => {
      const isChibi = type === 'sakura' && !disableChibis && i >= 45;
      return {
        id: i,
        isChibi,
        chibiId: isChibi ? Math.floor(Math.random() * 12) + 1 : null,
        left: Math.random() * 100, // random start horizontal position
        animationDuration: isChibi ? Math.random() * 15 + 15 : Math.random() * 15 + 5, // chibis fall slower
        animationDelay: Math.random() * 10,
        size: isChibi ? Math.random() * 20 + 40 : Math.random() * 10 + 10, // 40-60px for chibi
        opacity: isChibi ? 0.9 : Math.random() * 0.5 + 0.3
      };
    });
    setParticles(newParticles);
  }, [type, disableChibis]);

  if (type === 'none') return null;

  return (
    <div className={styles.container}>
      {particles.map(p => {
        if (p.isChibi) {
          return (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              key={p.id}
              src={`/chibi_${p.chibiId}.png`}
              alt="falling chibi"
              className={styles.fallingChibi}
              style={{
                left: `${p.left}vw`,
                animationDuration: `${p.animationDuration}s`,
                animationDelay: `${p.animationDelay}s`,
                width: `${p.size}px`,
                opacity: p.opacity
              }}
            />
          );
        }

        return (
          <div
            key={p.id}
            className={type === 'sakura' ? styles.petal : styles.light}
            style={{
              left: `${p.left}vw`,
              animationDuration: `${p.animationDuration}s`,
              animationDelay: `${p.animationDelay}s`,
              width: `${p.size}px`,
              height: type === 'sakura' ? `${p.size * 0.6}px` : `${p.size}px`,
              opacity: p.opacity
            }}
          />
        );
      })}
    </div>
  );
}
