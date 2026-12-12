import { NextResponse } from "next/server";
import OpenAI from "openai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const { lyrics, mode, customApiKey } = await req.json();

    const apiKey =
      (typeof customApiKey === "string" && customApiKey.trim()) ||
      process.env.DEEPSEEK_API_KEY?.trim();

    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "未配置 DeepSeek API Key。请在 EARTH-65 设置面板填入你的 DeepSeek Key，或在服务器环境变量中配置 DEEPSEEK_API_KEY。",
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

    const openai = new OpenAI({
      baseURL: "https://api.deepseek.com",
      apiKey,
    });

    const parsedInput: string[] = Array.isArray(lyrics)
      ? lyrics
      : JSON.parse(lyrics);

    const prompt =
      mode === "romaji"
        ? `你是一个专业的日语语言学家。
请将输入的日语歌词数组，严格按行一一对应音译成平文式罗马音（Hepburn romanization）。

【要求】：
1. 绝对不要翻译语义，严格按发音音译。
2. 只输出纯小写英文字母与空格，不要包含任何日文假名或汉字。
3. 必须输出一个合法的 JSON 对象，格式为：{"lines": ["第一行罗马音", "第二行罗马音", ...]}
4. lines 数组的长度必须与输入数组完全一致（共 ${parsedInput.length} 行）。

输入歌词 JSON 数组：
${JSON.stringify(parsedInput)}`
        : `你是一个精通二次元文化和日语语音学的“空耳”大师。
请将输入的日语歌词数组，严格按行一一对应音译成发音最接近的中文空耳汉字。

【要求】：
1. 先在脑中转为准确罗马音，再映射为最接近发音的中文汉字（可带适度趣味/二次元空耳风格）。
2. 绝对不要翻译语义！结果中尽量只用中文汉字与空格，不要保留假名。
3. 必须输出一个合法的 JSON 对象，格式为：{"lines": ["第一行空耳", "第二行空耳", ...]}
4. lines 数组的长度必须与输入数组完全一致（共 ${parsedInput.length} 行）。

【示例】：
输入：["愛してる", "でも言えない", "君のそばにいたい"]
输出：{"lines": ["阿姨洗铁路", "呆毛以爱哪以", "ki米弄搜巴尼一塔以"]}

输入歌词 JSON 数组：
${JSON.stringify(parsedInput)}`;

    const completion = await openai.chat.completions.create({
      messages: [
        {
          role: "system",
          content:
            'You are a precise Japanese phonetic transliteration assistant. Always respond with valid JSON of the form {"lines": [...]}.',
        },
        { role: "user", content: prompt },
      ],
      model: "deepseek-chat",
      temperature: mode === "romaji" ? 0.2 : 0.7,
      response_format: { type: "json_object" },
    });

    const resultText = completion.choices[0]?.message?.content || '{"lines":[]}';
    let kongerArray: string[] = [];

    try {
      const parsed = JSON.parse(resultText);
      if (Array.isArray(parsed)) {
        kongerArray = parsed.map(String);
      } else if (Array.isArray(parsed.lines)) {
        kongerArray = parsed.lines.map(String);
      } else if (Array.isArray(parsed.result)) {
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
        .map((s) => s.trim())
        .filter(Boolean);
    }

    return NextResponse.json({ konger: kongerArray });
  } catch (error: unknown) {
    console.error("DeepSeek Error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "API 请求失败，请检查 DeepSeek API Key 或网络连接";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
