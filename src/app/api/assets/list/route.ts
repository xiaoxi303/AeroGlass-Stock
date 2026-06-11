import { NextRequest, NextResponse } from "next/server";
import type { ApiErrorResponse, TwelveDataAssetsResponse } from "@/lib/types";

/**
 * GET /api/assets/list
 * 
 * 对接 Twelve Data 的全资产目录接口 (/stocks, /cryptocurrencies, /indices)
 * 严格透传原始数据结构，包含 status 等元数据，不包含任何个人资产/模拟数据
 * 
 * 查询参数：
 *   - type: 资产类别（必填，可选 "stocks" | "crypto" | "indices"）
 *   - exchange: 交易所名称（仅当 type="stocks" 时有效，可选，默认 NASDAQ）
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");
  const exchange = searchParams.get("exchange") || "NASDAQ";

  if (!type || !["stocks", "crypto", "indices"].includes(type)) {
    return NextResponse.json(
      { error: "缺少必填参数 type 或 type 值无效（可选 stocks, crypto, indices）" } satisfies ApiErrorResponse,
      { status: 400 }
    );
  }

  const apiKey = process.env.TWELVE_DATA_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "服务端未配置 TWELVE_DATA_API_KEY" } satisfies ApiErrorResponse,
      { status: 500 }
    );
  }

  try {
    let urlString = "https://api.twelvedata.com/stocks";
    if (type === "crypto") {
      urlString = "https://api.twelvedata.com/cryptocurrencies";
    } else if (type === "indices") {
      urlString = "https://api.twelvedata.com/indices";
    }

    const apiUrl = new URL(urlString);
    if (type === "stocks") {
      apiUrl.searchParams.set("exchange", exchange);
    }
    apiUrl.searchParams.set("apikey", apiKey);

    const response = await fetch(apiUrl.toString(), {
      headers: { "User-Agent": "AeroGlass-Stock/1.0" },
      // 资产目录变化不频繁，缓存1小时
      next: { revalidate: 3600 },
    });

    if (!response.ok) {
      return NextResponse.json(
        {
          error: `Twelve Data API 请求失败`,
          code: response.status,
          message: response.statusText,
        } satisfies ApiErrorResponse,
        { status: response.status }
      );
    }

    const data = await response.json();

    if (data.status === "error") {
      return NextResponse.json(
        {
          error: data.message || "Twelve Data API 返回错误",
          code: data.code,
        } satisfies ApiErrorResponse,
        { status: 422 }
      );
    }

    // 严格透传官方返回结构
    return NextResponse.json(data as TwelveDataAssetsResponse);
  } catch (error) {
    const message = error instanceof Error ? error.message : "未知服务端错误";
    return NextResponse.json(
      { error: message } satisfies ApiErrorResponse,
      { status: 500 }
    );
  }
}
