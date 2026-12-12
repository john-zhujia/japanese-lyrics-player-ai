// Acoustic Japanese -> Chinese Sing-Along (中文空耳) & Mandarin Pinyin (汉语拼音跟唱) engine.
// Designed specifically for Chinese speakers singing Japanese songs:
// - Uses official Netease `romalrc` (or kana/romaji text) for 100% kanji reading accuracy
// - Merges Japanese diphthongs (ai, ei, ou) & nasal codas (an, in, un, en, on) so 1 beat = 1 char
// - Avoids ambiguous Chinese polyphones (行/长/重/乐/得/着/还) and never leaks English letters into Konger
// - Maps Japanese alveolar flap `r` -> Mandarin `l` (拉/里/路/嘞/洛) and `shi/chi` -> `西/七` (xi/qi)

const METADATA_LINE_RE =
  /^\s*(作[词詞]|作曲|[编編]曲|制作人|演唱|歌手|和声|混音|母带|录音|吉他|贝斯|鼓|弦乐|监制|出品|词|曲|编|原唱|翻唱|OP|ED|Lyrics|Composer|Arranger|Vocal|Music|Mix|Mastering)\s*[:：\/]/i;

export function isMetadataLyricLine(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  return METADATA_LINE_RE.test(trimmed);
}

// Hiragana / Katakana -> space-separated romaji morae (fallback if a line is pure kana without romalrc)
const KANA_DIGRAPHS: Record<string, string> = {
  きゃ: "kya", きゅ: "kyu", きょ: "kyo",
  しゃ: "sha", しゅ: "shu", しょ: "sho",
  ちゃ: "cha", ちゅ: "chu", ちょ: "cho",
  にゃ: "nya", にゅ: "nyu", にょ: "nyo",
  ひゃ: "hya", ひゅ: "hyu", ひょ: "hyo",
  みゃ: "mya", みゅ: "myu", みょ: "myo",
  りゃ: "rya", りゅ: "ryu", りょ: "ryo",
  ぎゃ: "gya", ぎゅ: "gyu", ぎょ: "gyo",
  じゃ: "ja",  じゅ: "ju",  じょ: "jo",
  ぢゃ: "ja",  ぢゅ: "ju",  ぢょ: "jo",
  びゃ: "bya", びゅ: "byu", びょ: "byo",
  ぴゃ: "pya", ぴゅ: "pyu", ぴょ: "pyo",
  ふぁ: "fa",  ふぃ: "fi",  ふぇ: "fe",  ふぉ: "fo",
  てぃ: "ti",  でぃ: "di",  ゔぁ: "va",  ゔぃ: "vi",  ゔぇ: "ve",  ゔぉ: "vo",
  しぇ: "she", ちぇ: "che", じぇ: "je",  うぃ: "wi",  うぇ: "we",  うぉ: "wo",
};

const KANA_SINGLES: Record<string, string> = {
  あ: "a",  い: "i",  う: "u",  え: "e",  お: "o",
  か: "ka", き: "ki", く: "ku", け: "ke", こ: "ko",
  さ: "sa", し: "shi", す: "su", せ: "se", そ: "so",
  た: "ta", ち: "chi", つ: "tsu", て: "te", と: "to",
  な: "na", に: "ni", ぬ: "nu", ね: "ne", の: "no",
  は: "ha", ひ: "hi", ふ: "fu", へ: "he", ほ: "ho",
  ま: "ma", み: "mi", む: "mu", め: "me", も: "mo",
  や: "ya", ゆ: "yu", よ: "yo",
  ら: "ra", り: "ri", る: "ru", れ: "re", ろ: "ro",
  わ: "wa", を: "o",  ん: "n",
  が: "ga", ぎ: "gi", ぐ: "gu", げ: "ge", ご: "go",
  ざ: "za", じ: "ji", ず: "zu", ぜ: "ze", ぞ: "zo",
  だ: "da", ぢ: "ji", づ: "zu", で: "de", ど: "do",
  ば: "ba", び: "bi", ぶ: "bu", べ: "be", ぼ: "bo",
  ぱ: "pa", ぴ: "pi", ぷ: "pu", ぺ: "pe", ぽ: "po",
  ぁ: "a",  ぃ: "i",  ぅ: "u",  ぇ: "e",  ぉ: "o",
  ゃ: "ya", ゅ: "yu", ょ: "yo", ゔ: "vu",
};

