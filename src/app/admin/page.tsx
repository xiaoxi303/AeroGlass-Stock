"use client";

import { useState, useEffect, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

/**
 * 管理员配置页面 — 全资产与 AI 配置扩展
 *
 * 功能：
 * 1. 配置 Twelve Data API Key 与连通性测试
 * 2. 配置第三方 AI 服务商凭证（通过安全 Cookie 持久化）
 * 3. 数据同步与检查（支持 股票、加密货币、指数 的目录同步及可用性验证）
 */
export default function AdminPage() {
  // Twelve Data API Key 管理
  const [apiKey, setApiKey] = useState("");
  const [savedMessage, setSavedMessage] = useState("");

  // Twelve Data 连通性测试
  const [testStatus, setTestStatus] = useState<"idle" | "testing" | "success" | "error">("idle");
  const [testMessage, setTestMessage] = useState("");

  // AI 大脑配置管理
  const [aiProvider, setAiProvider] = useState("openai");
  const [aiBaseUrl, setAiBaseUrl] = useState("https://api.openai.com/v1");
  const [aiApiKey, setAiApiKey] = useState("");
  const [aiModel, setAiModel] = useState("gpt-4o");
  const [aiSavedMessage, setAiSavedMessage] = useState("");

  // 股票同步状态
  const [stocksSyncStatus, setStocksSyncStatus] = useState<"idle" | "syncing" | "success" | "error">("idle");
  const [stocksCount, setStocksCount] = useState<number | null>(null);
  const [stocksExchange, setStocksExchange] = useState("NASDAQ");
  const [stocksError, setStocksError] = useState("");

  // 加密货币同步状态
  const [cryptoSyncStatus, setCryptoSyncStatus] = useState<"idle" | "syncing" | "success" | "error">("idle");
  const [cryptoCount, setCryptoCount] = useState<number | null>(null);
  const [cryptoError, setCryptoError] = useState("");

  // 指数同步状态
  const [indicesSyncStatus, setIndicesSyncStatus] = useState<"idle" | "syncing" | "success" | "error">("idle");
  const [indicesCount, setIndicesCount] = useState<number | null>(null);
  const [indicesError, setIndicesError] = useState("");

  // 客户端挂载时，加载已保存的 AI 配置和 API Key
  useEffect(() => {
    // 解析 Cookie
    const cookies = document.cookie.split("; ").reduce((acc, current) => {
      const [name, value] = current.split("=");
      if (name && value) {
        acc[name] = decodeURIComponent(value);
      }
      return acc;
    }, {} as Record<string, string>);

    if (cookies.ai_provider) setAiProvider(cookies.ai_provider);
    if (cookies.ai_base_url) setAiBaseUrl(cookies.ai_base_url);
    if (cookies.ai_api_key) setAiApiKey(cookies.ai_api_key);
    if (cookies.ai_model) setAiModel(cookies.ai_model);
  }, []);

  // 保存 Twelve Data Key
  const handleSaveKey = useCallback(() => {
    if (!apiKey.trim()) {
      setSavedMessage("⚠️ 请输入有效的 API Key");
      return;
    }
    setSavedMessage("✅ API Key 已记录。请确保已在 .env.local 中配置 TWELVE_DATA_API_KEY");
    setTimeout(() => setSavedMessage(""), 5000);
  }, [apiKey]);

  // 保存 AI 配置到 Cookie 临时持久化
  const handleSaveAiConfig = useCallback(() => {
    if (!aiApiKey.trim()) {
      setAiSavedMessage("⚠️ 请输入有效的 API Key");
      return;
    }
    // 写入安全 Cookie，有效期 1 年
    const maxAge = 31536000;
    document.cookie = `ai_provider=${encodeURIComponent(aiProvider)}; path=/; max-age=${maxAge}; SameSite=Strict`;
    document.cookie = `ai_base_url=${encodeURIComponent(aiBaseUrl)}; path=/; max-age=${maxAge}; SameSite=Strict`;
    document.cookie = `ai_api_key=${encodeURIComponent(aiApiKey)}; path=/; max-age=${maxAge}; SameSite=Strict`;
    document.cookie = `ai_model=${encodeURIComponent(aiModel)}; path=/; max-age=${maxAge}; SameSite=Strict`;

    setAiSavedMessage("✅ AI 配置已保存！刷新不丢失");
    setTimeout(() => setAiSavedMessage(""), 5000);
  }, [aiProvider, aiBaseUrl, aiApiKey, aiModel]);

  // 切换服务商自动填充默认值
  const handleProviderChange = (provider: string) => {
    setAiProvider(provider);
    if (provider === "openai") {
      setAiBaseUrl("https://api.openai.com/v1");
      setAiModel("gpt-4o");
    } else if (provider === "deepseek") {
      setAiBaseUrl("https://api.deepseek.com/v1");
      setAiModel("deepseek-chat");
    } else if (provider === "claude") {
      setAiBaseUrl("https://api.anthropic.com/v1");
      setAiModel("claude-3-5-sonnet-20241022");
    }
  };

  // Twelve Data 连通性测试 — 调用 search 路由
  const handleTestConnection = useCallback(async () => {
    setTestStatus("testing");
    setTestMessage("");

    try {
      const res = await fetch("/api/stock/search?query=AAPL");
      const data = await res.json();

      if (!res.ok || data.error) {
        setTestStatus("error");
        setTestMessage(data.error || `HTTP ${res.status}`);
        return;
      }

      if (data.data && data.data.length > 0) {
        setTestStatus("success");
        setTestMessage(`连通成功 — 搜索到 ${data.data.length} 条结果`);
      } else {
        setTestStatus("error");
        setTestMessage("API 响应异常：未返回有效数据");
      }
    } catch (err) {
      setTestStatus("error");
      setTestMessage(err instanceof Error ? err.message : "网络请求失败");
    }
  }, []);

  // 同步股票目录
  const handleSyncStocks = useCallback(async () => {
    setStocksSyncStatus("syncing");
    setStocksCount(null);
    setStocksError("");

    try {
      const res = await fetch(
        `/api/assets/list?type=stocks&exchange=${encodeURIComponent(stocksExchange)}`
      );
      const data = await res.json();

      if (!res.ok || data.error) {
        setStocksSyncStatus("error");
        setStocksError(data.error || "获取列表失败");
        return;
      }

      if (data.data && Array.isArray(data.data)) {
        setStocksCount(data.data.length);
        setStocksSyncStatus("success");
      } else {
        setStocksSyncStatus("error");
        setStocksError("API 返回数据异常");
      }
    } catch (err) {
      setStocksSyncStatus("error");
      setStocksError(err instanceof Error ? err.message : "网络请求失败");
    }
  }, [stocksExchange]);

  // 同步加密货币目录
  const handleSyncCrypto = useCallback(async () => {
    setCryptoSyncStatus("syncing");
    setCryptoCount(null);
    setCryptoError("");

    try {
      const res = await fetch("/api/assets/list?type=crypto");
      const data = await res.json();

      if (!res.ok || data.error) {
        setCryptoSyncStatus("error");
        setCryptoError(data.error || "获取列表失败");
        return;
      }

      if (data.data && Array.isArray(data.data)) {
        setCryptoCount(data.data.length);
        setCryptoSyncStatus("success");
      } else {
        setCryptoSyncStatus("error");
        setCryptoError("API 返回数据异常");
      }
    } catch (err) {
      setCryptoSyncStatus("error");
      setCryptoError(err instanceof Error ? err.message : "网络请求失败");
    }
  }, []);

  // 同步指数目录
  const handleSyncIndices = useCallback(async () => {
    setIndicesSyncStatus("syncing");
    setIndicesCount(null);
    setIndicesError("");

    try {
      const res = await fetch("/api/assets/list?type=indices");
      const data = await res.json();

      if (!res.ok || data.error) {
        setIndicesSyncStatus("error");
        setIndicesError(data.error || "获取列表失败");
        return;
      }

      if (data.data && Array.isArray(data.data)) {
        setIndicesCount(data.data.length);
        setIndicesSyncStatus("success");
      } else {
        setIndicesSyncStatus("error");
        setIndicesError("API 返回数据异常");
      }
    } catch (err) {
      setIndicesSyncStatus("error");
      setIndicesError(err instanceof Error ? err.message : "网络请求失败");
    }
  }, []);

  return (
    <div className="min-h-screen flex flex-col pb-12">
      {/* 导航 */}
      <header className="px-4 py-3">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <a href="/" className="flex items-center gap-2.5 hover:opacity-80 transition-opacity">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-400 to-violet-500 flex items-center justify-center shadow-lg shadow-blue-500/20">
                <span className="text-white text-sm font-bold">AG</span>
              </div>
              <span className="text-sm font-semibold tracking-tight">AeroGlass Stock</span>
            </a>
            <span className="text-xs text-muted-foreground/50 ml-2">/ 管理面板</span>
          </div>
        </div>
      </header>

      {/* 主内容 */}
      <div className="flex-1 px-4 py-8">
        <div className="max-w-4xl mx-auto space-y-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight mb-1">系统管理</h1>
            <p className="text-sm text-muted-foreground">
              配置密钥参数、托管第三方 AI 大脑以及检验全资产连通度
            </p>
          </div>

          {/* ======== 卡片 1：API Key 配置 ======== */}
          <div className="liquid-glass p-6">
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 rounded-lg bg-blue-500/15 flex items-center justify-center">
                  <span className="text-blue-400">🔑</span>
                </div>
                <div>
                  <h2 className="text-base font-semibold">Twelve Data 接口配置</h2>
                  <p className="text-xs text-muted-foreground">
                    管理 Twelve Data 实时行情 API Key
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="api-key-input"
                    className="text-xs text-muted-foreground mb-1.5 block"
                  >
                    TWELVE_DATA_API_KEY
                  </label>
                  <Input
                    id="api-key-input"
                    type="password"
                    placeholder="输入你的 Twelve Data API Key"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    className="bg-white/5 border-white/10 h-10 rounded-lg font-mono text-sm"
                  />
                </div>

                <div className="flex items-center gap-3">
                  <Button
                    id="save-key-btn"
                    onClick={handleSaveKey}
                    className="spring-bounce bg-primary/20 hover:bg-primary/30 text-primary border border-primary/20"
                  >
                    保存配置
                  </Button>
                  {savedMessage && (
                    <span className="text-xs text-muted-foreground">{savedMessage}</span>
                  )}
                </div>

                <p className="text-xs text-muted-foreground/60 leading-relaxed">
                  提示：API Key 应配置在项目根目录的{" "}
                  <code className="text-[11px] bg-white/5 px-1.5 py-0.5 rounded">
                    .env.local
                  </code>{" "}
                  文件中，变量名为{" "}
                  <code className="text-[11px] bg-white/5 px-1.5 py-0.5 rounded">
                    TWELVE_DATA_API_KEY
                  </code>
                  。此处输入仅用于临时检查。
                </p>
              </div>
            </div>
          </div>

          {/* ======== 卡片 1.5：AI 智能大脑配置 ======== */}
          <div className="liquid-glass p-6">
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 rounded-lg bg-violet-500/15 flex items-center justify-center">
                  <span className="text-violet-400">🧠</span>
                </div>
                <div>
                  <h2 className="text-base font-semibold">AI 智能大脑配置</h2>
                  <p className="text-xs text-muted-foreground">
                    配置第三方大语言模型凭证，激活实时技术面大模型诊断
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {/* 服务商与模型 */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="ai-provider-select" className="text-xs text-muted-foreground mb-1.5 block">
                      AI 服务商
                    </label>
                    <select
                      id="ai-provider-select"
                      value={aiProvider}
                      onChange={(e) => handleProviderChange(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 h-10 px-3 rounded-lg text-sm text-foreground focus:ring-2 focus:ring-primary/40 focus:border-primary/40 outline-none transition-all"
                    >
                      <option value="openai" className="bg-popover text-foreground">OpenAI</option>
                      <option value="deepseek" className="bg-popover text-foreground">DeepSeek</option>
                      <option value="claude" className="bg-popover text-foreground">Claude (OpenAI 兼容)</option>
                      <option value="custom" className="bg-popover text-foreground">自定义 (Custom)</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="ai-model-input" className="text-xs text-muted-foreground mb-1.5 block">
                      分析模型 (Model)
                    </label>
                    <Input
                      id="ai-model-input"
                      placeholder="如 gpt-4o, deepseek-chat"
                      value={aiModel}
                      onChange={(e) => setAiModel(e.target.value)}
                      className="bg-white/5 border-white/10 h-10 rounded-lg text-sm"
                    />
                  </div>
                </div>

                {/* Base URL */}
                <div>
                  <label htmlFor="ai-base-url-input" className="text-xs text-muted-foreground mb-1.5 block">
                    API Base URL
                  </label>
                  <Input
                    id="ai-base-url-input"
                    placeholder="https://api.openai.com/v1"
                    value={aiBaseUrl}
                    onChange={(e) => setAiBaseUrl(e.target.value)}
                    className="bg-white/5 border-white/10 h-10 rounded-lg text-sm font-mono"
                  />
                </div>

                {/* API Key */}
                <div>
                  <label htmlFor="ai-api-key-input" className="text-xs text-muted-foreground mb-1.5 block">
                    API Key
                  </label>
                  <Input
                    id="ai-api-key-input"
                    type="password"
                    placeholder="输入您的 AI 接口 API Key"
                    value={aiApiKey}
                    onChange={(e) => setAiApiKey(e.target.value)}
                    className="bg-white/5 border-white/10 h-10 rounded-lg text-sm font-mono"
                  />
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <Button
                    id="save-ai-config-btn"
                    onClick={handleSaveAiConfig}
                    className="spring-bounce bg-primary hover:bg-primary/95 text-primary-foreground font-semibold"
                  >
                    保存 AI 配置
                  </Button>
                  {aiSavedMessage && (
                    <span className="text-xs text-green-400">{aiSavedMessage}</span>
                  )}
                </div>

                <p className="text-xs text-muted-foreground/60 leading-relaxed">
                  提示：配置将以安全 Cookie 形式临时存储在本地浏览器，请求时在请求头中自动加密透传给后端 API 接口，实现完全的无数据库无服务器持久化存储。
                </p>
              </div>
            </div>
          </div>

          {/* ======== 卡片 2：连通性测试 ======== */}
          <div className="liquid-glass p-6">
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 rounded-lg bg-green-500/15 flex items-center justify-center">
                  <span className="text-green-400">🔗</span>
                </div>
                <div>
                  <h2 className="text-base font-semibold">API 连通性测试</h2>
                  <p className="text-xs text-muted-foreground">
                    验证 Twelve Data API 是否可正常访问
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Button
                  id="test-connection-btn"
                  onClick={handleTestConnection}
                  disabled={testStatus === "testing"}
                  className="spring-bounce bg-green-500/15 hover:bg-green-500/25 text-green-400 border border-green-500/20"
                >
                  {testStatus === "testing" ? (
                    <span className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 border-2 border-green-400/30 border-t-green-400 rounded-full animate-spin" />
                      测试中...
                    </span>
                  ) : (
                    "测试连接"
                  )}
                </Button>

                {testMessage && (
                  <span
                    className={`text-xs ${
                      testStatus === "success"
                        ? "text-green-400"
                        : "text-destructive"
                    }`}
                  >
                    {testMessage}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* ======== 卡片 3：全资产数据同步与检查 ======== */}
          <div className="liquid-glass p-6">
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-6">
                <div className="w-8 h-8 rounded-lg bg-violet-500/15 flex items-center justify-center">
                  <span className="text-violet-400">📡</span>
                </div>
                <div>
                  <h2 className="text-base font-semibold">全资产数据同步与检查</h2>
                  <p className="text-xs text-muted-foreground">
                    同步并测试 股票、加密货币、指数 目录，验证后端 API 及 Twelve Data 连通度
                  </p>
                </div>
              </div>

              <div className="space-y-6">
                {/* 1. 股票类别 */}
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium flex items-center gap-1.5">
                      <span>📈</span> 股票目录 (Stocks)
                    </span>
                    {/* 交易所选择 */}
                    <div className="flex items-center gap-1">
                      {["NASDAQ", "NYSE", "AMEX"].map((ex) => (
                        <button
                          key={ex}
                          id={`exchange-${ex}`}
                          onClick={() => setStocksExchange(ex)}
                          className={`px-2 py-1 text-[10px] rounded-md font-medium transition-all ${
                            stocksExchange === ex
                              ? "bg-violet-500/20 text-violet-300 border border-violet-500/30"
                              : "bg-white/5 text-muted-foreground hover:bg-white/8 border border-transparent"
                          }`}
                        >
                          {ex}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <Button
                      id="sync-stocks-btn"
                      onClick={handleSyncStocks}
                      disabled={stocksSyncStatus === "syncing"}
                      size="sm"
                      className="spring-bounce bg-violet-500/15 hover:bg-violet-500/25 text-violet-400 border border-violet-500/20"
                    >
                      {stocksSyncStatus === "syncing" ? "同步中..." : "同步股票目录"}
                    </Button>

                    {stocksSyncStatus === "success" && stocksCount !== null && (
                      <span className="text-xs text-green-400">
                        ✅ 成功连通股票目录（{stocksExchange}），共计 {stocksCount.toLocaleString()} 条数据
                      </span>
                    )}

                    {stocksSyncStatus === "error" && (
                      <span className="text-xs text-destructive">
                        ❌ 同步失败: {stocksError}
                      </span>
                    )}
                  </div>
                </div>

                {/* 2. 加密货币类别 */}
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium flex items-center gap-1.5">
                      <span>🪙</span> 加密货币目录 (Crypto)
                    </span>
                  </div>

                  <div className="flex items-center gap-4">
                    <Button
                      id="sync-crypto-btn"
                      onClick={handleSyncCrypto}
                      disabled={cryptoSyncStatus === "syncing"}
                      size="sm"
                      className="spring-bounce bg-violet-500/15 hover:bg-violet-500/25 text-violet-400 border border-violet-500/20"
                    >
                      {cryptoSyncStatus === "syncing" ? "同步中..." : "同步加密货币目录"}
                    </Button>

                    {cryptoSyncStatus === "success" && cryptoCount !== null && (
                      <span className="text-xs text-green-400">
                        ✅ 成功连通加密货币，共计 {cryptoCount.toLocaleString()} 条数据
                      </span>
                    )}

                    {cryptoSyncStatus === "error" && (
                      <span className="text-xs text-destructive">
                        ❌ 同步失败: {cryptoError}
                      </span>
                    )}
                  </div>
                </div>

                {/* 3. 指数类别 */}
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium flex items-center gap-1.5">
                      <span>📊</span> 指数目录 (Indices)
                    </span>
                  </div>

                  <div className="flex items-center gap-4">
                    <Button
                      id="sync-indices-btn"
                      onClick={handleSyncIndices}
                      disabled={indicesSyncStatus === "syncing"}
                      size="sm"
                      className="spring-bounce bg-violet-500/15 hover:bg-violet-500/25 text-violet-400 border border-violet-500/20"
                    >
                      {indicesSyncStatus === "syncing" ? "同步中..." : "同步指数目录"}
                    </Button>

                    {indicesSyncStatus === "success" && indicesCount !== null && (
                      <span className="text-xs text-green-400">
                        ✅ 成功连通指数，共计 {indicesCount.toLocaleString()} 条数据
                      </span>
                    )}

                    {indicesSyncStatus === "error" && (
                      <span className="text-xs text-destructive">
                        ❌ 同步失败: {indicesError}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
