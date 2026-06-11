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
 * 助手函数：将当前 UTC 时间或传入日期转换到 America/New_York (美东时间)
 */
export function getETDateTime(date: Date = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const partMap = parts.reduce((acc, part) => {
    acc[part.type] = part.value;
    return acc;
  }, {} as Record<string, string>);

  const year = parseInt(partMap.year, 10);
  const month = parseInt(partMap.month, 10);
  const day = parseInt(partMap.day, 10);
  const hour = parseInt(partMap.hour, 10);
  const minute = parseInt(partMap.minute, 10);

  // 获取美东时间的星期几 (0-6，0为周日)
  const weekdayFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
  });
  const weekdayShort = weekdayFormatter.format(date);
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const dayOfWeek = weekdayMap[weekdayShort] !== undefined ? weekdayMap[weekdayShort] : date.getDay();

  return { year, month, day, hour, minute, dayOfWeek };
}

/**
 * 判定当前美东时间的市场状态
 */
export function getCurrentMarketSession(symbol: string, assetCategory: AssetCategory): MarketSessionInfo {
  if (assetCategory === "crypto") {
    return {
      session: "regular",
      label: "交易中 (24h)",
      className: "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20",
    };
  }

  const { hour, minute, dayOfWeek } = getETDateTime();
  const totalMinutes = hour * 60 + minute;

  // 周六休市
  if (dayOfWeek === 6) {
    return { session: "closed", ...SESSION_CONFIGS.closed };
  }

  // 周日休市，但 20:00 开启夜盘
  if (dayOfWeek === 0) {
    if (hour >= 20) {
      return { session: "overnight", ...SESSION_CONFIGS.overnight };
    }
    return { session: "closed", ...SESSION_CONFIGS.closed };
  }

  // 周五晚上 20:00 之后休市，无夜盘
  if (dayOfWeek === 5 && hour >= 20) {
    return { session: "closed", ...SESSION_CONFIGS.closed };
  }

  // 判定常规工作日的交易时段
  if (totalMinutes >= 4 * 60 && totalMinutes < 9 * 60 + 30) {
    return { session: "pre", ...SESSION_CONFIGS.pre };
  } else if (totalMinutes >= 9 * 60 + 30 && totalMinutes < 16 * 60) {
    return { session: "regular", ...SESSION_CONFIGS.regular };
  } else if (totalMinutes >= 16 * 60 && totalMinutes < 20 * 60) {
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