function katakanaToHiragana(str: string): string {
  return str.replace(/[\u30a1-\u30f6]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60)
  );
}

export function kanaOnlyToRomaji(input: string): string {
  const hira = katakanaToHiragana(input);
  const out: string[] = [];
  for (let i = 0; i < hira.length; i++) {
    const ch = hira[i];
    if (ch === "っ") {
      out.push("Q"); // geminate marker applied to next mora
      continue;
    }
    if (ch === "ー") {
      // prolong previous vowel
      const prev = out[out.length - 1];
      if (prev && /[aeiou]$/.test(prev)) {
        out.push(prev[prev.length - 1]);
      }
      continue;
    }
    const pair = hira.slice(i, i + 2);
    if (KANA_DIGRAPHS[pair]) {
      out.push(KANA_DIGRAPHS[pair]);
      i++;
      continue;
    }
    if (KANA_SINGLES[ch]) {
      out.push(KANA_SINGLES[ch]);
      continue;
    }
  }
  return out.join(" ").replace(/Q (\w)/g, "$1$1");
}

// Single mora -> cleanest unambiguous Mandarin sing-along character
const MORA_TO_HANZI: Record<string, string> = {
  // Vowels
  a: "啊", i: "一", u: "乌", e: "诶", o: "哦", n: "嗯",
  // K-row
  ka: "卡", ki: "基", ku: "库", ke: "克", ko: "扣",
  // S-row
  sa: "萨", shi: "西", su: "苏", se: "塞", so: "搜",
  // T-row
  ta: "塔", chi: "七", tsu: "呲", te: "贴", to: "托",
  // N-row
  na: "拿", ni: "尼", nu: "努", ne: "内", no: "诺",
  // H-row
  ha: "哈", hi: "希", fu: "呼", he: "黑", ho: "霍",
  // M-row
  ma: "马", mi: "米", mu: "木", me: "美", mo: "莫",
  // Y-row
  ya: "呀", yu: "优", yo: "哟",
  // R-row (Mandarin L is far closer to Japanese alveolar flap /ɾ/ than Mandarin R!)
  ra: "拉", ri: "里", ru: "路", re: "嘞", ro: "洛",
  // W-row
  wa: "哇", wi: "威", we: "喂", wo: "哦",
  // G-row
  ga: "嘎", gi: "给", gu: "古", ge: "格", go: "高",
  // Z-row
  za: "扎", ji: "吉", zu: "祖", ze: "贼", zo: "佐",
  // D-row
  da: "达", de: "呆", do: "多",
  // B-row
  ba: "巴", bi: "比", bu: "布", be: "贝", bo: "波",
  // P-row
  pa: "帕", pi: "皮", pu: "普", pe: "佩", po: "坡",
  // Yōon (palatalized digraphs)
  kya: "卡亚", kyu: "丘", kyo: "丘",
  sha: "夏", shu: "休", sho: "肖", she: "谢",
  cha: "恰", chu: "秋", cho: "乔", che: "切",
  nya: "尼亚", nyu: "纽", nyo: "尼哟",
  hya: "希亚", hyu: "休", hyo: "希哟",
  mya: "米亚", myu: "缪", myo: "妙",
  rya: "利亚", ryu: "流", ryo: "辽",
  gya: "嘎亚", gyu: "久", gyo: "娇",
  ja: "佳", ju: "就", jo: "就", je: "杰",
  bya: "比亚", byu: "比优", byo: "标",
  pya: "皮亚", pyu: "皮优", pyo: "飘",
  // Loanword morae
  fa: "发", fi: "菲", fe: "飞", fo: "佛",
  ti: "提", di: "迪", tu: "图", du: "杜",
  va: "娃", vi: "维", vu: "乌", ve: "喂", vo: "沃",
  tsa: "擦", tsi: "呲", tse: "策", tso: "错",
};

