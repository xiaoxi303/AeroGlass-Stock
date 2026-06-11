import { NextRequest, NextResponse } from "next/server";
import type { ApiErrorResponse } from "@/lib/types";

/**
 * GET /api/stock/search
 * 
 * 对接 Twelve Data 的 /symbol_search 接口
 * 严格透传搜索结果列表
 * 
 * 查询参数：
 *   - query: 搜索关键词（必填）
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("query");

  if (!query) {
    return NextResponse.json(
      { error: "缺少必填参数 query" } satisfies ApiErrorResponse,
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
    const apiUrl = new URL("https://api.twelvedata.com/symbol_search");
    apiUrl.searchParams.set("symbol", query);
    apiUrl.searchParams.set("outputsize", "20");
    apiUrl.searchParams.set("apikey", apiKey);

    const response = await fetch(apiUrl.toString(), {
      headers: { "User-Agent": "AeroGlass-Stock/1.0" },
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

    // 透传官方搜索结果
    return NextResponse.json(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : "未知服务端错误";
    return NextResponse.json(
      { error: message } satisfies ApiErrorResponse,
      { status: 500 }
    );
  }
}
