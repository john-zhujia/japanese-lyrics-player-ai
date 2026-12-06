"use client";
import { useEffect, useState } from 'react';
import styles from './ClickEffect.module.css';

interface ClickParticle {
  id: number;
  x: number;
  y: number;
  chibiId: number;
}

export default function ClickEffect() {
  const [clicks, setClicks] = useState<ClickParticle[]>([]);

  useEffect(() => {
    const handleClick = (e: MouseEvent | TouchEvent) => {
      // Don't spawn on buttons if you prefer, but usually it's global
      const x = 'touches' in e ? e.touches[0].clientX : e.clientX;
      const y = 'touches' in e ? e.touches[0].clientY : e.clientY;
      const chibiId = Math.floor(Math.random() * 12) + 1; // 1 to 12
      const newClick = { id: Date.now(), x, y, chibiId };
      setClicks(prev => [...prev, newClick]);
      
      // Remove after animation finishes (600ms)
      setTimeout(() => {
        setClicks(prev => prev.filter(c => c.id !== newClick.id));
      }, 600);
    };

    window.addEventListener('click', handleClick);
    // For touch devices for instant feedback
    window.addEventListener('touchstart', handleClick, { passive: true });

    return () => {
      window.removeEventListener('click', handleClick);
      window.removeEventListener('touchstart', handleClick);
    };
  }, []);

  return (
    <div className={styles.container}>
      {clicks.map(click => (
        <div 
          key={click.id} 
          className={styles.ripple} 
          style={{ left: click.x, top: click.y }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/chibi_${click.chibiId}.png`} alt="click chibi" className={styles.star} />
        </div>
      ))}
    </div>
  );
}
