"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useDebounce } from "@/lib/use-debounce";
import type { TwelveDataSearchResult, AssetCategory } from "@/lib/types";

interface StockSearchProps {
  /** 用户选中某只资产后的回调 */
  onSelect: (symbol: string, name: string) => void;
  /** 当前选中的资产大类 */
  assetCategory: AssetCategory;
}

/**
 * 通用资产搜索组件 — 带防抖的搜索输入框
 * 对接 /api/stock/search 路由，并能根据大类自动过滤结果
 */
export function StockSearch({ onSelect, assetCategory }: StockSearchProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TwelveDataSearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  // 500ms 防抖
  const debouncedQuery = useDebounce(query, 500);

  // 切换资产大类时，重置搜索框状态
  useEffect(() => {
    setQuery("");
    setResults([]);
    setIsOpen(false);
    setSelectedIndex(-1);
  }, [assetCategory]);

  // 搜索 API 请求
  useEffect(() => {
    if (!debouncedQuery || debouncedQuery.length < 1) {
      setResults([]);
      setIsOpen(false);
      return;
    }

    const controller = new AbortController();

    async function search() {
      setIsLoading(true);
      try {
        const res = await fetch(
          `/api/stock/search?query=${encodeURIComponent(debouncedQuery)}`,
          { signal: controller.signal }
        );
        if (!res.ok) throw new Error("搜索请求失败");

        const data = await res.json();
        const rawResults = data.data || [];

        // 根据当前选中的资产大类进行前端高精度过滤
        let filtered: TwelveDataSearchResult[] = [];

        if (assetCategory === "stocks") {
          filtered = rawResults.filter(
            (item: TwelveDataSearchResult) =>
              item.instrument_type === "Common Stock" ||
              item.instrument_type === "ETF"
          );
        } else if (assetCategory === "crypto") {
          filtered = rawResults.filter(
            (item: TwelveDataSearchResult) =>
              item.instrument_type === "Digital Currency" ||
              item.instrument_type === "Cryptocurrency"
          );
        } else if (assetCategory === "indices") {
          filtered = rawResults.filter(
            (item: TwelveDataSearchResult) =>
              item.instrument_type === "Index"
          );
        }

        setResults(filtered);
        setIsOpen(filtered.length > 0);
        setSelectedIndex(-1);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        console.error("搜索错误:", err);
        setResults([]);
      } finally {
        setIsLoading(false);
      }
    }

    search();
    return () => controller.abort();
  }, [debouncedQuery, assetCategory]);

  // 点击外部关闭
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // 键盘导航
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!isOpen || results.length === 0) return;

      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          setSelectedIndex((prev) => Math.min(prev + 1, results.length - 1));
          break;
        case "ArrowUp":
          e.preventDefault();
          setSelectedIndex((prev) => Math.max(prev - 1, 0));
          break;
        case "Enter":
          e.preventDefault();
          if (selectedIndex >= 0 && selectedIndex < results.length) {
            const item = results[selectedIndex];
            handleSelect(item);
          }
          break;
        case "Escape":
          setIsOpen(false);
          break;
      }
    },
    [isOpen, results, selectedIndex]
  );

  const handleSelect = (item: TwelveDataSearchResult) => {
    setQuery(item.symbol);
    setIsOpen(false);
    onSelect(item.symbol, item.instrument_name);
  };

  // 根据当前大类生成不同的输入框提示
  const getPlaceholder = () => {
    switch (assetCategory) {
      case "stocks":
        return "搜索美股代码或名称（如 AAPL、TSLA）";
      case "crypto":
        return "搜索加密货币代码对（如 BTC/USD、ETH/USD）";
      case "indices":
        return "搜索指数代码（如 IXIC, SPX）";
    }
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-md">
      {/* 搜索输入框 */}
      <div className="relative">
        <svg
          className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
          />
        </svg>
        <Input
          id="stock-search-input"
          placeholder={getPlaceholder()}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => results.length > 0 && setIsOpen(true)}
          className="pl-10 h-11 bg-white/5 border-white/10 text-foreground placeholder:text-muted-foreground/60 rounded-xl focus:ring-2 focus:ring-primary/40 focus:border-primary/40 transition-all"
        />
        {/* 加载指示器 */}
        {isLoading && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            <div className="w-4 h-4 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
          </div>
        )}
      </div>

      {/* 搜索结果下拉 */}
      {isOpen && results.length > 0 && (
        <div className="absolute top-full mt-2 w-full z-50 search-dropdown-enter">
          <div 
            className="shadow-2xl backdrop-blur-2xl bg-black/40 border border-white/10 rounded-2xl p-1.5 max-h-80 overflow-y-auto overflow-x-hidden relative"
            style={{
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.08)",
            }}
          >
            {results.map((item, index) => (
              <button
                key={`${item.symbol}-${item.exchange}`}
                id={`search-result-${index}`}
                className={`
                  w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg
                  text-left transition-all duration-200 border
                  ${
                    index === selectedIndex
                      ? "bg-primary/20 border-primary/40 text-foreground shadow-[0_0_12px_oklch(0.68_0.16_250/35%)] ring-1 ring-primary/30"
                      : "border-transparent hover:bg-white/5 text-foreground/80"
                  }
                `}
                onClick={() => handleSelect(item)}
                onMouseEnter={() => setSelectedIndex(index)}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm tracking-wide">
                      {item.symbol}
                    </span>
                    <Badge
                      variant="secondary"
                      className="text-[10px] px-1.5 py-0 h-4 bg-white/8 text-muted-foreground border-0"
                    >
                      {item.exchange || "GLOBAL"}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 truncate">
                    {item.instrument_name}
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className="text-[10px] shrink-0 border-white/10 text-muted-foreground/70"
                >
                  {item.instrument_type}
                </Badge>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
