"use client";
import { useEffect, useState } from "react";
import styles from "./SakuraParticles.module.css";
import { ALL_CHIBI_IMAGES } from "@/utils/chibis";

interface ParticleItem {
  id: number;
  isChibi: boolean;
  chibiSrc: string | null;
  left: number;
  animationDuration: number;
  animationDelay: number;
  size: number;
  opacity: number;
}

export default function SakuraParticles({
  type = "sakura",
  disableChibis = false,
}: {
  type?: "sakura" | "light" | "none";
  disableChibis?: boolean;
}) {
  const [particles, setParticles] = useState<ParticleItem[]>([]);

  useEffect(() => {
    const petalCount = 40;
    const chibiCount = type === "sakura" && !disableChibis ? 38 : 0;
    const total = petalCount + chibiCount;

    // Shuffle all 43 official chibis so DR + LLLJ + classics appear evenly
    const shuffled = [...ALL_CHIBI_IMAGES].sort(() => Math.random() - 0.5);

    const newParticles: ParticleItem[] = Array.from({ length: total }).map(
      (_, i) => {
        const isChibi = i >= petalCount;
        return {
          id: i,
          isChibi,
          chibiSrc: isChibi
            ? shuffled[(i - petalCount) % shuffled.length]
            : null,
          left: Math.random() * 96 + 2,
          animationDuration: isChibi
            ? Math.random() * 14 + 14
            : Math.random() * 14 + 5,
          animationDelay: Math.random() * 12,
          size: isChibi ? Math.random() * 24 + 44 : Math.random() * 10 + 10,
          opacity: isChibi ? 0.92 : Math.random() * 0.5 + 0.3,
        };
      }
    );
    setParticles(newParticles);
  }, [type, disableChibis]);

  if (type === "none") return null;

  return (
    <div className={styles.container}>
      {particles.map((p) => {
        if (p.isChibi && p.chibiSrc) {
          return (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={p.id}
              src={p.chibiSrc}
              alt="falling chibi"
              className={styles.fallingChibi}
              style={{
                left: `${p.left}vw`,
                animationDuration: `${p.animationDuration}s`,
                animationDelay: `${p.animationDelay}s`,
                width: `${p.size}px`,
                opacity: p.opacity,
              }}
            />
          );
        }

        return (
          <div
            key={p.id}
            className={type === "sakura" ? styles.petal : styles.light}
            style={{
              left: `${p.left}vw`,
              animationDuration: `${p.animationDuration}s`,
              animationDelay: `${p.animationDelay}s`,
              width: `${p.size}px`,
              height: type === "sakura" ? `${p.size * 0.6}px` : `${p.size}px`,
              opacity: p.opacity,
            }}
          />
        );
      })}
    </div>
  );
}