// Merged rhythmic compounds (diphthongs ai/ei/ou + nasal codas an/in/un/en/on)
// Keeps singing beats crisp (1 character per Japanese musical syllable glide!)
const COMPOUND_TO_HANZI: Record<string, string> = {
  // -ai (smooth diphthong)
  ai: "爱", kai: "开", sai: "赛", tai: "太", nai: "乃",
  hai: "海", mai: "麦", rai: "来", wai: "外", gai: "盖",
  zai: "在", dai: "代", bai: "拜", pai: "派", shai: "晒",
  chai: "拆", jai: "杰", fai: "法爱",
  // -ei (long ē)
  ei: "诶", kei: "K", sei: "塞", tei: "忒", nei: "内",
  hei: "黑", mei: "美", rei: "雷", gei: "给", zei: "贼",
  dei: "呆", bei: "贝", pei: "佩",
  // -ou (long ō — very common in Japanese songs: deshou, youni, mou, arigatou)
  ou: "欧", kou: "扣", sou: "搜", tou: "透", nou: "诺",
  hou: "厚", mou: "莫", you: "哟", rou: "漏", gou: "够",
  zou: "走", dou: "豆", bou: "博", pou: "坡",
  shou: "肖", chou: "乔", jou: "就", kyou: "丘", ryou: "流",
  myou: "妙", byou: "标", pyou: "飘", hyou: "希哟", gyou: "娇",
  // -an (nasal)
  an: "安", kan: "坎", san: "三", tan: "坦", nan: "南",
  han: "汉", man: "曼", ran: "兰", wan: "湾", gan: "甘",
  zan: "赞", dan: "丹", ban: "班", pan: "潘", yan: "彦",
  shan: "山", chan: "强", jan: "江", fan: "凡",
  // -in (nasal)
  in: "因", kin: "金", shin: "心", chin: "亲", nin: "宁",
  hin: "欣", min: "民", rin: "林", gin: "银", jin: "金",
  bin: "宾", pin: "品", fin: "芬", tin: "听", din: "丁",
  // -un (nasal)
  un: "温", kun: "昆", sun: "孙", tsun: "村", nun: "嫩",
  fun: "芬", mun: "门", run: "伦", gun: "滚", zun: "尊",
  bun: "本", pun: "喷", shun: "顺", chun: "春", jun: "君",
  yun: "云", kyun: "群", ryun: "伦",
  // -en (nasal)
  en: "恩", ken: "肯", sen: "森", ten: "天", nen: "年",
  hen: "狠", men: "门", ren: "连", gen: "根", zen: "怎",
  den: "电", ben: "本", pen: "喷", shen: "深", chen: "陈",
  jen: "真", fen: "芬", wen: "温",
  // -on (nasal)
  on: "翁", kon: "空", son: "松", ton: "通", non: "农",
  hon: "红", mon: "蒙", ron: "龙", yon: "永", gon: "公",
  zon: "宗", don: "东", bon: "邦", pon: "彭",
  shon: "兄", chon: "冲", jon: "中", kyon: "穷", ryon: "龙",
};

// Replace kei -> 给 (strictly pure Chinese, zero English letters!)
COMPOUND_TO_HANZI.kei = "给";

