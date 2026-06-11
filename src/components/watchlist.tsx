"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { AssetCategory } from "@/lib/types";

interface WatchlistItem {
  symbol: string;
  name: string;
}

interface WatchlistProps {
  /** 当前选定资产大类 */
  currentCategory: AssetCategory;
  /** 当前正在看的大类资产代码 */
  currentSymbol: string;
  /** 当前正在看的大类资产名称 */
  currentName?: string;
  /** 点击自选股列表项的回调 */
  onSelectSymbol: (symbol: string, name: string) => void;
}

const DEFAULTS_MAP: Record<AssetCategory, WatchlistItem[]> = {
  stocks: [
    { symbol: "AAPL", name: "Apple Inc." },
    { symbol: "TSLA", name: "Tesla Inc." },
    { symbol: "NVDA", name: "NVIDIA Corp." },
    { symbol: "MSFT", name: "Microsoft Corp." },
  ],
  crypto: [
    { symbol: "BTC/USD", name: "Bitcoin / US Dollar" },
    { symbol: "ETH/USD", name: "Ethereum / US Dollar" },
    { symbol: "SOL/USD", name: "Solana / US Dollar" },
  ],
  indices: [
    { symbol: "IXIC", name: "Nasdaq Composite" },
    { symbol: "SPX", name: "S&P 500 Index" },
    { symbol: "DJI", name: "Dow Jones Industrial Average" },
  ],
};

/**
 * 动态自选股 (Watchlist) 悬浮卡片
 * 极致的 AeroGlass 质感与流体动效
 */
export function Watchlist({
  currentCategory,
  currentSymbol,
  currentName,
  onSelectSymbol,
}: WatchlistProps) {
  const [items, setItems] = useState<WatchlistItem[]>([]);

  // 1. 同步加载与动态隔离本地自选股数据
  useEffect(() => {
    const key = `watchlist_${currentCategory}`;
    const stored = localStorage.getItem(key);
    if (stored) {
      try {
        setItems(JSON.parse(stored));
      } catch (e) {
        const defaults = DEFAULTS_MAP[currentCategory] || [];
        setItems(defaults);
      }
    } else {
      const defaults = DEFAULTS_MAP[currentCategory] || [];
      setItems(defaults);
      localStorage.setItem(key, JSON.stringify(defaults));
    }
  }, [currentCategory]);

  // 2. 添加当前查看资产到自选股
  const handleAddCurrent = () => {
    if (!currentSymbol) return;

    // 检查是否已经存在
    const exists = items.some(
      (item) => item.symbol.toUpperCase() === currentSymbol.toUpperCase()
    );
    if (exists) return;

    const newItem: WatchlistItem = {
      symbol: currentSymbol,
      name: currentName || currentSymbol,
    };

    const updated = [...items, newItem];
    setItems(updated);
    localStorage.setItem(`watchlist_${currentCategory}`, JSON.stringify(updated));
  };

  // 3. 从自选股中删除
  const handleDeleteItem = (symbolToDelete: string, e: React.MouseEvent) => {
    e.stopPropagation(); // 阻止冒泡，避免触发选中事件
    const updated = items.filter((item) => item.symbol !== symbolToDelete);
    setItems(updated);
    localStorage.setItem(`watchlist_${currentCategory}`, JSON.stringify(updated));
  };

  // 判断当前查看资产是否已经在自选股中
  const isCurrentInWatchlist = items.some(
    (item) => item.symbol.toUpperCase() === currentSymbol.toUpperCase()
  );

  const categoryLabel =
    currentCategory === "stocks"
      ? "美股"
      : currentCategory === "crypto"
      ? "数字货币"
      : "指数";

  return (
    <div className="w-full flex flex-col gap-4">
      {/* 自选股卡片主体 — AeroGlass 极致高光质感 */}
      <div
        className="
          relative w-full rounded-2xl bg-white/[0.02] border border-white/10
          p-4 overflow-hidden shadow-[0_12px_40px_rgba(0,0,0,0.3)]
          backdrop-blur-xl transition-all duration-300
        "
        style={{
          boxShadow: "0 12px 40px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255, 255, 255, 0.08)",
        }}
      >
        {/* 顶部标题与添加按钮 */}
        <div className="flex items-center justify-between pb-3 border-b border-white/5 mb-3">
          <div className="flex items-center gap-2">
            <span className="text-base select-none">⭐️</span>
            <span className="text-sm font-semibold tracking-wide">
              {categoryLabel}自选股
            </span>
          </div>

          {/* 添加当前按钮 */}
          {currentSymbol && !isCurrentInWatchlist && (
            <button
              onClick={handleAddCurrent}
              className="
                px-2 py-1 rounded-lg text-[10px] font-semibold tracking-wide
                bg-primary/20 hover:bg-primary/30 text-primary border border-primary/20
                cursor-pointer spring-bounce transition-all duration-200
              "
            >
              ✨ 添加当前
            </button>
          )}
        </div>

        {/* 自选列表区域 — 支持大类滑动切换与单个自选股进出场动画 */}
        <div className="max-h-[320px] overflow-y-auto pr-1 scrollbar-thin">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentCategory}
              initial={{ opacity: 0, x: 15 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -15 }}
              transition={{ duration: 0.25, ease: "easeInOut" }}
              className="space-y-1.5"
            >
              <AnimatePresence mode="popLayout">
                {items.length > 0 ? (
                  items.map((item) => {
                    const isActive = item.symbol.toUpperCase() === currentSymbol.toUpperCase();

                    return (
                      <motion.div
                        key={item.symbol}
                        layoutId={`watchlist-item-${item.symbol}`}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -30 }}
                        transition={{ type: "spring", stiffness: 350, damping: 25 }}
                        onClick={() => onSelectSymbol(item.symbol, item.name)}
                        className={`
                          group relative flex items-center justify-between p-2.5 rounded-xl
                          cursor-pointer transition-all duration-300 border
                          ${
                            isActive
                              ? "bg-primary/15 border-primary/30 text-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
                              : "bg-white/[0.02] border-transparent hover:bg-white/5 hover:border-white/5 text-foreground/80"
                          }
                        `}
                      >
                        {/* 左侧文字信息 */}
                        <div className="flex flex-col gap-0.5 max-w-[80%]">
                          <span className="text-xs font-bold tracking-tight">
                            {item.symbol}
                          </span>
                          <span className="text-[10px] text-muted-foreground truncate">
                            {item.name}
                          </span>
                        </div>

                        {/* 右侧删除按钮 */}
                        <button
                          onClick={(e) => handleDeleteItem(item.symbol, e)}
                          className="
                            opacity-0 group-hover:opacity-100 w-5 h-5 rounded-md
                            bg-white/5 border border-white/5 hover:bg-red-500/10 hover:text-red-400
                            flex items-center justify-center cursor-pointer transition-all duration-200
                          "
                          title="移除自选"
                        >
                          <span className="text-[9px] select-none">✕</span>
                        </button>
                      </motion.div>
                    );
                  })
                ) : (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="text-center py-8 text-xs text-muted-foreground"
                  >
                    自选列表为空
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
