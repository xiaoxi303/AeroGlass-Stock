"use client";

import { useState, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";

interface AiAnalysisPanelProps {
  /** 控制面板显示隐藏 */
  isOpen: boolean;
  /** 关闭面板的回调 */
  onClose: () => void;
  /** 当前选定资产代码 */
  symbol: string;
  /** 资产大类 */
  assetCategory: string;
  /** 获取当前图表最新 K 线数据的方法 */
  getKLines: () => any[];
}

/**
 * 苹果风右侧滑出式 AI 智能分析面板
 * 极致毛玻璃感与流式逐字打字特效
 */
export function AiAnalysisPanel({
  isOpen,
  onClose,
  symbol,
  assetCategory,
  getKLines,
}: AiAnalysisPanelProps) {
  const [aiAnalysis, setAiAnalysis] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  // 切换股票或关闭时重置状态
  useEffect(() => {
    if (!isOpen) {
      setAiAnalysis("");
      setAiLoading(false);
      setAiError("");
    }
  }, [isOpen, symbol]);

  // 调用后端 AI 分析并流式输出结果
  const handleWakeUpAi = useCallback(async () => {
    const klines = getKLines();
    if (!klines || klines.length === 0) {
      setAiError("无可用的 K 线历史数据，请确保已加载图表");
      return;
    }

    setAiLoading(true);
    setAiError("");
    setAiAnalysis("");

    try {
      const response = await fetch("/api/ai/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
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
        throw new Error("流式响应不可读");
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
              // 实现逐字流畅打印效果
              setAiAnalysis((prev) => prev + content);
            } catch (e) {
              console.warn("流解析异常:", e);
            }
          }
        }
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "AI 分析加载异常，请重试");
    } finally {
      setAiLoading(false);
    }
  }, [symbol, assetCategory, getKLines]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* 毛玻璃半透明遮罩背景 */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.5 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40 cursor-pointer"
          />

          {/* 右侧滑出面板容器 — 苹果级极致毛玻璃质感 */}
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 280, damping: 28 }}
            className="
              fixed right-0 top-0 h-full w-full max-w-md z-50 flex flex-col
              bg-white/[0.02] border-l border-white/10 backdrop-blur-3xl shadow-[-10px_0_50px_rgba(0,0,0,0.5)]
              p-6 overflow-hidden
            "
          >
            {/* 顶栏信息 */}
            <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-6">
              <div className="flex items-center gap-2">
                <span className="text-xl">🤖</span>
                <div>
                  <h2 className="text-base font-bold tracking-tight">AI 智能盘面分析</h2>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    大模型量价关系深度诊断
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="w-8 h-8 rounded-lg bg-white/5 border border-white/5 flex items-center justify-center cursor-pointer hover:bg-white/10 transition-colors"
              >
                <span className="text-xs text-muted-foreground hover:text-foreground">✕</span>
              </button>
            </div>

            {/* 大脑激活区 */}
            <div className="mb-6 flex flex-col items-center justify-center text-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-500/20 to-blue-500/20 border border-white/10 flex items-center justify-center shadow-lg mb-4 relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-violet-500/10 to-blue-500/10 animate-pulse" />
                <span className="text-3xl relative z-10">✨</span>
              </div>

              <h3 className="text-sm font-semibold mb-1">
                诊断对象: {symbol} ({assetCategory === "stocks" ? "股票" : assetCategory === "crypto" ? "加密货币" : "指数"})
              </h3>
              <p className="text-xs text-muted-foreground max-w-xs mb-4">
                点击下方按钮唤醒 AI 大脑，分析当前图表中展示的技术指标与画线趋势
              </p>

              <Button
                id="ai-panel-wakeup-btn"
                onClick={handleWakeUpAi}
                disabled={aiLoading}
                className="
                  spring-bounce w-full max-w-xs h-10 rounded-xl
                  bg-gradient-to-br from-violet-500 to-blue-500 text-white font-semibold text-xs
                  shadow-lg shadow-violet-500/20 hover:opacity-95 border-0 cursor-pointer
                "
              >
                {aiLoading ? (
                  <span className="flex items-center gap-1.5">
                    <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    大脑分析中...
                  </span>
                ) : (
                  "✨ 唤醒 AI 盘面大脑"
                )}
              </Button>
            </div>

            {/* AI 分析结果展示区域 */}
            <div className="flex-1 overflow-hidden flex flex-col">
              {(aiAnalysis || aiLoading || aiError) && (
                <div
                  className="
                    flex-1 relative rounded-2xl bg-white/[0.01] border border-white/10
                    p-5 overflow-y-auto min-h-[150px] transition-all duration-300
                  "
                  style={{
                    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06), 0 8px 24px rgba(0,0,0,0.2)",
                  }}
                >
                  {/* 仿苹果液态柔和反光伪高光 */}
                  <div className="absolute top-0 left-0 right-0 h-[40%] bg-gradient-to-b from-white/[0.04] to-transparent pointer-events-none rounded-t-[inherit]" />

                  <div className="relative z-10 font-sans text-xs leading-relaxed text-foreground/80 whitespace-pre-wrap">
                    {aiError ? (
                      <p className="text-destructive text-center py-4">⚠️ {aiError}</p>
                    ) : aiAnalysis ? (
                      <div className="prose prose-invert max-w-none text-foreground/85">
                        {aiAnalysis}
                      </div>
                    ) : (
                      aiLoading && (
                        <div className="flex flex-col items-center justify-center gap-3 py-12 text-muted-foreground">
                          <div className="w-6 h-6 border-2 border-violet-500/30 border-t-violet-500 rounded-full animate-spin" />
                          <span>正在注入历史 K 线数据并提取核心形态指标...</span>
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
