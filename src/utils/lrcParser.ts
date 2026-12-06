export interface LyricLine {
  time: number; // in seconds
  text: string;
}

export const parseLrc = (lrcString: string): LyricLine[] => {
  const lines = lrcString.split('\n');
  const result: LyricLine[] = [];
  
  // Match [mm:ss.xx] or [mm:ss.xxx]
  const timeRegex = /\[(\d{2}):(\d{2})\.(\d{2,3})\]/;
  
  for (const line of lines) {
    const match = timeRegex.exec(line);
    if (match) {
      const minutes = parseInt(match[1], 10);
      const seconds = parseInt(match[2], 10);
      let msStr = match[3];
      if (msStr.length === 2) msStr += '0'; // Handle .xx as .xx0
      const milliseconds = parseInt(msStr, 10);
      
      const time = minutes * 60 + seconds + milliseconds / 1000;
      const text = line.replace(timeRegex, '').trim();
      
      // Some lyrics have empty text, keep them if you want spacing, or filter them out
      if (text) {
        result.push({ time, text });
      }
    }
  }
  
  return result;
};