// Chinese Pinyin-style reading table (super intuitive for Chinese speakers who find Hepburn Romaji hard!)
const MORA_TO_PINYIN: Record<string, string> = {
  a: "a", i: "yi", u: "wu", e: "ei", o: "o", n: "en",
  ka: "ka", ki: "ki", ku: "ku", ke: "kei", ko: "ko",
  sa: "sa", shi: "xi", su: "su", se: "sei", so: "so",
  ta: "ta", chi: "qi", tsu: "ci", te: "tei", to: "to",
  na: "na", ni: "ni", nu: "nu", ne: "nei", no: "no",
  ha: "ha", hi: "xi", fu: "hu", he: "hei", ho: "ho",
  ma: "ma", mi: "mi", mu: "mu", me: "mei", mo: "mo",
  ya: "ya", yu: "you", yo: "yo",
  ra: "la", ri: "li", ru: "lu", re: "lei", ro: "lo",
  wa: "wa", wi: "wi", we: "wei", wo: "o",
  ga: "ga", gi: "gi", gu: "gu", ge: "gei", go: "go",
  za: "za", ji: "ji", zu: "zu", ze: "zei", zo: "zo",
  da: "da", de: "dei", do: "do",
  ba: "ba", bi: "bi", bu: "bu", be: "bei", bo: "bo",
  pa: "pa", pi: "pi", pu: "pu", pe: "pei", po: "po",
  kya: "kia", kyu: "kiu", kyo: "kio",
  sha: "xia", shu: "xiu", sho: "xiao", she: "xie",
  cha: "qia", chu: "qiu", cho: "qiao", che: "qie",
  nya: "nia", nyu: "niu", nyo: "nio",
  hya: "xia", hyu: "xiu", hyo: "xio",
  mya: "mia", myu: "miu", myo: "miao",
  rya: "lia", ryu: "liu", ryo: "liao",
  gya: "gia", gyu: "giu", gyo: "gio",
  ja: "jia", ju: "jiu", jo: "jiao", je: "jie",
  bya: "bia", byu: "biu", byo: "biao",
  pya: "pia", pyu: "piu", pyo: "piao",
  fa: "fa", fi: "fei", fe: "fei", fo: "fo",
  ti: "ti", di: "di", tu: "tu", du: "du",
  va: "wa", vi: "wei", vu: "wu", ve: "wei", vo: "wo",
  tsa: "ca", tsi: "ci", tse: "cei", tso: "co",
};

const COMPOUND_TO_PINYIN: Record<string, string> = {
  ai: "ai", kai: "kai", sai: "sai", tai: "tai", nai: "nai",
  hai: "hai", mai: "mai", rai: "lai", wai: "wai", gai: "gai",
  zai: "zai", dai: "dai", bai: "bai", pai: "pai", shai: "xiai",
  chai: "qiai", jai: "jiai",
  ei: "ei", kei: "kei", sei: "sei", tei: "tei", nei: "nei",
  hei: "hei", mei: "mei", rei: "lei", gei: "gei", zei: "zei",
  dei: "dei", bei: "bei", pei: "pei",
  ou: "ou", kou: "kou", sou: "sou", tou: "tou", nou: "nou",
  hou: "hou", mou: "mou", you: "you", rou: "lou", gou: "gou",
  zou: "zou", dou: "dou", bou: "bou", pou: "pou",
  shou: "xiao", chou: "qiao", jou: "jiao", kyou: "kiou", ryou: "liou",
  myou: "miao", byou: "biao", pyou: "piao",
  an: "an", kan: "kan", san: "san", tan: "tan", nan: "nan",
  han: "han", man: "man", ran: "lan", wan: "wan", gan: "gan",
  zan: "zan", dan: "dan", ban: "ban", pan: "pan", yan: "yan",
  shan: "xian", chan: "qian", jan: "jian", fan: "fan",
  in: "yin", kin: "kin", shin: "xin", chin: "qin", nin: "nin",
  hin: "xin", min: "min", rin: "lin", gin: "gin", jin: "jin",
  bin: "bin", pin: "pin", fin: "fin",
  un: "wun", kun: "kun", sun: "sun", tsun: "cun", nun: "nun",
  fun: "hun", mun: "mun", run: "lun", gun: "gun", zun: "zun",
  bun: "bun", pun: "pun", shun: "xun", chun: "qun", jun: "jun",
  yun: "yun",
  en: "en", ken: "ken", sen: "sen", ten: "ten", nen: "nen",
  hen: "hen", men: "men", ren: "len", gen: "gen", zen: "zen",
  den: "den", ben: "ben", pen: "pen",
  on: "ong", kon: "kong", son: "song", ton: "tong", non: "nong",
  hon: "hong", mon: "mong", ron: "long", yon: "yong", gon: "gong",
  zon: "zong", don: "dong", bon: "bong", pon: "pong",
  shon: "xiong", chon: "qiong", jon: "jiong",
};

interface ParsedMora {
  base: string;
  geminate?: boolean;
  raw?: boolean; // preserved English word or punctuation
}

