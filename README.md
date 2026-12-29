# 幻音 Gen'on (`japanese-lyrics-player-ai`)

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](LICENSE)

> 一款结合 **DeepSeek AI 日语歌词「中文空耳 / 罗马音」生成** 与网易云音乐歌单播放的日系二次元音乐播放器。  
> A Japanese music web player built with Next.js & React, featuring DeepSeek AI-powered Chinese Konger (phonetic transliteration) & Romaji lyrics generation alongside Netease Cloud Music integration.

---

## 核心功能

- **AI 中文空耳 & 罗马音生成（`/api/konger`）**：
  - 支持一键调用 DeepSeek Chat API，将日语 LRC 歌词逐行音译为**中文空耳**或**平文式罗马音（Hepburn）**。
  - 当歌曲本身自带网易云罗马音歌词（`romalrc`）时，支持直接匹配对齐并秒级显示，无需额外消耗 API。
- **网易云音乐搜索、扫码登录与个人歌单**：
  - 内置 `NeteaseCloudMusicApi` 服务（端口 `4000`），通过 Next.js `rewrites` 代理到 `/api/music/*`。
  - 支持关键词搜索歌曲、网易云 App 二维码扫码登录、同步查看个人歌单与歌单曲目。
- **同步歌词滚动与点击跳转**：
  - 自定义 LRC 解析器，播放时自动高亮并居中滚动当前歌词；点击任意一行歌词即可精确跳转进度并播放。
- **二次元主题动效 & PWA 支持**：
  - 樱花飘落粒子特效、全屏点击波纹、Q 版看板娘互动组件以及多张轮播背景与 `manifest.json` PWA 配置。

---

## 技术栈

- **前端框架**：Next.js 16（App Router）、React 19、TypeScript
- **AI 服务**：`openai` SDK 对接 DeepSeek API（`deepseek-chat`）
- **音乐数据服务**：`NeteaseCloudMusicApi`（`server.js` 独立运行于 `4000` 端口）

---

## 快速开始

### 1. 环境准备
- Node.js 18+ 与 npm

### 2. 克隆并安装依赖
```bash
git clone https://github.com/john-zhujia/japanese-lyrics-player-ai.git
cd japanese-lyrics-player-ai
npm install
```

### 3. 配置环境变量
复制示例配置文件并填入你的 DeepSeek API Key（可在 [platform.deepseek.com](https://platform.deepseek.com/) 申请）：

```bash
cp .env.example .env.local
```

编辑 `.env.local`：
```env
DEEPSEEK_API_KEY=sk-你的DeepSeek_API_Key
```

### 4. 启动服务
```bash
npm run dev
```
该命令会使用 `concurrently` 同时启动：
- Next.js 前端与 `/api/konger` 接口：`http://localhost:3000`
- 网易云音乐本地 API 服务：`http://localhost:4000`（由 `/api/music/*` 自动代理）

打开浏览器访问 [http://localhost:3000](http://localhost:3000) 即可使用。

---

## 架构与目录说明

```text
.
├── server.js                      # NeteaseCloudMusicApi 本地服务（端口 4000）
├── next.config.ts                 # /api/music/* -> http://localhost:4000 代理配置
├── public/                        # 静态背景图、Q 版立绘与 PWA manifest.json
├── src/
│   ├── app/
│   │   ├── api/konger/route.ts    # DeepSeek AI 空耳/罗马音生成接口
│   │   ├── layout.tsx             # 页面元数据与 PWA 视口配置
│   │   └── page.tsx               # 主播放器、歌词同步、扫码登录与歌单界面
│   ├── components/
│   │   ├── ChibiMascot.tsx        # Q 版看板娘互动组件
│   │   ├── ClickEffect.tsx        # 点击粒子/波纹特效
│   │   └── SakuraParticles.tsx    # 樱花飘落背景特效
│   └── utils/
│       ├── api.ts                 # 音乐搜索、歌词、播放链接与扫码接口封装
│       └── lrcParser.ts           # LRC 时间轴解析工具
├── .env.example                   # 环境变量模板
├── LICENSE                        # MITNC-1.0 许可协议
└── README.md
```

---

## 注意事项与免责声明

- **非官方关联声明**：本项目仅作为个人前端与 AI 应用学习作品，与网易云音乐（NetEase Cloud Music）及柚子社（Yuzusoft）官方无任何关联。
- **素材版权声明**：`public/` 目录下的游戏封面图与 Q 版角色立绘素材仅用于个人学习交流演示，相关素材版权归原权利人所有；如有侵权，请联系删除或替换。
- **使用合规**：请勿将包含个人 Cookie、API Key 的 `.env.local` 文件提交至代码仓库；请遵守相关平台与 API 服务条款。

---

## 许可协议

本项目采用 [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE)（SPDX: `LicenseRef-MITNC-1.0`，源码可用协议）发布。
