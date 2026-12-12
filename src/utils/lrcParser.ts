export interface LyricLine {
  time: number; // in seconds
  text: string;
}

export const parseLrc = (lrcString: string): LyricLine[] => {
  if (!lrcString) return [];
  const lines = lrcString.split(/\r?\n/);
  const result: LyricLine[] = [];

  // Match one or more timestamps like [mm:ss.xx], [mm:ss.xxx], [mm:ss:xx], [mm:ss]
  const timeRegexGlobal = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

  for (const rawLine of lines) {
    const matches = [...rawLine.matchAll(timeRegexGlobal)];
    if (matches.length === 0) continue;

    const text = rawLine.replace(timeRegexGlobal, "").trim();
    if (!text) continue;

    for (const match of matches) {
      const minutes = parseInt(match[1], 10);
      const seconds = parseInt(match[2], 10);
      let ms = 0;
      if (match[3]) {
        const msStr = match[3].padEnd(3, "0").slice(0, 3);
        ms = parseInt(msStr, 10);
      }
      const time = minutes * 60 + seconds + ms / 1000;
      result.push({ time, text });
    }
  }

  result.sort((a, b) => a.time - b.time);
  return result;
};