function normalizeSingleToken(rawToken: string): { base: string; geminate: boolean } | null {
  let t = rawToken.toLowerCase().replace(/^'+|'+$/g, "");
  if (!t) return null;

  let geminate = false;
  // Detect Japanese geminate consonant (促音): tta, tto, tte, kka, ppa, ssa, tchi, sshi, ttsu, etc.
  if (t.startsWith("tch") && t.length > 3) {
    geminate = true;
    t = t.slice(1);
  } else if (t.length >= 3 && t[0] === t[1] && /[kstpbdgzjchfmr]/.test(t[0])) {
    geminate = true;
    t = t.slice(1);
  }

  // Normalize Kunrei-shiki & Netease romalrc variants -> canonical Hepburn
  const aliases: Record<string, string> = {
    sya: "sha", syu: "shu", syo: "sho", sye: "she",
    tya: "cha", tyu: "chu", tyo: "cho", tye: "che",
    jya: "ja", jyu: "ju", jyo: "jo", jye: "je",
    zya: "ja", zyu: "ju", zyo: "jo",
    dya: "ja", dyu: "ju", dyo: "jo",
    si: "shi", zi: "ji", di: "ji", du: "zu", hu: "fu",
    cya: "cha", cyu: "chu", cyo: "cho",
    nn: "n", m: "n",
  };
  if (aliases[t]) {
    t = aliases[t];
  }

  if (MORA_TO_HANZI[t]) {
    return { base: t, geminate };
  }
  return null;
}

// Split a joined Japanese romaji word (e.g. "yume", "naraba", "yokatta", "deshou") into morae
const SORTED_MORA_KEYS = [
  ...Object.keys(MORA_TO_HANZI),
  "sya", "syu", "syo", "tya", "tyu", "tyo", "jya", "jyu", "jyo",
  "zya", "zyu", "zyo", "dya", "dyu", "dyo", "si", "zi", "hu", "nn",
].sort((a, b) => b.length - a.length);

