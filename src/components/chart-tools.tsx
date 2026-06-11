"use client";

import { motion } from "framer-motion";
import type { Chart } from "klinecharts";
import type { DrawingToolType } from "@/lib/types";

interface ChartToolsProps {
  /** klinecharts 实例 Ref */
  chartInstanceRef: React.RefObject<Chart | null> | React.MutableRefObject<Chart | null> | any;
  /** 当前激活的画图工具 */
  activeTool: DrawingToolType | null;
  /** 选择工具的回调 */
  onSelectTool: (tool: DrawingToolType | null) => void;
}

interface ToolItem {
  type: DrawingToolType;
  label: string;
  icon: string;
  description: string;
  overlayName: string;
}

const TOOL_ITEMS: ToolItem[] = [
  {
    type: "straightLine",
    label: "趋势线",
    icon: "📐",
    description: "点击两点绘制趋势线",
    overlayName: "trendLine",
  },
  {
    type: "horizontalStraightLine",
    label: "水平线",
    icon: "══",
    description: "点击一点绘制水平支撑/阻力线",
    overlayName: "horizontalRayLine",
  },
  {
    type: "fibonacciLine",
    label: "斐波那契",
    icon: "🧬",
    description: "点击拉出黄金分割斐波那契回调线",
    overlayName: "fibonacciRetracement",
  },
];

/**
 * 助手函数：从各种可能的 Ref 格式中解析出真正的 klinecharts 实例
 */
const getChart = (refVal: any): Chart | null => {
  if (!refVal) return null;
  // 如果直接是 Chart 实例
  if (typeof refVal.createOverlay === "function") return refVal;
  // 如果是 RefObject 且 current 指向 Chart 实例
  if (refVal.current && typeof refVal.current.createOverlay === "function") {
    return refVal.current;
  }
  // 如果是 RefObject 且 current 指向 StockChartRef 组件实例
  if (refVal.current && typeof refVal.current.getChartInstance === "function") {
    return refVal.current.getChartInstance();
  }
  return null;
};

/**
 * 悬浮在 K 线图左侧的专业画图工具条
 * 极致紧凑型液态玻璃设计
 */
export function ChartTools({ chartInstanceRef, activeTool, onSelectTool }: ChartToolsProps) {
  const handleSelectTool = (type: DrawingToolType, overlayName: string) => {
    const chart = getChart(chartInstanceRef);
    if (!chart) return;

    if (activeTool === type) {
      // 点击已激活的工具 -> 取消激活状态
      onSelectTool(null);
      return;
    }

    // 调用 klinecharts API 激活对应的图形叠加层
    chart.createOverlay({
      name: overlayName,
    });
    onSelectTool(type);
  };

  const handleClearDrawings = () => {
    const chart = getChart(chartInstanceRef);
    if (!chart) return;
    chart.removeOverlay({ name: "trendLine" });
    chart.removeOverlay({ name: "horizontalRayLine" });
    chart.removeOverlay({ name: "fibonacciRetracement" });
    onSelectTool(null);
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 20 }}
      className="
        absolute left-3 top-16 z-20 flex flex-col gap-2 p-1.5 rounded-xl
        bg-white/[0.03] border border-white/10 backdrop-blur-md
        shadow-[0_12px_30px_rgba(0,0,0,0.3)]
      "
      style={{
        boxShadow: "0 12px 30px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255, 255, 255, 0.1)",
      }}
    >
      {/* 工具列表 */}
      {TOOL_ITEMS.map((item) => {
        const isActive = activeTool === item.type;

        return (
          <button
            key={item.type}
            id={`chart-tool-${item.type}`}
            onClick={() => handleSelectTool(item.type, item.overlayName)}
            className={`
              relative group flex items-center justify-center w-10 h-10 rounded-lg
              cursor-pointer transition-all duration-300 font-bold
              ${
                isActive
                  ? "bg-primary/20 border border-primary/30 text-primary shadow-[0_0_12px_oklch(0.68_0.16_250/15%)]"
                  : "bg-white/5 border border-transparent text-muted-foreground hover:bg-white/10 hover:text-foreground"
              }
            `}
            title={item.label}
          >
            {/* 图标 */}
            <span className="text-sm select-none">{item.icon}</span>

            {/* 提示气泡 (Tooltip) */}
            <span
              className="
                absolute left-full ml-3 px-2 py-1 rounded bg-popover border border-white/5
                text-[10px] text-foreground font-normal whitespace-nowrap opacity-0 pointer-events-none
                group-hover:opacity-100 group-hover:translate-x-0 -translate-x-2
                transition-all duration-200 z-50 shadow-lg
              "
            >
              <span className="font-semibold block mb-0.5">{item.label}</span>
              <span className="text-muted-foreground">{item.description}</span>
            </span>
          </button>
        );
      })}

      {/* 分割线 */}
      <div className="h-[1px] bg-white/10 my-1 mx-1.5" />

      {/* 清除按钮 */}
      <button
        id="chart-tool-clear"
        onClick={handleClearDrawings}
        className="
          group relative flex items-center justify-center w-10 h-10 rounded-lg
          bg-white/5 border border-transparent text-muted-foreground hover:bg-red-500/10 hover:text-red-400
          cursor-pointer transition-all duration-300
        "
        title="清除所有画线"
      >
        <span className="text-sm select-none">🧹</span>
        
        {/* Tooltip */}
        <span
          className="
            absolute left-full ml-3 px-2 py-1 rounded bg-popover border border-white/5
            text-[10px] text-foreground font-normal whitespace-nowrap opacity-0 pointer-events-none
            group-hover:opacity-100 group-hover:translate-x-0 -translate-x-2
            transition-all duration-200 z-50 shadow-lg
          "
        >
          清除所有画线
        </span>
      </button>
    </motion.div>
  );
}
