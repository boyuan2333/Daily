# @daily/desktop

Electron 桌面壳（路线图步骤 6：真实云端 AI 提供者 + keychain 存 key；默认关闭）。

## 范围

- 主进程持有 `ExecutionSession` + SQLite；渲染进程只经窄 IPC 调用控制器
- 引导：单一当前动作；**绝不**显示鬼影 / 待采纳建议
- 规划：路线详情可拆分、重排；AI 开启且已保存 key 时，经真实提供者适配器取建议并显示唯一鬼影区域
- AI 可选、默认关闭；关闭或未配置 key 时零外呼、无鬼影
- API key 只进 Electron `safeStorage`（OS 安全存储）；不写明文配置、SQLite、日志或渲染快照
- 端点 / 模型可配置（OpenAI 兼容 `/chat/completions`）；实现默认值不是锁定供应商
- 本步不翻新视觉；不改 C# / WinUI；不做步骤 7+

## 命令

```bash
# 仓库根目录
npm install
npm run build
npm test
npm run typecheck

# 启动（交互）
npm run start -w @daily/desktop

# Linux 云端验收：mock 传输层 + 真实提供者适配器截图
DAILY_DESKTOP_ARTIFACT_DIR=/tmp/daily-desktop-step6 \
  npm run verify:linux -w @daily/desktop
```

## 环境变量

| 变量 | 含义 |
| --- | --- |
| `DAILY_DATABASE_PATH` | SQLite 文件路径（默认 userData/`daily-state.sqlite`） |
| `DAILY_DESKTOP_ARTIFACT_DIR` | 截图与验收产物目录 |
| `DAILY_AI_ENDPOINT` | 覆盖 OpenAI 兼容端点（测试 / 隔离 mock） |
| `DAILY_AI_MODEL` | 覆盖模型名 |

## 渲染进程边界

- `contextIsolation: true`，`nodeIntegration: false`
- 预加载只暴露 `window.dailyApi`（getSnapshot / invoke / onSnapshot）
- 不暴露文件系统、`StateStore` 或已保存的 API key
