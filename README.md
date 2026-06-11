# ✨ AeroGlass Stock — 苹果液态玻璃全时段盯盘平台

[![Next.js Version](https://img.shields.io/badge/Next.js-15%2B-blueviolet?style=flat-square&logo=nextdotjs)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5%2B-blue?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4%2B-06B6D4?style=flat-square&logo=tailwindcss)](https://tailwindcss.com/)
[![KlineCharts](https://img.shields.io/badge/KlineCharts-v10-FF4154?style=flat-square)](https://klinecharts.com/)

**AeroGlass Stock** 是一款将**极致苹果液态玻璃 (AeroGlass) 视觉美学**与**量化级全时段盯盘交互**深度融合的美股/数字货币实时行情平台。通过对接 Twelve Data 提供亚秒级的高可靠行情，辅以定制化的 AI 量化分析大脑，为专业交易者呈现极具科技感与视觉震撼力的界面。

---

## 🎨 极致 AeroGlass 视觉系统

*   **液态玻璃毛玻璃质感**：卡片与面板均基于 `backdrop-blur-xl bg-white/[0.02] border border-white/10` 复合而成，边缘搭配偏光高光与微透反光线，完美呈现高透明度的果冻光泽。
*   **全局动态流体背景**：网页底部采用极深色 `#07070a` 为背景，悬浮着四个大半径（400px - 650px）、高模糊（`blur(120px)`）的暗紫（`#1e1b4b`）与科技蓝（`#0f172a`）流体气泡，利用 `orb-drift` 阻尼算法在后台缓缓移动，光斑隐约从卡片底部透出，质感高级。
*   **苹果级果冻动效**：底部的 `FloatingDock` 按钮与列表项均注入了利落的 `Framer Motion` 弹簧物理引擎（Spring-bounce），带有微悬浮与压下反馈，操作顺滑。

---

## 📊 核心功能架构

### 1. 全时段美股盘态识别与高亮高显 (`Phase 8`)
*   **美东时间（Eastern Time）精准判定**：时区无关的解析逻辑。后端路由抓取包含盘前盘后的美股数据（`prepost=true`）；前端通过 `Intl.DateTimeFormat` 转换出真实的纽约时间，自动映射当前所处时段：
    *   🌅 **盘前交易 (Pre-market)**: 04:00 - 09:30 ET
    *   🟢 **常规盘中 (Regular)**: 09:30 - 16:00 ET
    *   🌆 **盘后交易 (After Hours)**: 16:00 - 20:00 ET
    *   🌙 **夜盘交易 (Overnight)**: 20:00 - 次日04:00 ET
    *   ⚪ **已休市 (Closed)**: 周末时段以及周五夜盘后
*   **非常规交易背景高亮**：`klinecharts` 自定义 `sessionBackground` 叠加层根据当前 K 线状态，在其背后绘制极其微弱的 `1% ~ 2.5%` 色块高亮，让非常规时段与普通时段在视觉上清晰隔离开来。
*   **胶囊 Badge**：头部展示动态 Badge，附带 15 秒轮询更新定时器。数字货币（`crypto`）资产自动判定为 `交易中 (24h)`。

### 2. 双尝试限流降级重试与缓存恢复 (`Fault Tolerance`)
*   **后端 API 双发降级**：
    1.  首发请求默认带 `prepost=true` 抓取美股全时段数据。
    2.  若接口超出 Twelve Data 频控限制（如 429 报错）或该资产时段数据为空，后端自动拦截异常，剥离 `prepost` 并**降级重试常规盘正盘数据**。
    3.  若均告失败，则优雅透传状态码 429 的错误 JSON，避免前端抛出未捕获的硬崩溃。
*   **前端 LocalStorage 缓存加载**：遇到 API 报错时，前端优先提取 LocalStorage 历史缓存渲染 K 线。右上角浮现液态微型 Toast：*“API 刷新受限，正在展示缓存数据”*，取代破坏美感的大红字警告。
*   **朦胧磨砂遮罩穿透**：Loading 与 Error 遮罩容器配置 `pointer-events-none` 穿透属性。图表在加载或等待状态下虽有磨砂滤镜，但用户的鼠标点击仍能直达画布，**继续使用画图工具**。

### 3. 量化交互与手绘工具条 (`ChartTools`)
*   **全图鼠标捕获**：提供 **📐 趋势线**、**══ 水平支撑/阻力线** 和 **🧬 斐波那契回调线** 绘图工具，光标在激活状态下呈 `crosshair` 十字准星引导多点画图。
*   **专属清除防误伤**：清除绘图按钮经重构，定向移除 user 绘制线条，绝不误伤底部的全时段背景高亮图层。

### 4. AI 智能诊断大脑 (`/admin`)
*   液态玻璃后台页面，允许用户动态配置第三方的 AI 服务商（OpenAI, DeepSeek, Claude, 自定义）、API Key 以及 Base URL，使用 Server Actions 临时安全持久化。
*   流式传输（SSE）分析接口具备 `AbortController` 18秒请求硬超时控制与 WAF 浏览器规避头，系统提示词严格遵循客观、冷峻的华尔街技术诊断报告风格。

---

## 🛠️ 技术栈与依赖项

*   **核心框架**：Next.js 15+ (App Router, Turbopack 驱动)
*   **语言支持**：TypeScript (严格强类型安全)
*   **图表渲染**：klinecharts v10
*   **样式方案**：Tailwind CSS v4 (原生 oklch 支持)
*   **动画方案**：Framer Motion (级联动画 + 弹簧曲线)

---

## 🚀 快速开始

### 1. 配置环境变量

在项目根目录下创建 `.env.local` 文件，配置您的 API 密钥：

```env
# Twelve Data 实时行情 API 密钥 (https://twelvedata.com/)
TWELVE_DATA_API_KEY=your_twelve_data_api_key_here
```

### 2. 安装依赖并启动

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev
```

打开浏览器访问 [http://localhost:3000](http://localhost:3000) 即可开始体验。

### 3. 项目构建与生产导出

```bash
npm run build
```
编译系统已配置严格的类型断言，确保 0 警告、0 错误顺利生成 Next.js 生产优化包。
