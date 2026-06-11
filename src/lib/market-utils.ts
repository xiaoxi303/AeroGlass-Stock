import type { AssetCategory } from "./types";

export type MarketSessionType = "pre" | "regular" | "after" | "overnight" | "closed";

export interface MarketSessionInfo {
  session: MarketSessionType;
  label: string;
  className: string;
}

/**
 * 获取特定时段的视觉配置 (类名等)
 */
export const SESSION_CONFIGS: Record<MarketSessionType, { label: string; className: string }> = {
  regular: {
    label: "常规盘中",
    className: "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20",
  },
  pre: {
    label: "盘前交易",
    className: "bg-amber-500/10 text-amber-400 border border-amber-500/20",
  },
  after: {
    label: "盘后交易",
    className: "bg-orange-500/10 text-orange-400 border border-orange-500/20",
  },
  overnight: {
    label: "夜盘交易",
    className: "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20",
  },
  closed: {
    label: "已休市",
    className: "bg-white/5 text-muted-foreground border border-white/10",
  },
};

/**
 * 助手函数：将当前时间或传入日期安全地转换到 America/New_York (美东时间)
 * 采用 timezone-agnostic 的 toLocaleString 转化法，防本地时区与 locale 干扰
 */
export function getETDateTime(date: Date = new Date()) {
  const etString = date.toLocaleString("en-US", { timeZone: "America/New_York" });
  const cleanEtString = etString.replace(/[\u202f\u00a0]/g, " ");
  const etDate = new Date(cleanEtString);
  return {
    year: etDate.getFullYear(),
    month: etDate.getMonth() + 1,
    day: etDate.getDate(),
    hour: etDate.getHours(),
    minute: etDate.getMinutes(),
    dayOfWeek: etDate.getDay(),
  };
}

/**
 * 判定当前美东时间的市场状态
 * 对美股资产自动扣除 15 分钟的 Twelve Data 免费 API 延迟，确保 UI 状态标签和数据在时间轴上精确对齐
 */
export function getCurrentMarketSession(symbol: string, assetCategory: AssetCategory): MarketSessionInfo {
  if (assetCategory === "crypto") {
    return {
      session: "regular",
      label: "交易中 (24h)",
      className: "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20",
    };
  }

  // 美股由于使用免费 API，数据存在 15 分钟以上的延迟。为了让盘态标签与 K 线图数据匹配，我们把当前判定时间向前推 15 分钟
  const now = new Date(Date.now() - 15 * 60 * 1000);
  const etString = now.toLocaleString("en-US", { timeZone: "America/New_York" });
  const cleanEtString = etString.replace(/[\u202f\u00a0]/g, " ");
  const etDate = new Date(cleanEtString);
  const currentETDay = etDate.getDay(); // 0 是周日，6 是周六
  const currentETHour = etDate.getHours();
  const currentETMinute = etDate.getMinutes();
  const currentETTotalMinutes = currentETHour * 60 + currentETMinute;

  // 周六休市
  if (currentETDay === 6) {
    return { session: "closed", ...SESSION_CONFIGS.closed };
  }

  // 周日休市，但 20:00 开启夜盘
  if (currentETDay === 0) {
    if (currentETHour >= 20) {
      return { session: "overnight", ...SESSION_CONFIGS.overnight };
    }
    return { session: "closed", ...SESSION_CONFIGS.closed };
  }

  // 周五晚上 20:00 之后休市，无夜盘
  if (currentETDay === 5 && currentETHour >= 20) {
    return { session: "closed", ...SESSION_CONFIGS.closed };
  }

  // 判定常规工作日的交易时段
  if (currentETTotalMinutes >= 4 * 60 && currentETTotalMinutes < 9 * 60 + 30) {
    return { session: "pre", ...SESSION_CONFIGS.pre };
  } else if (currentETTotalMinutes >= 9 * 60 + 30 && currentETTotalMinutes < 16 * 60) {
    return { session: "regular", ...SESSION_CONFIGS.regular };
  } else if (currentETTotalMinutes >= 16 * 60 && currentETTotalMinutes < 20 * 60) {
    return { session: "after", ...SESSION_CONFIGS.after };
  } else {
    // 20:00 - 04:00 (夜盘)
    return { session: "overnight", ...SESSION_CONFIGS.overnight };
  }
}

/**
 * 判定历史特定 K 线的数据时段 (基于 Twelve Data ET datetime 字符串)
 */
export function getMarketSessionFromETString(
  datetimeStr: string,
  assetCategory: AssetCategory
): MarketSessionType {
  if (assetCategory === "crypto") {
    return "regular";
  }

  // 如果没有时间，默认为常规盘（如日K、周K）
  if (!datetimeStr.includes(" ")) {
    return "regular";
  }

  const parts = datetimeStr.split(/[ T]/);
  const datePart = parts[0];
  const timePart = parts[1];
  if (!timePart) return "regular";

  const [hour, minute] = timePart.split(":").map(Number);
  const totalMinutes = hour * 60 + minute;

  const [year, month, day] = datePart.split("-").map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  const dayOfWeek = utcDate.getUTCDay();

  // 周六休市
  if (dayOfWeek === 6) {
    return "closed";
  }

  // 周日休市，但 20:00 之后开启夜盘
  if (dayOfWeek === 0) {
    if (hour >= 20) {
      return "overnight";
    }
    return "closed";
  }

  // 周五 20:00 之后休市，无夜盘
  if (dayOfWeek === 5 && hour >= 20) {
    return "closed";
  }

  // 日内交易区间划分
  if (totalMinutes >= 4 * 60 && totalMinutes < 9 * 60 + 30) {
    return "pre";
  } else if (totalMinutes >= 9 * 60 + 30 && totalMinutes < 16 * 60) {
    return "regular";
  } else if (totalMinutes >= 16 * 60 && totalMinutes < 20 * 60) {
    return "after";
  } else {
    return "overnight";
  }
}
