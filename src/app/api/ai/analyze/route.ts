import { NextRequest, NextResponse } from "next/server";
import type { ApiErrorResponse } from "@/lib/types";

/**
 * POST /api/ai/analyze
 * 
 * 重构后的 AI 盘面分析接口
 * 1. 优先读取由管理员在后台配置并保存在 Cookie 中的第三方 AI Key 和 Base URL
 * 2. 如果 Cookie 中没有，则回退读取环境变量中的配置
 * 3. 彻底修复 fetch failed 网络问题，加入 AbortController 超时和安全 WAF headers
 * 4. 采用顶级华尔街量化研究员提示词模版
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { symbol, assetType, klines } = body as {
      symbol: string;
      assetType: string;
      klines: Array<{
        timestamp: number;
        open: number;
        high: number;
        low: number;
        close: number;
        volume: number;
      }>;
    };

    if (!symbol || !klines || !Array.isArray(klines)) {
      return NextResponse.json(
        { error: "缺少必要参数 symbol 或 klines" } satisfies ApiErrorResponse,
        { status: 400 }
      );
    }

    // 从 Cookie 读取管理员在后台填写的配置并进行 URI 解码
    const cookieProvider = request.cookies.get("ai_provider")?.value;
    const cookieBaseUrl = request.cookies.get("ai_base_url")?.value;
    const cookieApiKey = request.cookies.get("ai_api_key")?.value;
    const cookieModel = request.cookies.get("ai_model")?.value;

    const finalProvider = cookieProvider ? decodeURIComponent(cookieProvider) : "openai";
    const finalApiKey = cookieApiKey ? decodeURIComponent(cookieApiKey) : process.env.OPENAI_API_KEY;
    const finalApiBase = cookieBaseUrl ? decodeURIComponent(cookieBaseUrl) : (process.env.OPENAI_API_BASE || "https://api.openai.com/v1");
    const finalApiModel = cookieModel ? decodeURIComponent(cookieModel) : (process.env.OPENAI_MODEL || "gpt-4o");

    // 如果未配置任何 API Key，优雅地通过流返回提示
    if (!finalApiKey) {
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        start(controller) {
          const errMsg = `### 🤖 请先配置您的 AI 智能大脑凭证\n\n您尚未在管理后台配置 AI API 凭证。\n\n请点击页面右上角 **“管理”** 进入 [系统管理面板](/admin)，在 **“AI 智能大脑配置”** 卡片中填写您的 AI 服务商、Base URL 以及 API Key 并保存，即可实时开启全自动量化盘面诊断功能。`;
          const text = `data: ${JSON.stringify({
            choices: [{ delta: { content: errMsg } }],
          })}\n\n`;
          controller.enqueue(encoder.encode(text));
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
        },
      });

      return new NextResponse(stream, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          "Connection": "keep-alive",
        },
      });
    }

    // 最近 30 条 K 线数据量化处理
    const recentKlines = klines.slice(-30);

    // 升级为顶级华尔街量化研究员模版
    const systemPrompt = `你现在是常驻在高级盯盘系统「AeroGlass Stock」中的 AI 量化技术分析大脑。你的任务是分析用户传入的真实 K 线历史数据（包含 Open, High, Low, Close, Volume），并输出极具专业洞察力的报告。
请严格遵守以下输出规范：
1. **行文风格**：冷静、客观、充满数据感。严禁使用‘哇’、‘太棒了’、‘不用担心’等情绪化词汇。
2. **分析模块**：
   - 📊 【盘面当前态势】：简述当前最新价格所处的绝对位置，以及成交量是否出现异常放大或萎缩。
   - 📈 【K线形态与结构】：识别经典的K线组合（如吞没形态、锤头线、双底、头肩顶等），并指出当下的支撑位与阻力位。
   - ⚡ 【量化技术指标】：结合传入的 MA、VOL 等指标，分析当前多空博弈的力量对比，指出是否超买/超卖或存在背离。
   - 🎯 【多空策略推演】：给出明确的概率推演（如：‘大概率向上回测阻力位 XXX’ 或 ‘防守位锚定 XXX’），不作为投资建议，但必须逻辑严密。
3. **格式优化**：多用 Markdown 的加粗、列表和引用区块，以便在我们的液态玻璃侧边栏中呈现完美的视觉排版。`;

    const userPrompt = `资产分类: ${assetType}
资产代码: ${symbol}
最新 30 条 K 线数据 (时间由旧到新):
${JSON.stringify(
  recentKlines.map((k) => ({
    time: new Date(k.timestamp).toLocaleDateString("zh-CN", {
      hour: "2-digit",
      minute: "2-digit",
    }),
    open: k.open,
    high: k.high,
    low: k.low,
    close: k.close,
    volume: k.volume,
  })),
  null,
  2
)}`;

    // 建立超时中断控制控制器 (18秒超时限制，防止连接挂起)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 18000);

    try {
      // 显式带上防 WAF 拦截的标准 User-Agent 与 Content-Type Headers
      const response = await fetch(`${finalApiBase}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json, text/event-stream",
          "Authorization": `Bearer ${finalApiKey}`,
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 AeroGlass-Stock/1.0",
        },
        body: JSON.stringify({
          model: finalApiModel,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          stream: true,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        let errorMessage = "无法解析第三方 AI 接口返回的详细错误信息。";
        try {
          const errJson = JSON.parse(errText);
          errorMessage = errJson.error?.message || errJson.error || errText;
        } catch (e) {
          errorMessage = errText || response.statusText;
        }

        return NextResponse.json(
          {
            error: `AI 接口调用失败 (${response.status})`,
            message: errorMessage,
          } satisfies ApiErrorResponse,
          { status: response.status }
        );
      }

      // 严格透传第三方流式数据
      return new NextResponse(response.body, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          "Connection": "keep-alive",
        },
      });
    } catch (fetchError) {
      clearTimeout(timeoutId);
      throw fetchError;
    }
  } catch (error) {
    let message = error instanceof Error ? error.message : "未知服务端错误";
    
    // 捕获网络超时错误
    if (error instanceof Error && error.name === "AbortError") {
      message = "AI 接口连接请求超时，请检查您的网络连接或 API Base URL 的代理设置。";
    }

    return NextResponse.json(
      {
        error: "AI 服务请求网络故障",
        message: message,
      } satisfies ApiErrorResponse,
      { status: 500 }
    );
  }
}
