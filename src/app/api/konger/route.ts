import { NextResponse } from 'next/server';
import OpenAI from 'openai';

export async function POST(req: Request) {
  try {
    const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: '服务器未配置 DEEPSEEK_API_KEY，请在 .env.local 中配置后重启服务' },
        { status: 500 }
      );
    }

    const openai = new OpenAI({
      baseURL: 'https://api.deepseek.com',
      apiKey,
    });

    const { lyrics, mode } = await req.json();

    if (!lyrics) {
      return NextResponse.json({ error: 'Lyrics are required' }, { status: 400 });
    }

    let prompt = "";
    
    if (mode === 'romaji') {
      prompt = `
你是一个专业的日语语言学家。
你的任务是将提供的日语歌词纯音译成平文式罗马音（Hepburn romanization）。

【极其严格的要求】：
1. 绝对不要进行语义翻译！必须完全按发音音译！
2. 绝对不能在结果中包含任何汉字、片假名或平假名。**只能输出纯英文字母（全小写）的罗马音**！
3. **必须输出合法的 JSON 数组格式**（Array of Strings）。数组中的每个元素对应一行日语歌词的罗马音。不能有任何其他多余文本！

【示例】：
输入：
["愛してる", "でも言えない", "君のそばにいたい"]
输出：
["aishiteru", "demo ienai", "kimi no soba ni itai"]

下面是你要转换的日文原词（JSON 数组格式）：
${lyrics}
`;
    } else {
      prompt = `
你是一个精通二次元文化和音韵学的“空耳”大师。
你的任务是将提供的日语歌词，根据发音纯音译成发音最相近的中文汉字（空耳）。

为了保证发音极度准确，请在内部严格遵循以下步骤：
1. **提取罗马音**：精准识别日语歌词的发音转换为正确的罗马音。
2. **罗马音映射拼音**：将罗马音映射到最接近的中文拼音。例如：'shi' 映射为 'xi'，'te' 映射为 'tie'。
3. **拼音转汉字**：根据拼音生成实际的汉字。保留搞笑、鬼畜和二次元风格。

【极其严格的要求】：
1. 绝对不要进行语义翻译！必须完全按发音音译！
2. 绝对不能在结果中包含任何片假名、平假名、罗马音、英文或标点符号，**只能输出纯中文汉字**！
3. **必须输出合法的 JSON 数组格式**（Array of Strings）。数组中的每个元素对应一行日语歌词的中文空耳。不能有任何其他多余文本！

【示例】：
输入：
["愛してる", "でも言えない", "君のそばにいたい"]
输出：
["阿姨洗铁路", "呆毛以爱哪以", "ki米弄搜巴尼一塔以"]

下面是你要转换的日文原词（JSON 数组格式）：
${lyrics}
`;
    }


    const completion = await openai.chat.completions.create({
      messages: [{ role: "system", content: "You are a helpful assistant that only outputs JSON arrays." }, { role: "user", content: prompt }],
      model: "deepseek-chat",
      temperature: 0.7,
      response_format: { type: "json_object" }
    });

    let resultText = completion.choices[0].message.content || '[]';
    // DeepSeek might return it wrapped in an object like {"konger": [...]} if response_format is json_object,
    // or just an array. To be safe, we parse it.
    let kongerArray: string[] = [];
    try {
      const parsed = JSON.parse(resultText);
      if (Array.isArray(parsed)) {
        kongerArray = parsed;
      } else if (parsed.result && Array.isArray(parsed.result)) {
        kongerArray = parsed.result;
      } else {
        // Fallback to taking values if it returned an object
        kongerArray = Object.values(parsed).find(v => Array.isArray(v)) as string[] || [];
      }
    } catch (e) {
      // If parsing fails, fallback to string splitting
      console.warn("JSON parse failed, falling back to split");
      kongerArray = resultText.replace(/[\[\]"]/g, '').split(',').map(s => s.trim());
    }

    return NextResponse.json({ konger: kongerArray });
  } catch (error: any) {
    console.error('DeepSeek Error:', error);
    // return status 500 with actual error message to front end
    return NextResponse.json({ error: error.message || 'API 请求失败，请检查 API Key 或网络' }, { status: 500 });
  }
}
