# @daily/desktop

Electron 桌面壳（路线图步骤 5：在步骤 4 壳上接规划侧 AI 鬼影）。

## 范围

- 主进程持有 `ExecutionSession` + SQLite；渲染进程只经窄 IPC 调用控制器
- 引导：单一当前动作；**绝不**显示鬼影 / 待采纳建议
- 规划：路线详情可拆分、重排；AI 开启时在路线详情显示唯一鬼影区域
- AI 可选、默认关闭；关闭时即使有待采纳建议也无建议入口
- 本步用测试数据注入待采纳建议（假/桩）；**不**接真实云端 API / keychain（步骤 6）
- 本步不翻新视觉；不改 C# / WinUI；不合入 PR #5

## 命令

```bash
# 仓库根目录
npm install
npm run build
npm test
npm run typecheck

# 启动（交互）
npm run start -w @daily/desktop

# 带注入鬼影演示数据
npm run start:ghost-demo -w @daily/desktop

# Linux 云端验收：鬼影种子 + 规划有鬼影 / 引导无鬼影截图
DAILY_DESKTOP_ARTIFACT_DIR=/tmp/daily-desktop-step5 \
  npm run verify:linux -w @daily/desktop
```

## 环境变量

| 变量 | 含义 |
| --- | --- |
| `DAILY_DATABASE_PATH` | SQLite 文件路径（默认 userData/`daily-state.sqlite`） |
| `DAILY_DESKTOP_ARTIFACT_DIR` | 截图与验收产物目录 |

## 渲染进程边界

- `contextIsolation: true`，`nodeIntegration: false`
- 预加载只暴露 `window.dailyApi`（getSnapshot / invoke / onSnapshot）
- 不暴露文件系统或 `StateStore`
