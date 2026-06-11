import { NextRequest, NextResponse } from "next/server";
import type { TwelveDataTimeSeriesResponse, ApiErrorResponse } from "@/lib/types";

/**
 * GET /api/stock/time-series
 * 
 * 对接 Twelve Data 的 /time_series 接口
 * 具备延长交易时段 (Extended Hours) 抓取及高防限流降级重试机制
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const symbol = searchParams.get("symbol");
  const interval = searchParams.get("interval") || "5min";
  const outputsize = searchParams.get("outputsize") || "120";

  // 1. 参数校验
  if (!symbol) {
    return NextResponse.json(
      { error: "缺少必填参数 symbol" } satisfies ApiErrorResponse,
      { status: 400 }
    );
  }

  // 2. 从环境变量读取 API Key
  const apiKey = process.env.TWELVE_DATA_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "服务端未配置 TWELVE_DATA_API_KEY" } satisfies ApiErrorResponse,
      { status: 500 }
    );
  }

  // 3. 执行双尝试降级检索流
  let data: any = null;
  let attempt1Success = false;
  let errMsg1 = "";

  // --------------------------------------------------------
  // 尝试 1：获取包含盘前盘后的全时段数据 (prepost=true)
  // --------------------------------------------------------
  try {
    const apiUrl = new URL("https://api.twelvedata.com/time_series");
    apiUrl.searchParams.set("symbol", symbol);
    apiUrl.searchParams.set("interval", interval);
    apiUrl.searchParams.set("outputsize", outputsize);
    apiUrl.searchParams.set("prepost", "true"); // 启用延长交易时段
    apiUrl.searchParams.set("apikey", apiKey);

    const response = await fetch(apiUrl.toString(), {
      headers: { "User-Agent": "AeroGlass-Stock/1.0" },
      next: { revalidate: 30 }, // 降低缓存时间以保证夜盘时段数据新鲜度
    });

    if (response.ok) {
      const resJson = await response.json();
      // Twelve Data 官方在超出额度或找不到代码时，会返回 200 并且 status: "error"
      if (resJson && resJson.status !== "error") {
        data = resJson;
        attempt1Success = true;
      } else {
        errMsg1 = resJson.message || "Twelve Data 接口返回异常状态";
      }
    } else {
      errMsg1 = `HTTP 错误 (${response.status} ${response.statusText})`;
    }
  } catch (err) {
    errMsg1 = err instanceof Error ? err.message : "未知的底层请求错误";
  }

  // --------------------------------------------------------
  // 尝试 2：如果尝试 1 限流或失败，自动剥离 prepost 参数降级重试常规正盘数据
  // --------------------------------------------------------
  if (!attempt1Success) {
    console.warn(`[API Warning] 美股全时段获取失败: "${errMsg1}"。正在执行 Fallback 自动降级重试常规盘面数据...`);
    try {
      const fallbackUrl = new URL("https://api.twelvedata.com/time_series");
      fallbackUrl.searchParams.set("symbol", symbol);
      fallbackUrl.searchParams.set("interval", interval);
      fallbackUrl.searchParams.set("outputsize", outputsize);
      // 故意不包含 prepost，请求普通时段数据以规避部分限流或特定时段缺失的问题
      fallbackUrl.searchParams.set("apikey", apiKey);

      const response = await fetch(fallbackUrl.toString(), {
        headers: { "User-Agent": "AeroGlass-Stock/1.0" },
        next: { revalidate: 60 },
      });

      if (response.ok) {
        const resJson = await response.json();
        if (resJson && resJson.status !== "error") {
          data = resJson;
        } else {
          // 双尝试均失败，抛出统一的 429 报错结构供前端缓存捕获
          return NextResponse.json(
            {
              success: false,
              reason: "rate_limit_or_empty",
              message: "API 额度受限或当前时段无夜盘数据",
              detail: resJson.message || "常规数据获取再次限流",
            },
            { status: 429 }
          );
        }
      } else {
        return NextResponse.json(
          {
            success: false,
            reason: "rate_limit_or_empty",
            message: "API 额度受限或当前时段无夜盘数据",
            detail: `常规盘面 HTTP 错误 (${response.status})`,
          },
          { status: 429 }
        );
      }
    } catch (err) {
      return NextResponse.json(
        {
          success: false,
          reason: "rate_limit_or_empty",
          message: "API 额度受限或当前时段无夜盘数据",
          detail: err instanceof Error ? err.message : "降级检索过程中发生异常",
        },
        { status: 500 }
      );
    }
  }

  // 4. 返回获取成功的 JSON 序列
  return NextResponse.json(data as TwelveDataTimeSeriesResponse);
}
