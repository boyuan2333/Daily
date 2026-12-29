# @daily/desktop

Electron 桌面壳（路线图步骤 8a：个人助手本地接入）。

## 范围

- 主进程持有 `ExecutionSession` + SQLite；渲染进程只经窄 IPC 调用控制器
- 引导：单一当前动作；**绝不**显示鬼影 / 待采纳建议
- 规划：左列路线、右列当前详情；步骤可就地展开、拖拽重排
- AI 建议可选、默认关闭；鬼影只在规划路线详情
- API key 只进 Electron `safeStorage`；设置面板用白话标签
- 捕捉为右侧临时抽屉，底下内容仍可辨认
- 窄窗按 720 / 390 / 320 重排，不是缩小桌面布局；用户窗口最小仍是 480×320
- 个人助手本地接口默认关闭，仅回环、需 token
- 不改 C# / WinUI；不做步骤 9+

## 命令

```bash
# 仓库根目录
npm install
npm run build
npm test
npm run typecheck

# 启动（交互）
npm run start -w @daily/desktop

# Linux 云端验收：视觉截图
DAILY_DESKTOP_ARTIFACT_DIR=/tmp/daily-desktop-step8 \
  npm run verify:linux -w @daily/desktop
```

## 环境变量

| 变量 | 含义 |
| --- | --- |
| `DAILY_DATABASE_PATH` | SQLite 文件路径（默认 userData/`daily-state.sqlite`） |
| `DAILY_DESKTOP_ARTIFACT_DIR` | 截图与验收产物目录 |
| `DAILY_AI_ENDPOINT` | 覆盖 OpenAI 兼容端点（测试 / 隔离 mock） |
| `DAILY_AI_MODEL` | 覆盖模型名 |
| `DAILY_ASSISTANT_API` | 设为 `1` 时开启个人助手本地接口（等同 `--assistant-api`） |
| `DAILY_ASSISTANT_API_PORT` | 固定本地接口端口（默认随机） |

## 个人助手本地接口

```bash
npm run start:assistant -w @daily/desktop
```

启动后，日志只打印连接文件路径 `<userData>/assistant-api.json`（权限 0600）。文件内容为 `{ "url", "token" }`，token 每次启动重新生成，退出时删除该文件。

每个请求带 `Authorization: Bearer <token>`。

- `GET /v1/current` → `{ aiEnabled, executionMode, route, currentStep }`
- `POST /v1/suggestions`（`Content-Type: application/json`）→ `201 { "status": "pending" }`

```json
{
  "routeId": "<route.id>",
  "stepId": "<currentStep.id>",
  "kind": "MicroSplit",
  "payload": {
    "candidates": [
      { "actionText": "先打开笔记", "completionStandard": "窗口可见", "doNotDo": "", "isFiveMinuteStarter": true }
    ]
  }
}
```

`Unblock` 的 `payload` 为 `{ "scaffoldKind": "Draft" | "Template" | "Reference", "title", "body" }`。

建议只能针对当前路线的当前步骤，且需要在应用内开启 AI 建议。该步骤已有待采纳或已划掉的建议时拒绝。其余路径一律 404。

## 渲染进程边界

- `contextIsolation: true`，`nodeIntegration: false`
- 预加载只暴露 `window.dailyApi`（getSnapshot / invoke / onSnapshot）
- 不暴露文件系统、`StateStore` 或已保存的 API key
