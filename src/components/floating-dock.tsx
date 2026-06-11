"use client";

import { motion } from "framer-motion";
import type { AssetCategory } from "@/lib/types";

interface FloatingDockProps {
  currentCategory: AssetCategory;
  onCategoryChange: (category: AssetCategory) => void;
}

interface DockItem {
  category: AssetCategory;
  label: string;
  icon: string;
}

const DOCK_ITEMS: DockItem[] = [
  { category: "stocks", label: "股票", icon: "📈" },
  { category: "crypto", label: "加密货币", icon: "🪙" },
  { category: "indices", label: "指数", icon: "📊" },
];

/**
 * 苹果风居中悬浮底栏 (Floating Dock Bar)
 * 具备极致毛玻璃背景、高光边缘与果冻悬浮弹簧动效
 */
export function FloatingDock({ currentCategory, onCategoryChange }: FloatingDockProps) {
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4">
      {/* 悬浮底栏容器 — 苹果 AeroGlass 极致质感 */}
      <div
        className="
          flex items-center gap-3 px-4 py-2.5 rounded-2xl
          bg-white/[0.04] border border-white/10
          backdrop-blur-xl saturate-150 shadow-[0_24px_50px_rgba(0,0,0,0.5)]
          relative
        "
        style={{
          boxShadow: "0 24px 50px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255, 255, 255, 0.15)",
        }}
      >
        {DOCK_ITEMS.map((item) => {
          const isActive = currentCategory === item.category;

          return (
            <motion.button
              key={item.category}
              id={`dock-item-${item.category}`}
              onClick={() => onCategoryChange(item.category)}
              className="
                relative flex flex-col items-center justify-center w-14 h-14 rounded-xl
                cursor-pointer text-foreground/70 transition-colors duration-200
                hover:text-foreground
              "
              // 苹果级利落弹簧悬浮动画 (Hover Spring)
              whileHover={{
                scale: 1.18,
                y: -6,
              }}
              whileTap={{ scale: 0.95 }}
              transition={{
                type: "spring",
                stiffness: 300,
                damping: 20,
              }}
            >
              {/* 背景选中光晕 */}
              {isActive && (
                <motion.div
                  layoutId="active-dock-bg"
                  className="absolute inset-0 bg-white/10 border border-white/10 rounded-xl -z-10"
                  transition={{
                    type: "spring",
                    stiffness: 300,
                    damping: 23,
                  }}
                  style={{
                    boxShadow: "0 4px 12px rgba(0,0,0,0.15), inset 0 1px 0 rgba(255,255,255,0.1)",
                  }}
                />
              )}

              {/* 图标与文字 */}
              <span className="text-xl leading-none select-none">{item.icon}</span>
              <span className="text-[10px] font-medium mt-1 tracking-wide select-none">
                {item.label}
              </span>

              {/* 激活状态下方小圆点 */}
              {isActive && (
                <motion.div
                  layoutId="active-dock-dot"
                  className="absolute bottom-1 w-1 h-1 rounded-full bg-primary"
                  transition={{
                    type: "spring",
                    stiffness: 300,
                    damping: 20,
                  }}
                />
              )}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
