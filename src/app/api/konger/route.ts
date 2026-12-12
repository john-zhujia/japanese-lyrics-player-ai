import { NextResponse } from "next/server";
import OpenAI from "openai";
import { isMetadataLyricLine } from "@/utils/jpPhonetics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type TranslitMode = "konger" | "pinyin" | "romaji";

export async function POST(req: Request) {
  try {
    const { lyrics, romalrc, mode, customApiKey } = await req.json();

    const apiKey =
      (typeof customApiKey === "string" && customApiKey.trim()) ||
      process.env.DEEPSEEK_API_KEY?.trim();

    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "未配置 DeepSeek API Key。请在「NO WAY HOME · 登录/设置」面板填入你的 DeepSeek Key，或在服务器环境变量中配置 DEEPSEEK_API_KEY。（注：有网易云自带罗马音的歌曲已支持免 Key 秒出精准空耳/汉语拼音！）",
        },
        { status: 400 }
      );
    }

    if (!lyrics) {
      return NextResponse.json(
        { error: "Lyrics are required" },
        { status: 400 }
      );
    }

    const parsedInput: string[] = Array.isArray(lyrics)
      ? lyrics.map(String)
      : JSON.parse(lyrics);

    const alignedRomaji: string[] = Array.isArray(romalrc)
      ? romalrc.map((r: unknown) => (typeof r === "string" ? r.trim() : ""))
      : [];

    const hasRomajiReference = alignedRomaji.some((r) => r.length > 0);
    const activeMode: TranslitMode =
      mode === "pinyin" || mode === "romaji" ? mode : "konger";

    // Build compact indexed input so the model never drifts line counts or wastes work on credit lines
    const structuredInput = parsedInput.map((text, idx) => {
      const isMeta = isMetadataLyricLine(text);
      const ref = alignedRomaji[idx] || "";
      if (isMeta) {
        return { i: idx, jp: "", ref: "" };
      }
      return hasRomajiReference
        ? { i: idx, jp: text.trim(), ref }
        : { i: idx, jp: text.trim() };
    });

    const openai = new OpenAI({
      baseURL: "https://api.deepseek.com",
      apiKey,
    });

    let prompt = "";
    let temperature = 0.2;

    if (activeMode === "romaji") {
      temperature = 0.1;
      prompt = `你是专业的日语歌词注音专家。请将下方每条日语歌词转换为标准平文式罗马音（Hepburn romanization），按词组加空格方便跟唱。

【硬性要求】：
1. 绝对不要翻译语义，严格按日语唱歌实际读音音译（如助词 は→wa、へ→e、を→o）。
2. 输入中 jp 为空字符串的行，输出也必须为空字符串 ""。
3. 歌曲里的原生英文词保持原样。
4. 仅输出合法 JSON：{"lines": ["第0行", "第1行", ...]}，数组长度必须严格等于 ${parsedInput.length}。

输入：
${JSON.stringify(structuredInput)}`;
    } else if (activeMode === "pinyin") {
      temperature = 0.15;
      prompt = `你是专门帮助中国歌迷学唱日语歌的“中式汉语拼音标音”专家。
传统英文罗马音对中国人不友好（容易把 e 读成鹅、把 r 读成日/热、把 shi/chi 读成卷舌音），请你把输入的日语歌词逐行转换成**中国人凭汉语拼音直觉一眼就能唱准**的“汉语拼音跟唱版”。

【拼写规则】：
1. 严格贴合普通话拼音直觉：
   - r 行一律写成 l（la / li / lu / lei / lo，绝不用 r！）
   - shi → xi，chi → qi，tsu → ci，fu → hu，wo → o
   - e 及带 e 韵母写成 ei（ei / tei / nei / sei / kei / mei / lei / dei / bei / pei / gei / zei / hei），防止读成“鹅”
   - sha/shu/sho → xia/xiu/xiao，cha/chu/cho → qia/qiu/qiao，ja/ju/jo → jia/jiu/jiao，yu → you
   - 双元音与长音自然合写（ai/kai/sai/tai/nai/lai，ou/kou/sou/tou/mou/you/xiao/jiao），拨音与前音合写（an/kan/san/tan/nan/xin/jin/sen/ten/kong/mong）
   - 促音用中点 · 标出小顿挫（如 yo ka·ta、ki·to、wa ka·tei）
2. 按日语自然词组用空格分隔，清晰好唱；若提供了 ref（官方罗马音参考），严格以 ref 的读音为准，结合 jp 做自然词组断句。
3. 输入中 jp 为空字符串的行，输出必须为 ""；原词中的英文词保持原样。
4. 仅输出合法 JSON：{"lines": ["第0行", "第1行", ...]}，长度必须严格等于 ${parsedInput.length}。

【示例】：
输入：[{"i":0,"jp":"夢ならばどれほどよかったでしょう"},{"i":1,"jp":"未だにあなたのことを夢にみる"}]
输出：{"lines":["you mei na la ba · do lei ho do · yo ka·ta dei xiao","yi ma da ni · a na ta no ko to o · you mei ni mi lu"]}

待处理歌词：
${JSON.stringify(structuredInput)}`;
    } else {
      temperature = 0.2;
      prompt = `你是顶级“KTV 日语歌精准中文跟唱（空耳）”专家。
核心唯一目标：**让完全不懂日语的中国人，照着你的中文汉字念出来就能唱得极其贴近原唱的发音与节奏**！绝不要为了玩梗搞笑牺牲准确度！

【五大声学硬规】：
1. **纯中文、零英文、零歧义**：
   - 结果只使用常用简体中文汉字、空格和少量节奏符号（促音顿挫用 \`·\`）；**严禁夹杂任何英文字母（绝不允许出现 ki米 这种写法）或假名**（原歌词本身是英文单词的除外）。
   - **严禁使用常见多音字和生僻字**（禁用：行、长、重、乐、着、得、还、弹、都、差、觉、露、给/可尽量避歧义）。
   - **严禁翻译语义**！只按发音音译！
2. **精准声母/韵母对应（中国人一读就准）**：
   - **r 行一律用 l 音汉字**：ra→拉、ri→里、ru→路、re→嘞、ro→洛（严禁用 日/热/如/若！）
   - **清浊与易错音**：shi→西、chi→七、tsu→呲、su→苏、fu→呼、wo→哦、ki→基、ke→克、te→贴、de→呆、ne→内、se→塞、me→美、ge→格、ze→贼、ji→吉、zu→祖、ya→呀、yu→优、yo→哟。
3. **合拍连读（一拍一字，绝不拖拍）**：
   - 双元音合并成单字：ai→爱/开/赛/太/乃/海/麦/来/代/盖/在；ei→诶/塞/忒/内/美/雷/呆；ou 长音合并成单字：ou→欧/扣/搜/透/诺/厚/莫/哟/漏/豆/够/肖/乔/就/丘/流（如 deshou→呆肖，不要拆成 德肖乌！）。
   - 拨音 n 尽量与前音合并成自然鼻音汉字（san→三、kan→坎、tan→坦、nan→南、shin→心、kin→金、min→民、rin→林、ten→天、sen→森、nen→年、en→恩、kon→空、son→松、mon→蒙、ron→龙），不要到处多拆一个“嗯”打乱节拍！
   - 促音停顿用中点 \`·\` 标出弹跳感（如 yokatta→哟卡·塔，kitto→基·托，zutto→祖·托）。
4. **自然词组空格断句**：
   - 结合日语原词 jp 的词组与气口，在词组之间加空格（每组 2~5 字），让人一眼就能跟上换气节奏。
   - ${
     hasRomajiReference
       ? "输入中已提供官方精准读音 ref，请**严格以 ref 的读音为准**（不要自行猜错汉字读音），结合 jp 的词组边界输出最顺口的 KTV 中文跟唱！"
       : "请先在每个对象的 r 字段推导出准确日语罗马音读音（确保不读错日语汉字），再在 k 字段写出精准中文跟唱空耳！"
   }
5. **严格行对齐**：
   - 输入中 jp 为空字符串的行，输出必须为 ""。
   - ${
     hasRomajiReference
       ? `仅输出合法 JSON：{"lines": ["第0行空耳", "第1行空耳", ...]}，数组长度严格等于 ${parsedInput.length}。`
       : `仅输出合法 JSON：{"items": [{"r": "第0行罗马音", "k": "第0行精准中文空耳"}, ...]}，数组长度严格等于 ${parsedInput.length}。`
   }

【高质量 KTV 跟唱示例】：
- 夢ならばどれほどよかったでしょう → 优美 拿拉巴 多嘞霍多 哟卡·塔 呆肖
- 未だにあなたのことを夢にみる → 一马达尼 啊拿塔诺 扣托哦 优美尼 米路
- 愛してる でも言えない → 爱西贴路 呆莫 一诶乃
- 君のそばにいたい → 基米诺 搜巴尼 一太
- ずっと忘れないで → 祖·托 哇苏嘞乃呆

待处理歌词（共 ${parsedInput.length} 行）：
${JSON.stringify(structuredInput)}`;
    }

    const completion = await openai.chat.completions.create({
      messages: [
        {
          role: "system",
          content:
            "You are a precision Japanese-to-Mandarin KTV vocal phonetics specialist. Output strictly valid JSON matching the requested schema and exact line count.",
        },
        { role: "user", content: prompt },
      ],
      model: "deepseek-chat",
      temperature,
      response_format: { type: "json_object" },
    });

    const resultText = completion.choices[0]?.message?.content || '{"lines":[]}';
    let kongerArray: string[] = [];

    try {
      const parsed = JSON.parse(resultText);
      if (Array.isArray(parsed?.items)) {
        kongerArray = parsed.items.map((item: unknown) => {
          if (item && typeof item === "object") {
            const obj = item as { k?: unknown; text?: unknown; line?: unknown };
            return String(obj.k ?? obj.text ?? obj.line ?? "");
          }
          return String(item ?? "");
        });
      } else if (Array.isArray(parsed?.lines)) {
        kongerArray = parsed.lines.map(String);
      } else if (Array.isArray(parsed)) {
        kongerArray = parsed.map(String);
      } else if (Array.isArray(parsed?.result)) {
        kongerArray = parsed.result.map(String);
      } else {
        const firstArr = Object.values(parsed).find((v) => Array.isArray(v));
        kongerArray = Array.isArray(firstArr) ? firstArr.map(String) : [];
      }
    } catch {
      console.warn("JSON parse failed, falling back to line split");
      kongerArray = resultText
        .replace(/[\[\]{}"]/g, "")
        .split(",")
        .map((s) => s.trim());
    }

    // Enforce exact length & ensure metadata lines stay clean empty strings
    const normalized = parsedInput.map((orig, idx) => {
      if (isMetadataLyricLine(orig)) return "";
      return (kongerArray[idx] || "").trim();
    });

    return NextResponse.json({ konger: normalized });
  } catch (error: unknown) {
    console.error("DeepSeek Error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "API 请求失败，请检查 DeepSeek API Key 或网络连接";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