function splitWordIntoMorae(word: string): ParsedMora[] | null {
  const direct = normalizeSingleToken(word);
  if (direct) return [direct];

  // Try greedy Japanese mora decomposition
  const clean = word.toLowerCase().replace(/['’\-]/g, "");
  if (!/^[a-z]+$/.test(clean)) return null;

  const result: ParsedMora[] = [];
  let i = 0;
  while (i < clean.length) {
    let geminate = false;
    // Check geminate before consuming next mora
    if (clean.slice(i, i + 3) === "tch") {
      geminate = true;
      i += 1;
    } else if (
      i + 2 < clean.length &&
      clean[i] === clean[i + 1] &&
      /[kstpbdgzjchfmr]/.test(clean[i]) &&
      clean[i] !== "n"
    ) {
      geminate = true;
      i += 1;
    }

    let matched = "";
    for (const key of SORTED_MORA_KEYS) {
      if (clean.startsWith(key, i)) {
        // Don't match standalone 'n' if followed by a vowel or 'y' (e.g., na/ni/nu/ne/no/nya)
        if (key === "n" && i + 1 < clean.length && /[aiueoy]/.test(clean[i + 1])) {
          continue;
        }
        matched = key;
        break;
      }
    }

    if (!matched) {
      return null; // Not pure Japanese romaji (likely an English lyric word like "love" / "dream")
    }
    const norm = normalizeSingleToken(matched);
    if (!norm) return null;
    result.push({ base: norm.base, geminate: geminate || norm.geminate });
    i += matched.length;
  }

  return result.length > 0 ? result : null;
}

function mergeMorae(morae: ParsedMora[]): ParsedMora[] {
  // Avoid merging across common Japanese particle/verb boundaries (ga+i, re+i, te+i, de+i, wa+i)
  const SKIP_AI_EI_MERGE = new Set(["ga", "re", "te", "de", "wa", "ba", "da"]);

  const merged: ParsedMora[] = [];
  for (let i = 0; i < morae.length; i++) {
    const cur = morae[i];
    if (cur.raw) {
      merged.push(cur);
      continue;
    }
    const next = morae[i + 1];
    if (next && !next.raw && !next.geminate) {
      const combined = cur.base + next.base;
      const isLongO = cur.base.endsWith("o") && next.base === "u";
      const isAiEi =
        !cur.geminate &&
        !SKIP_AI_EI_MERGE.has(cur.base) &&
        ((cur.base.endsWith("a") && next.base === "i") ||
          (cur.base.endsWith("e") && next.base === "i"));
      const isNasal = next.base === "n" && /[aiueo]$/.test(cur.base);

      if ((isLongO || isAiEi || isNasal) && COMPOUND_TO_HANZI[combined]) {
        merged.push({ base: combined, geminate: cur.geminate });
        i++;
        continue;
      }
    }
    merged.push(cur);
  }
  return merged;
}

/**
 * Converts a Netease `romalrc` line (or Hepburn/Kunrei romaji string) into
 * crisp, rhythm-preserving Chinese Konger (中文空耳) or Mandarin Pinyin sing-along (汉语拼音跟唱).
 */
export function convertRomajiLine(
  romajiLine: string,
  target: "konger" | "pinyin"
): string {
  const trimmed = romajiLine.trim();
  if (!trimmed) return "";

  const tokens = trimmed.split(/\s+/);
  // Detect whether input is Netease mora-spaced format (most tokens are 1-3 chars like `yu me na ra ba`)
  const shortCount = tokens.filter((t) => t.length <= 3).length;
  const isMoraSpaced = tokens.length >= 4 && shortCount / tokens.length >= 0.72;

  if (isMoraSpaced) {
    // Parse all tokens sequentially so adjacent morae (`na` + `i`, `syo` + `u`, `e` + `n`) merge smoothly
    const flat: ParsedMora[] = [];
    for (const raw of tokens) {
      const m = splitWordIntoMorae(raw);
      if (m) {
        flat.push(...m);
      } else {
        flat.push({ base: raw, raw: true });
      }
    }
    const merged = mergeMorae(flat);
    return formatMergedMorae(merged, target, true);
  }

  // Word-spaced romaji (preserves natural word boundaries!)
  const renderedWords: string[] = [];
  for (const word of tokens) {
    const m = splitWordIntoMorae(word);
    if (!m) {
      renderedWords.push(word);
      continue;
    }
    const merged = mergeMorae(m);
    renderedWords.push(formatMergedMorae(merged, target, false));
  }
  return renderedWords.join(" ").replace(/\s+/g, " ").trim();
}

function formatMergedMorae(
  merged: ParsedMora[],
  target: "konger" | "pinyin",
  addRhythmSpaces: boolean
): string {
  const parts: string[] = [];

  for (let i = 0; i < merged.length; i++) {
    const item = merged[i];
    if (item.raw) {
      parts.push(item.base);
      continue;
    }

    const mapped =
      target === "konger"
        ? COMPOUND_TO_HANZI[item.base] || MORA_TO_HANZI[item.base] || item.base
        : COMPOUND_TO_PINYIN[item.base] || MORA_TO_PINYIN[item.base] || item.base;

    const piece = item.geminate ? `·${mapped}` : mapped;
    parts.push(piece);
  }

  if (target === "pinyin") {
    return parts.join(" ").replace(/\s+·/g, "·");
  }

  if (!addRhythmSpaces) {
    return parts.join("");
  }

  // For mora-spaced Netease romalrc, group Chinese Konger gently into breathable phrases
  // (break lightly after common Japanese particles or every 4-5 chars so eyes track effortlessly!)
  let out = "";
  let chunkLen = 0;
  for (let i = 0; i < merged.length; i++) {
    const item = merged[i];
    const txt = parts[i];
    if (item.raw) {
      out += (out && !out.endsWith(" ") ? " " : "") + txt + " ";
      chunkLen = 0;
      continue;
    }
    out += txt;
    chunkLen += 1;

    const isNaturalPause =
      item.base === "wo" ||
      item.base === "no" ||
      item.base === "ni" ||
      item.base === "ga" ||
      item.base === "wa" ||
      item.base === "mo" ||
      item.base === "to" ||
      item.base === "ba";

    const remaining = merged.length - 1 - i;
    // Never leave an orphan 1-syllable trailing tail (like "...呆 肖" or "...扣托 哦")
    if (
      remaining >= 2 &&
      !merged[i + 1].geminate &&
      ((isNaturalPause && chunkLen >= 3) || chunkLen >= 5)
    ) {
      out += " ";
      chunkLen = 0;
    }
  }
  return out.replace(/\s+/g, " ").trim();
}
