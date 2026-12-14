# @daily/desktop

Electron 桌面壳（路线图步骤 4：引导 / 规划拆分重排 / 收件箱 / 捕捉）。

## 范围

- 主进程持有 `ExecutionSession` + SQLite；渲染进程只经窄 IPC 调用控制器
- 引导：单一当前动作；暂停写入返回锚点
- 规划：路线详情可拆分、上移/下移重排；不破坏 `activeRouteId` / 当前步骤
- 捕捉：只追加收件箱；不改执行状态
- 本步不翻新视觉；不做鬼影 / AI（步骤 5+）

## 命令

```bash
# 仓库根目录
npm install
npm run build
npm test
npm run typecheck

# 启动（交互）
npm run start -w @daily/desktop

# Linux 云端验收：演示种子 + 引导/规划截图
DAILY_DESKTOP_ARTIFACT_DIR=/tmp/daily-desktop-step4 \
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
