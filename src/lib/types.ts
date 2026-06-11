/**
 * Twelve Data API 类型定义
 * 严格匹配官方返回结构，不做任何本地加工
 */

// ============================================================
// 全局资产大类
// ============================================================
export type AssetCategory = "stocks" | "crypto" | "indices";

// ============================================================
// 时间序列 (Time Series) 接口返回类型
// ============================================================

/** 时间序列 - 元数据 */
export interface TwelveDataMeta {
  symbol: string;
  interval: string;
  currency: string;
  exchange_timezone: string;
  exchange: string;
  mic_code: string;
  type: string;
}

/** 时间序列 - 单条 K 线数据 */
export interface TwelveDataValue {
  datetime: string;
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
}

/** 时间序列 - 完整响应 */
export interface TwelveDataTimeSeriesResponse {
  meta: TwelveDataMeta;
  values: TwelveDataValue[];
  status: string;
}

// ============================================================
// 股票/资产搜索 (Symbol Search) 接口返回类型
// ============================================================

/** 搜索结果 - 单条记录 */
export interface TwelveDataSearchResult {
  symbol: string;
  instrument_name: string;
  exchange: string;
  mic_code: string;
  exchange_timezone: string;
  instrument_type: string;
  country: string;
  currency: string;
  currency_base?: string;  // 加密货币基础币种 (如 Bitcoin)
  currency_quote?: string; // 加密货币报价币种 (如 US Dollar)
}

/** 搜索 - 完整响应 */
export interface TwelveDataSearchResponse {
  data: TwelveDataSearchResult[];
  status: string;
}

// ============================================================
// 资产列表 (Stocks/Crypto/Indices List) 接口返回类型
// ============================================================

/** 通用资产目录 - 单条记录 */
export interface TwelveDataAsset {
  symbol: string;
  name: string;
  currency: string;
  exchange: string;
  mic_code?: string;
  country?: string;
  type?: string;
  currency_base?: string;  // 加密货币专属
  currency_quote?: string; // 加密货币专属
}

/** 资产列表 - 完整响应 */
export interface TwelveDataAssetsResponse {
  data: TwelveDataAsset[];
  status: string;
}

// ============================================================
// API 错误响应
// ============================================================

export interface ApiErrorResponse {
  error: string;
  code?: number;
  message?: string;
}

// ============================================================
// K线周期枚举
// ============================================================

export type KLineInterval =
  | "1min"
  | "5min"
  | "15min"
  | "30min"
  | "45min"
  | "1h"
  | "2h"
  | "4h"
  | "1day"
  | "1week"
  | "1month";

/** K线周期选项（前端展示用） */
export const INTERVAL_OPTIONS: { value: KLineInterval; label: string }[] = [
  { value: "1min", label: "1分钟" },
  { value: "5min", label: "5分钟" },
  { value: "15min", label: "15分钟" },
  { value: "30min", label: "30分钟" },
  { value: "1h", label: "1小时" },
  { value: "4h", label: "4小时" },
  { value: "1day", label: "日K" },
  { value: "1week", label: "周K" },
  { value: "1month", label: "月K" },
];

// ============================================================
// 画图工具类型
// ============================================================

export type DrawingToolType =
  | "straightLine"          // 趋势线
  | "horizontalStraightLine" // 水平线
  | "fibonacciLine";         // 斐波那契回调
