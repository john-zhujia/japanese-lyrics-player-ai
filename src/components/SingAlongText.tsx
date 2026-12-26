"use client";

import React from "react";

/**
 * Renders sing-along text (汉语拼音 / 精准空耳 / 罗马音) with high-visibility
 * color-coded KTV markers:
 *  - `/`   -> bright cyan breath mark (换气)
 *  - `⏸`   -> coral-gold pause badge (停顿)
 *  - `｜` or `|` -> bright magenta phrase divider (分段)
 *  - `\n`  -> explicit line break so long fast lines split cleanly onto 2 rows
 */
export default function SingAlongText({ text }: { text: string }) {
  if (!text) return null;

  const lines = text.split("\n");
  return (
    <>
      {lines.map((segment, lineIdx) => {
        const tokens = segment.split(/(\/|⏸|｜|\|)/g);
        return (
          <React.Fragment key={lineIdx}>
            {lineIdx > 0 && <br />}
            {tokens.map((tok, i) => {
              if (tok === "/") {
                return (
                  <span
                    key={i}
                    style={{
                      display: "inline-block",
                      color: "#20e4f3",
                      fontWeight: 900,
                      margin: "0 4px",
                      textShadow: "0 0 10px rgba(32, 228, 243, 0.9)",
                    }}
                  >
                    /
                  </span>
                );
              }
              if (tok === "⏸") {
                return (
                  <span
                    key={i}
                    style={{
                      display: "inline-block",
                      fontSize: "0.72em",
                      verticalAlign: "middle",
                      margin: "0 4px",
                      padding: "1px 5px",
                      borderRadius: "6px",
                      background: "rgba(255, 49, 95, 0.28)",
                      border: "1px solid rgba(255, 110, 145, 0.85)",
                      color: "#ffd1dc",
                      lineHeight: 1.2,
                    }}
                  >
                    ⏸停
                  </span>
                );
              }
              if (tok === "｜" || tok === "|") {
                return (
                  <span
                    key={i}
                    style={{
                      display: "inline-block",
                      color: "#ff4df0",
                      fontWeight: 900,
                      margin: "0 5px",
                      textShadow: "0 0 10px rgba(255, 7, 232, 0.85)",
                    }}
                  >
                    ｜
                  </span>
                );
              }
              return <React.Fragment key={i}>{tok}</React.Fragment>;
            })}
          </React.Fragment>
        );
      })}
    </>
  );
}
