"use client";

import { useEffect, useRef, useState, useCallback, useImperativeHandle, forwardRef } from "react";
import { init, dispose, Chart, registerOverlay } from "klinecharts";
import type { TwelveDataValue, KLineInterval, DrawingToolType, AssetCategory } from "@/lib/types";
import { INTERVAL_OPTIONS } from "@/lib/types";
import { ChartTools } from "./chart-tools";
import { getMarketSessionFromETString, getCurrentMarketSession, MarketSessionType, SESSION_CONFIGS } from "@/lib/market-utils";

// ============================================================
// 自定义 Overlay 注册 — 彻底打通交互
// ============================================================

// 1. 注册 trendLine 趋势线
try {
  registerOverlay({
    name: "trendLine",
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates }) => {
      if (coordinates.length === 2) {
        return [
          {
            type: "line",
            attrs: { coordinates },
          },
        ];
      }
      return [];
    },
  });
} catch (e) {
  console.warn("Failed to register 'trendLine' overlay:", e);
}

// 2. 注册 fibonacciRetracement 斐波那契回调线
try {
  registerOverlay({
    name: "fibonacciRetracement",
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ chart, coordinates, bounding, overlay, yAxis }) => {
      const points = overlay.points;
      if (coordinates.length > 0) {
        let precision = 2;
        try {
          const symbolInfo = chart.getSymbol();
          if (symbolInfo && symbolInfo.pricePrecision !== undefined) {
            precision = symbolInfo.pricePrecision;
          }
        } catch (e) {
          // ignore
        }

        const lines: any[] = [];
        const texts: any[] = [];
        const startX = 0;
        const endX = bounding.width;

        if (
          coordinates.length > 1 &&
          points[0].value !== undefined &&
          points[0].value !== null &&
          points[1].value !== undefined &&
          points[1].value !== null
        ) {
          const percents = [1, 0.786, 0.618, 0.5, 0.382, 0.236, 0];
          const yDif = coordinates[0].y - coordinates[1].y;
          const p0Val = points[0].value;
          const p1Val = points[1].value;
          const valueDif = p0Val - p1Val;

          percents.forEach((percent) => {
            const y = coordinates[1].y + yDif * percent;
            const valNum = p1Val + valueDif * percent;
            const value = valNum.toFixed(precision);

            lines.push({
              coordinates: [
                { x: startX, y },
                { x: endX, y },
              ],
            });

            texts.push({
              x: startX,
              y,
              text: `${value} (${(percent * 100).toFixed(1)}%)`,
              baseline: "bottom" as const,
            });
          });
        }
        return [
          {
            type: "line",
            attrs: lines,
          },
          {
            type: "text",
            isCheckEvent: false,
            attrs: texts,
          },
        ];
      }
      return [];
    },
  });
} catch (e) {
  console.warn("Failed to register 'fibonacciRetracement' overlay:", e);
}

// 3. 注册 sessionBackground 盘面时段高亮背景
try {
  registerOverlay({
    name: "sessionBackground",
    totalStep: 0,
    needDefaultPointFigure: false,
    createPointFigures: ({ chart, bounding }) => {
      const dataList = chart.getDataList();
      const visibleRange = chart.getVisibleRange();
      if (!dataList || dataList.length === 0 || !visibleRange) return [];

      const figures: any[] = [];
      const barSpace = chart.getBarSpace();
      const columnWidth = barSpace.bar + barSpace.gapBar;
      const halfColumnWidth = barSpace.halfBar + barSpace.halfGapBar;

      const fromIndex = Math.max(0, visibleRange.realFrom);
      const toIndex = Math.min(dataList.length - 1, visibleRange.realTo);

      for (let i = fromIndex; i <= toIndex; i++) {
        const kline = dataList[i] as any;
        if (!kline || !kline.marketSession || kline.marketSession === "regular") {
          continue;
        }

        const coord = chart.convertToPixel({ dataIndex: i });
        if (!coord || Array.isArray(coord) || coord.x === undefined) continue;

        let fillColor = "rgba(255, 255, 255, 0.015)";
        if (kline.marketSession === "pre") {
          fillColor = "rgba(245, 158, 11, 0.02)"; // 盘前微金黄
        } else if (kline.marketSession === "after") {
          fillColor = "rgba(249, 115, 22, 0.02)"; // 盘后微橙
        } else if (kline.marketSession === "overnight") {
          fillColor = "rgba(99, 102, 241, 0.025)"; // 夜盘微靛蓝
        } else if (kline.marketSession === "closed") {
          fillColor = "rgba(255, 255, 255, 0.012)"; // 休市微灰白
        }

        figures.push({
          type: "rect",
          attrs: {
            x: (coord.x as number) - halfColumnWidth,
            y: 0,
            width: columnWidth,
            height: bounding.height,
          },
          styles: {
            style: "fill",
            color: fillColor,
          },
          ignoreEvent: true,
        });
      }

      return figures;
    },
  });
} catch (e) {
  console.warn("Failed to register 'sessionBackground' overlay:", e);
}

