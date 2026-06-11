"use client";

import { useState } from "react";
import { StockSearch } from "@/components/stock-search";
import { FloatingDock } from "@/components/floating-dock";
import { Watchlist } from "@/components/watchlist";
import type { AssetCategory } from "@/lib/types";
import dynamic from "next/dynamic";

// 动态导入 K 线图，避免服务端渲染时找不到 window
const StockChart = dynamic(
  () => import("@/components/stock-chart").then((mod) => mod.StockChart),
  { ssr: false }
);

/**
 * 盯盘主页
 * 联动搜索框、底栏类别及 K 线图表
 */
export default function HomePage() {
  const [activeCategory, setActiveCategory] = useState<AssetCategory>("stocks");
  const [selectedSymbol, setSelectedSymbol] = useState("");
  const [selectedName, setSelectedName] = useState("");

  const handleSelectStock = (symbol: string, name: string) => {
    setSelectedSymbol(symbol);
    setSelectedName(name);
  };

  const handleCategoryChange = (category: AssetCategory) => {
    // 切换大类时，清空当前选中的资产，重置页面
    setActiveCategory(category);
    setSelectedSymbol("");
    setSelectedName("");
  };

  // 根据当前大类展示不同的欢迎语与引导
  const getWelcomeInfo = () => {
    switch (activeCategory) {
      case "stocks":
        return {
          title: "美股液态玻璃盯盘",
          desc: "在搜索框中输入股票代码或名称开始（如 AAPL、TSLA）",
          quickSymbols: ["AAPL", "TSLA", "NVDA", "MSFT", "GOOGL"],
        };
      case "crypto":
        return {
          title: "加密货币实时行情",
          desc: "在搜索框中输入数字货币对开始（如 BTC/USD、ETH/USD）",
          quickSymbols: ["BTC/USD", "ETH/USD", "SOL/USD", "BNB/USD", "DOGE/USD"],
        };
      case "indices":
        return {
          title: "全球核心指数监测",
          desc: "在搜索框中输入指数代码开始（如 IXIC Composite, SPX, DJI）",
          quickSymbols: ["IXIC", "SPX", "DJI", "NDX", "RUT"],
        };
    }
  };

  const welcome = getWelcomeInfo();

  return (
    <div className="flex flex-col min-h-screen pb-24">
      {/* 顶部导航栏 */}
      <header className="sticky top-0 z-30 px-4 py-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          {/* Logo */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-400 to-violet-500 flex items-center justify-center shadow-lg shadow-blue-500/20">
              <span className="text-white text-sm font-bold">AG</span>
            </div>
            <span className="text-sm font-semibold tracking-tight hidden sm:inline">
              AeroGlass Stock
            </span>
          </div>

          {/* 搜索框 — 传入当前选定大类以支持按大类过滤 */}
          <StockSearch onSelect={handleSelectStock} assetCategory={activeCategory} />

          {/* 管理入口 */}
          <a
            href="/admin"
            className="text-xs text-muted-foreground hover:text-foreground transition-colors shrink-0"
          >
            管理
          </a>
        </div>
      </header>

      {/* 主内容区 */}
      <div className="flex-1 px-4 py-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col lg:flex-row gap-6 items-start w-full">
            {/* 左侧：自选股悬浮卡片 */}
            <div className="w-full lg:w-80 shrink-0">
              <Watchlist
                currentCategory={activeCategory}
                currentSymbol={selectedSymbol}
                currentName={selectedName}
                onSelectSymbol={handleSelectStock}
              />
            </div>

            {/* 右侧：K 线图或未选中状态引导页面 */}
            <div className="flex-1 w-full min-w-0">
              {selectedSymbol ? (
                /* 已选中资产 — 展示 K 线图 */
                <StockChart symbol={selectedSymbol} name={selectedName} assetCategory={activeCategory} />
              ) : (
                /* 未选中状态 — 引导页面 */
                <div className="flex items-center justify-center min-h-[50vh] w-full">
                  <div className="liquid-glass px-12 py-16 text-center max-w-lg w-full">
                    {/* 装饰光球 */}
                    <div className="relative mx-auto w-20 h-20 mb-6">
                      <div className="absolute inset-0 rounded-full bg-gradient-to-br from-blue-500/30 to-violet-500/30 blur-xl animate-pulse" />
                      <div className="relative w-full h-full rounded-full bg-gradient-to-br from-blue-500/20 to-violet-500/20 border border-white/10 flex items-center justify-center">
                        <svg
                          className="w-8 h-8 text-blue-400/80"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={1.5}
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5m.75-9l3-3 2.148 2.148A12.061 12.061 0 0116.5 7.605"
                          />
                        </svg>
                      </div>
                    </div>

                    <h1 className="text-2xl font-bold tracking-tight mb-3">
                      {welcome.title}
                    </h1>
                    <p className="text-muted-foreground text-sm leading-relaxed mb-6">
                      {welcome.desc}
                      <br />
                      支持趋势线、水平线、斐波那契回调画图工具
                    </p>

                    {/* 快捷搜索示例 */}
                    <div className="flex flex-wrap justify-center gap-2">
                      {welcome.quickSymbols.map((sym) => (
                        <button
                          key={sym}
                          id={`quick-${sym}`}
                          onClick={() => handleSelectStock(sym, "")}
                          className="px-3 py-1.5 text-xs font-medium rounded-lg bg-white/5 border border-white/8 text-muted-foreground hover:text-foreground hover:bg-white/10 transition-all duration-200 spring-bounce"
                        >
                          {sym}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 居中悬浮底栏 */}
      <FloatingDock currentCategory={activeCategory} onCategoryChange={handleCategoryChange} />
    </div>
  );
}
