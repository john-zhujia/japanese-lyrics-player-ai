"use client";
import { useEffect, useState } from "react";
import styles from "./ClickEffect.module.css";
import { ALL_CHIBI_IMAGES } from "@/utils/chibis";

interface ClickParticle {
  id: number;
  x: number;
  y: number;
  src: string;
}

export default function ClickEffect() {
  const [clicks, setClicks] = useState<ClickParticle[]>([]);

  useEffect(() => {
    const handleClick = (e: MouseEvent | TouchEvent) => {
      const x = "touches" in e ? e.touches[0].clientX : e.clientX;
      const y = "touches" in e ? e.touches[0].clientY : e.clientY;
      const src =
        ALL_CHIBI_IMAGES[Math.floor(Math.random() * ALL_CHIBI_IMAGES.length)];
      const newClick = { id: Date.now() + Math.random(), x, y, src };
      setClicks((prev) => [...prev, newClick]);

      setTimeout(() => {
        setClicks((prev) => prev.filter((c) => c.id !== newClick.id));
      }, 650);
    };

    window.addEventListener("click", handleClick);
    window.addEventListener("touchstart", handleClick, { passive: true });

    return () => {
      window.removeEventListener("click", handleClick);
      window.removeEventListener("touchstart", handleClick);
    };
  }, []);

  return (
    <div className={styles.container}>
      {clicks.map((click) => (
        <div
          key={click.id}
          className={styles.ripple}
          style={{ left: click.x, top: click.y }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={click.src} alt="click chibi" className={styles.star} />
        </div>
      ))}
    </div>
  );
}