interface StockChartProps {
  /** 当前选中的股票代码 */
  symbol: string;
  /** 股票名称 */
  name?: string;
  /** 当前资产大类 */
  assetCategory: AssetCategory;
}

export interface StockChartRef {
  /** 向外暴露 klinecharts 的实例 */
  getChartInstance: () => Chart | null;
}

/**
 * 数据适配器 — 将 Twelve Data 的 values 数组
 * 转换为 klinecharts 需要的 KLineData 结构
 */
function adaptTwelveDataToKLine(
  values: TwelveDataValue[],
  assetCategory: AssetCategory
): { timestamp: number; open: number; high: number; low: number; close: number; volume: number; marketSession?: string }[] {
  return values
    .map((v) => {
      let dateStr = v.datetime;
      
      if (dateStr.includes(" ")) {
        dateStr = dateStr.replace(" ", "T");
      }

      let timestamp = new Date(dateStr).getTime();

      if (isNaN(timestamp)) {
        const altStr = v.datetime.replace(/-/g, "/");
        timestamp = new Date(altStr).getTime();
      }

      if (isNaN(timestamp)) {
        console.warn("无法解析的 K 线时间戳:", v.datetime);
        return null;
      }

      return {
        timestamp,
        open: parseFloat(v.open),
        high: parseFloat(v.high),
        low: parseFloat(v.low),
        close: parseFloat(v.close),
        volume: parseInt(v.volume, 10) || 0,
        marketSession: getMarketSessionFromETString(v.datetime, assetCategory),
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => a.timestamp - b.timestamp);
}

/**
 * K线图表组件
 * 使用 klinecharts v10 渲染蜡烛图，支持画图工具
 */
export const StockChart = forwardRef<StockChartRef, StockChartProps>(
  ({ symbol, name, assetCategory }, ref) => {
    const chartContainerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<Chart | null>(null);
    const [interval, setInterval] = useState<KLineInterval>("5min");
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [activeTool, setActiveTool] = useState<DrawingToolType | null>(null);
    const [lastPrice, setLastPrice] = useState<{ close: string; change: number } | null>(null);
    const [marketSession, setMarketSession] = useState(() => getCurrentMarketSession(symbol, assetCategory));
    const [showCacheWarning, setShowCacheWarning] = useState(false);

    // 每 15 秒定时器轮询更新当前盘面状态标签
    useEffect(() => {
      setMarketSession(getCurrentMarketSession(symbol, assetCategory));

      const timer = window.setInterval(() => {
        setMarketSession(getCurrentMarketSession(symbol, assetCategory));
      }, 15000);

      return () => window.clearInterval(timer);
    }, [symbol, assetCategory]);

    // ============================================================
    // AI 盘面分析状态与处理函数
    // ============================================================
    const [aiAnalysis, setAiAnalysis] = useState("");
    const [aiLoading, setAiLoading] = useState(false);
    const [aiError, setAiError] = useState("");

    // 向外暴露 chart 实例获取方法
    useImperativeHandle(ref, () => ({
      getChartInstance() {
        return chartRef.current;
      },
    }));

    const handleAiAnalysis = useCallback(async () => {
      if (!chartRef.current) return;
      const klines = chartRef.current.getDataList();
      if (!klines || klines.length === 0) {
        setAiError("无可用的 K 线数据进行 analysis");
        return;
      }

      setAiLoading(true);
      setAiError("");
      setAiAnalysis("");

      try {
        const response = await fetch("/api/ai/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            symbol,
            assetType: assetCategory,
            klines,
          }),
        });

        if (!response.ok) {
          const errJson = await response.json().catch(() => ({}));
          throw new Error(errJson.error || `请求失败 (${response.status})`);
        }

        const reader = response.body?.getReader();
        if (!reader) {
          throw new Error("无法读取流式响应数据");
        }

        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            const cleanLine = line.trim();
            if (!cleanLine) continue;
            if (cleanLine === "data: [DONE]") continue;

            if (cleanLine.startsWith("data: ")) {
              try {
                const jsonStr = cleanLine.slice(6);
                const json = JSON.parse(jsonStr);
                const content = json.choices?.[0]?.delta?.content || "";
                setAiAnalysis((prev) => prev + content);
              } catch (e) {
                console.warn("解析 SSE 异常:", e);
              }
            }
          }
        }
      } catch (err) {
        setAiError(err instanceof Error ? err.message : "AI 分析过程中发生未知错误");
      } finally {
        setAiLoading(false);
      }
    }, [symbol, assetCategory]);

    // 初始化图表实例
    useEffect(() => {
      if (!chartContainerRef.current) return;

      // 核心修正：挂载前务必完全销毁该 DOM 容器下已绑定的历史实例，彻底预防 React StrictMode 重复渲染导致的 DOM 堆叠错位
      dispose(chartContainerRef.current);

      // 初始化 klinecharts
      const chart = init(chartContainerRef.current, {
        formatter: {
          formatDate: ({ timestamp }) => {
            const date = new Date(timestamp);
            const pad = (n: number) => n.toString().padStart(2, "0");

            const month = pad(date.getMonth() + 1);
            const day = pad(date.getDate());
            const hours = pad(date.getHours());
            const minutes = pad(date.getMinutes());

            return `${month}-${day} ${hours}:${minutes}`;
          },
        },
      });

      if (!chart) return;

      // 设置深色主题样式 — 适配液态玻璃 UI，优化整体比例与刻度间距
      chart.setStyles({
        grid: {
          show: true,
          horizontal: {
            color: "rgba(255, 255, 255, 0.02)",
          },
          vertical: {
            color: "rgba(255, 255, 255, 0.02)",
          },
        },
        // 压缩图表四周多余留白
        padding: {
          top: 15,
          bottom: 10,
          left: 10,
          right: 10
        },
        candle: {
          bar: {
            upColor: "#22c55e",
            downColor: "#ef4444",
            upBorderColor: "#22c55e",
            downBorderColor: "#ef4444",
            upWickColor: "#22c55e",
            downWickColor: "#ef4444",
          },
          priceMark: {
            last: {
              upColor: "#22c55e",
              downColor: "#ef4444",
              noChangeColor: "#888888",
              line: {
                show: true,
                style: "dashed" as const,
                dashedValue: [4, 4],
                size: 1,
              },
              text: {
                show: true,
                size: 11,
                paddingLeft: 4,
                paddingTop: 3,
                paddingRight: 4,
                paddingBottom: 3,
                borderRadius: 2,
              },
            },
            high: {
              show: true,
              color: "rgba(255, 255, 255, 0.6)",
              textSize: 10,
              textOffset: 5,
            },
            low: {
              show: true,
              color: "rgba(255, 255, 255, 0.6)",
              textSize: 10,
              textOffset: 5,
            },
          },
          tooltip: {
            legend: {
              size: 11,
              marginLeft: 8,
              marginTop: 4,
              marginRight: 8,
              marginBottom: 4,
              color: "rgba(255, 255, 255, 0.7)",
            },
          },
        },
        // 配置各类技术指标线条的颜色与位置，确保在 AeroGlass 暗黑底色下清晰且文字不重叠
        indicator: {
          ohlc: {
            upColor: "#22c55e",
            downColor: "#ef4444",
            noChangeColor: "#888888",
          },
          lines: [
            { color: "#38bdf8", size: 1.5 }, // MA5 / Line 1 - 霓虹蓝
            { color: "#fbbf24", size: 1.5 }, // MA10 / Line 2 - 琥珀黄
            { color: "#e11d48", size: 1.5 }, // MA30 / Line 3 - 玫瑰红
            { color: "#a855f7", size: 1.5 }, // MA60 / Line 4 - 紫罗兰
          ],
          tooltip: {
            showRule: "always",
            showType: "standard",
            legend: {
              size: 11,
              color: "rgba(255, 255, 255, 0.7)",
              marginLeft: 8,
              marginTop: 6,
              marginRight: 8,
              marginBottom: 6,
            },
          },
        },
        // 显式指定时间轴 (xAxis) 高度与文字边距，绝不重叠
        xAxis: {
          show: true,
          size: 45, // 显式设定高度，给刻度文字腾出独立空间
          axisLine: {
            color: "rgba(255, 255, 255, 0.08)",
          },
          tickLine: {
            color: "rgba(255, 255, 255, 0.08)",
          },
          tickText: {
            color: "rgba(255, 255, 255, 0.4)",
            size: 10,
            marginStart: 8,
            marginEnd: 8,
          },
        },
        // yAxis 价格轴宽度适当缩减，保持精致
        yAxis: {
          show: true,
          size: 55, // 精简的价格轴宽度，不占用额外主图空间
          axisLine: {
            color: "rgba(255, 255, 255, 0.08)",
          },
          tickLine: {
            color: "rgba(255, 255, 255, 0.08)",
          },
          tickText: {
            color: "rgba(255, 255, 255, 0.4)",
            size: 10,
            marginStart: 6,
            marginEnd: 6,
          },
        },
        crosshair: {
          horizontal: {
            line: {
              color: "rgba(255, 255, 255, 0.15)",
              style: "dashed" as const,
              dashedValue: [4, 4],
              size: 1,
            },
            text: {
              color: "#ffffff",
              size: 10,
              paddingLeft: 4,
              paddingRight: 4,
              paddingTop: 2,
              paddingBottom: 2,
              borderRadius: 2,
              backgroundColor: "rgba(70, 130, 220, 0.85)",
            },
          },
          vertical: {
            line: {
              color: "rgba(255, 255, 255, 0.15)",
              style: "dashed" as const,
              dashedValue: [4, 4],
              size: 1,
            },
            text: {
              color: "#ffffff",
              size: 10,
              paddingLeft: 4,
              paddingRight: 4,
              paddingTop: 2,
              paddingBottom: 2,
              borderRadius: 2,
              backgroundColor: "rgba(70, 130, 220, 0.85)",
            },
          },
        },
        overlay: {
          line: {
            color: "rgba(100, 160, 255, 0.8)",
            size: 1.5,
          },
          point: {
            color: "rgba(100, 160, 255, 0.9)",
            borderColor: "rgba(100, 160, 255, 0.5)",
            borderSize: 1,
            radius: 4,
            activeColor: "rgba(100, 180, 255, 1)",
            activeBorderColor: "rgba(100, 180, 255, 0.6)",
            activeBorderSize: 2,
            activeRadius: 6,
          },
        },
        separator: {
          color: "rgba(255, 255, 255, 0.06)",
          size: 1,
          activeBackgroundColor: "rgba(100, 160, 255, 0.15)",
        },
      } as any);

      // ============================================================
      // 窗格 (Pane) 结构配置 — 建立清晰纵向分层
      // ============================================================

      // 1. 添加成交量指标窗格 (Volume Pane，占据整体的约 15%)
      chart.createIndicator("VOL", {
        pane: {
          id: "volume_pane",
          height: 100,
          minHeight: 60
        }
      });
      
      // 2. 添加副图技术指标窗格 (Indicator Pane，如 MACD，占据整体的约 15%)
      chart.createIndicator("MACD", {
        pane: {
          id: "indicator_pane",
          height: 100,
          minHeight: 60
        }
      });

      // 3. 添加 MA 均线（覆盖在主 K 线图窗格上，不占据额外独立副图窗格，使其比例保持在 70% 左右）
      chart.createIndicator("MA", {
        isStack: true,
        pane: {
          id: "candle_pane"
        }
      });

      // 4. 创建全时段盘态高亮背景图层 (zLevel: -100，置于背景层)
      chart.createOverlay({
        name: "sessionBackground",
        zLevel: -100,
      });

      // 调整右侧可视间距
      chart.setOffsetRightDistance(20);

      // 安全设置 Y 轴刻度，微调边距
      try {
        (chart as any).overrideYAxis({
          gap: {
            top: 15,
            bottom: 15
          }
        });
      } catch (e) {
        console.warn("Failed to override Y-axis gap:", e);
      }

      // 设置数据加载器 — 完美对接 klinecharts v10 架构
      chart.setDataLoader({
        getBars: async ({ symbol: symInfo, period, callback }) => {
          setIsLoading(true);
          setError(null);

          try {
            // 将 period 周期类型和 span 映射回 Twelve Data 支持的间隔参数
            let intervalStr = "5min";
            if (period.type === "minute") {
              intervalStr = `${period.span}min`;
            } else if (period.type === "hour") {
              intervalStr = `${period.span}h`;
            } else if (period.type === "day") {
              intervalStr = "1day";
            } else if (period.type === "week") {
              intervalStr = "1week";
            } else if (period.type === "month") {
              intervalStr = "1month";
            }

            const res = await fetch(
              `/api/stock/time-series?symbol=${encodeURIComponent(symInfo.ticker)}&interval=${intervalStr}&outputsize=500`
            );

            if (!res.ok) {
              const errData = await res.json().catch(() => ({}));
              throw new Error(errData.message || errData.error || `请求失败 (${res.status})`);
            }

            const data = await res.json();

            // 防漏与空数据检查
            if (!data.values || !Array.isArray(data.values) || data.values.length === 0) {
              throw new Error("API 暂无有效 K 线数据");
            }

            const klineData = adaptTwelveDataToKLine(data.values, assetCategory);

            if (klineData.length === 0) {
              throw new Error("无有效 K 线数据");
            }

            // 保存本地缓存，供降级方案使用
            try {
              localStorage.setItem(`chart_cache_${symInfo.ticker}`, JSON.stringify(klineData));
            } catch (e) {
              // 忽略 quota 满载等异常
            }

            callback(klineData);
            setError(null);
            setShowCacheWarning(false);

            // 根据返回的最新的 K 线数据，更新顶部的交易时段状态标签，以对齐 15分钟延迟数据
            if (klineData.length > 0) {
              const latest = klineData[klineData.length - 1];
              if (latest.marketSession) {
                const sessionType = latest.marketSession as MarketSessionType;
                setMarketSession({
                  session: sessionType,
                  ...SESSION_CONFIGS[sessionType]
                });
              }
            }

            // 计算最新价和涨跌幅并更新 React 状态
            if (klineData.length >= 2) {
              const latest = klineData[klineData.length - 1];
              const prev = klineData[klineData.length - 2];
              const change = ((latest.close - prev.close) / prev.close) * 100;
              setLastPrice({
                close: latest.close.toFixed(2),
                change: parseFloat(change.toFixed(2)),
              });
            }
          } catch (err) {
            const message = err instanceof Error ? err.message : "加载失败";
            console.warn("K线数据加载异常，准备加载本地缓存:", message);

            // 优先从 LocalStorage 中读取该资产的历史缓存
            const cached = localStorage.getItem(`chart_cache_${symInfo.ticker}`);
            if (cached) {
              try {
                const cachedKlineData = JSON.parse(cached);
                if (Array.isArray(cachedKlineData) && cachedKlineData.length > 0) {
                  callback(cachedKlineData);
                  setShowCacheWarning(true);
                  setError(null); // 不使用阻塞全屏红色报错
                  setIsLoading(false);
                  
                  // 同步更新缓存数据的最新价格
                  const latest = cachedKlineData[cachedKlineData.length - 1];
                  const prev = cachedKlineData[cachedKlineData.length - 2];
                  if (latest && prev) {
                    const change = ((latest.close - prev.close) / prev.close) * 100;
                    setLastPrice({
                      close: latest.close.toFixed(2),
                      change: parseFloat(change.toFixed(2)),
                    });
                  }

                  // 根据缓存的最新的 K 线数据，同步更新顶部的交易时段状态标签
                  if (latest && latest.marketSession) {
                    const sessionType = latest.marketSession as MarketSessionType;
                    setMarketSession({
                      session: sessionType,
                      ...SESSION_CONFIGS[sessionType]
                    });
                  }
                  return;
                }
              } catch (e) {
                // ignore cache parse error
              }
            }

            // 无缓存可用，显示报错状态并清空画布，但保留可交互穿透
            setError(message);
            callback([]);
          } finally {
            setIsLoading(false);
          }
        },
      });

      chartRef.current = chart;

      return () => {
        if (chart) {
          dispose(chart);
        }
        chartRef.current = null;
      };
    }, []);

    // 当 symbol 或 interval 变化时，更新图表属性从而触发 DataLoader
    useEffect(() => {
      if (!symbol || !chartRef.current) return;

      // 清除当前 symbol 的画图（切换股票时）
      chartRef.current.removeOverlay();
      setActiveTool(null);

      // 重置 AI 分析状态
      setAiAnalysis("");
      setAiLoading(false);
      setAiError("");

      // 瞬间清空上一次的错误和缓存警告状态
      setError(null);
      setShowCacheWarning(false);

      // 设置新 symbol 触发数据加载
      chartRef.current.setSymbol({
        ticker: symbol,
        pricePrecision: 2,
        volumePrecision: 0,
      });

      // 转换前端的 KLineInterval 为 klinecharts 的 Period 类型并设置
      let type: "second" | "minute" | "hour" | "day" | "week" | "month" | "year" = "minute";
      let span = 5;

      if (interval.endsWith("min")) {
        type = "minute";
        span = parseInt(interval, 10);
      } else if (interval.endsWith("h")) {
        type = "hour";
        span = parseInt(interval, 10);
      } else if (interval === "1day") {
        type = "day";
        span = 1;
      } else if (interval === "1week") {
        type = "week";
        span = 1;
      } else if (interval === "1month") {
        type = "month";
        span = 1;
      }

      chartRef.current.setPeriod({ type, span });
    }, [symbol, interval]);

    // 添加 Esc 键退出画图状态的监听
    useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          setActiveTool(null);
        }
      };
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }, []);

    return (
      <div className="flex flex-col gap-4 w-full">
        {/* 图表头部 — 股票信息 + 周期选择 */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* 左侧：股票信息 */}
          <div className="flex items-center gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold tracking-tight">{symbol}</h2>
                {lastPrice && (
                  <span
                    className={`text-lg font-semibold ${
                      lastPrice.change >= 0 ? "text-stock-up" : "text-stock-down"
                    }`}
                  >
                    ${lastPrice.close}
                  </span>
                )}
                {lastPrice && (
                  <span
                    className={`text-sm font-medium px-2 py-0.5 rounded-md ${
                      lastPrice.change >= 0
                        ? "bg-stock-up/15 text-stock-up"
                        : "bg-stock-down/15 text-stock-down"
                    }`}
                  >
                    {lastPrice.change >= 0 ? "+" : ""}
                    {lastPrice.change}%
                  </span>
                )}
                
                {/* 盘面状态标签 — 极致液态玻璃胶囊 Badge */}
                <span
                  className={`
                    text-[10px] font-semibold tracking-wide px-2.5 py-0.5 rounded-full
                    backdrop-blur-md shadow-sm border transition-all duration-300
                    ${marketSession.className}
                  `}
                >
                  {marketSession.label}
                </span>
              </div>
              {name && (
                <p className="text-xs text-muted-foreground mt-0.5">{name}</p>
              )}
            </div>
          </div>

          {/* 右侧：K线周期选择 */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 liquid-glass-subtle px-2 py-1.5">
              {INTERVAL_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  id={`interval-${opt.value}`}
                  onClick={() => setInterval(opt.value)}
                  className={`
                    px-2.5 py-1 text-xs rounded-md font-medium transition-all duration-200 cursor-pointer
                    ${
                      interval === opt.value
                        ? "bg-primary/20 text-primary shadow-sm"
                        : "text-muted-foreground hover:text-foreground hover:bg-white/5"
                    }
                  `}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 图表外层卡片 — h-[650px] 撑满卡片，完全贴近边缘 */}
        <div className="relative w-full h-[650px] liquid-glass p-2 overflow-hidden">
          {/* 缓存数据提示 Toast */}
          {showCacheWarning && (
            <div className="absolute right-4 top-4 z-30 rounded-xl border border-amber-500/20 bg-amber-500/10 backdrop-blur-md px-3 py-1.5 flex items-center gap-1.5 text-amber-400 shadow-[0_4px_20px_rgba(245,158,11,0.15)]">
              <span className="text-xs">⚠️</span>
              <span className="text-[10px] font-semibold tracking-wide">API 刷新受限，正在展示缓存数据</span>
              <button 
                onClick={() => setShowCacheWarning(false)}
                className="ml-1 text-[10px] hover:text-foreground text-amber-400/60 cursor-pointer select-none"
              >
                ✕
              </button>
            </div>
          )}

          {/* 加载与朦胧磨砂遮罩 — pointer-events-none 穿透，允许用户在背景上继续进行画线交互 */}
          {(isLoading || (error && !showCacheWarning)) && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/25 backdrop-blur-[2px] rounded-[inherit] pointer-events-none">
              <div className="flex flex-col items-center gap-3 liquid-glass-subtle px-6 py-4 text-center pointer-events-auto shadow-[0_12px_40px_rgba(0,0,0,0.4)]">
                {isLoading ? (
                  <>
                    <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                    <span className="text-xs text-muted-foreground tracking-wide">加载 K 线数据...</span>
                  </>
                ) : (
                  <>
                    <p className="text-destructive text-xs font-semibold tracking-wide flex items-center gap-1.5 justify-center">
                      <span>⚠️</span> {error}
                    </p>
                    <p className="text-muted-foreground text-[10px] mt-1 tracking-wider leading-relaxed">
                      API 限流或当前时段无夜盘数据
                      <br />
                      您仍可使用左侧工具栏继续在画板上绘图
                    </p>
                  </>
                )}
              </div>
            </div>
          )}

          {/* 悬浮画图工具栏，传入自身 Ref */}
          <ChartTools
            chartInstanceRef={chartRef}
            activeTool={activeTool}
            onSelectTool={setActiveTool}
          />

          {/* 动态注入样式，使 K 线画图状态下 Canvas 的光标变成 Crosshair */}
          {activeTool && (
            <style>{`
              .kline-chart-container canvas {
                cursor: crosshair !important;
              }
            `}</style>
          )}

          {/* klinecharts 渲染容器 — 填满父级卡片高度，强制完全透明以显示 AeroGlass 流体底色 */}
          <div
            ref={chartContainerRef}
            className="kline-chart-container bg-transparent w-full h-full"
            style={{ background: "transparent" }}
          />
        </div>

        {/* AI 分析面板 — AeroGlass 极致质感 */}
        <div className="liquid-glass p-6 mt-4 relative overflow-hidden">
          <div className="relative z-10 space-y-4">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                  <span className="text-lg">🤖</span>
                </div>
                <div>
                  <h3 className="text-sm font-semibold">AI 智能盘面分析</h3>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    利用华尔街量化模型，深度诊断 K 线量价关系与支撑阻力位
                  </p>
                </div>
              </div>

              <button
                id="ai-analysis-btn"
                onClick={handleAiAnalysis}
                disabled={aiLoading}
                className={`
                  px-4 py-2 rounded-xl text-xs font-semibold tracking-wide
                  spring-bounce border transition-all duration-300
                  ${
                    aiLoading
                      ? "bg-white/5 border-white/10 text-muted-foreground cursor-not-allowed"
                      : "bg-primary/20 hover:bg-primary/30 text-primary border-primary/20 cursor-pointer shadow-lg shadow-primary/10"
                  }
                `}
              >
                {aiLoading ? (
                  <span className="flex items-center gap-1.5">
                    <span className="w-3.5 h-3.5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                    分析中...
                  </span>
                ) : (
                  "发起 AI 量化技术分析"
                )}
              </button>
            </div>

            {/* AI 分析结果展示 */}
            {(aiAnalysis || aiLoading || aiError) && (
              <div className="p-4 rounded-xl bg-white/[0.03] border border-white/5 min-h-24 transition-all duration-300">
                {aiError ? (
                  <p className="text-xs text-destructive flex items-center gap-1.5">
                    <span>⚠️</span> {aiError}
                  </p>
                ) : aiAnalysis ? (
                  <div className="text-xs leading-relaxed text-foreground/85 whitespace-pre-wrap font-sans space-y-2 max-w-none prose prose-invert">
                    {aiAnalysis}
                  </div>
                ) : (
                  aiLoading && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
                      <span className="w-3.5 h-3.5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                      <span>正在收集 K 线形态并生成量价指标模型诊断报告...</span>
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }
);

StockChart.displayName = "StockChart";
