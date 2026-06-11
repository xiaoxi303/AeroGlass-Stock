import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

/**
 * 使用 Inter 字体 — 现代、清晰，适合金融数据展示
 */
const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "AeroGlass Stock — 美股液态玻璃盯盘",
  description:
    "基于 Twelve Data API 的美股实时盯盘平台，融合苹果液态玻璃 UI 设计",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className={`${inter.variable} h-full antialiased dark`}>
      <body className="min-h-full flex flex-col relative overflow-x-hidden">
        {/* 液态玻璃 SVG 滤镜定义 — 全局复用 */}
        <svg className="absolute w-0 h-0" aria-hidden="true">
          <defs>
            {/* 液态融合滤镜：feGaussianBlur + feColorMatrix 实现液体边缘融合 */}
            <filter id="liquid-fusion">
              <feGaussianBlur in="SourceGraphic" stdDeviation="10" result="blur" />
              <feColorMatrix
                in="blur"
                mode="matrix"
                values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8"
                result="fusion"
              />
              <feComposite in="SourceGraphic" in2="fusion" operator="atop" />
            </filter>

            {/* 偏光高光滤镜 */}
            <filter id="glass-highlight">
              <feGaussianBlur in="SourceAlpha" stdDeviation="4" result="blur" />
              <feSpecularLighting
                in="blur"
                surfaceScale="5"
                specularConstant="0.75"
                specularExponent="20"
                result="specular"
              >
                <fePointLight x="-5000" y="-10000" z="20000" />
              </feSpecularLighting>
              <feComposite in="specular" in2="SourceAlpha" operator="in" result="highlight" />
              <feMerge>
                <feMergeNode in="SourceGraphic" />
                <feMergeNode in="highlight" />
              </feMerge>
            </filter>
          </defs>
        </svg>

        {/* 背景流体渐变 — 为液态玻璃组件提供透光背景 */}
        <div className="fluid-background">
          <div className="fluid-orb" />
          <div className="fluid-orb" />
          <div className="fluid-orb" />
          <div className="fluid-orb" />
        </div>

        {/* 页面主内容 */}
        <main className="flex-1 relative z-10">{children}</main>
      </body>
    </html>
  );
}
