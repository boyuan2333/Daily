# @daily/desktop

Electron 空窗口壳（路线图步骤 3）。

## 范围

- 主进程 + 渲染进程空窗口（TypeScript）
- 最小窗口：**480×320 物理像素**
- 渲染进程无 Node / 无存储访问；本步不接 `ExecutionSession`、无业务界面

## DPI / 最小尺寸

Electron 的 `minWidth` / `minHeight` 是 **DIP**（与 CSS px 同量纲），不是物理像素。

实现：`dip = ceil(physical / scaleFactor)`，常量来自 `@daily/core` 的 `WindowPresentation.MinPhysicalWidth/Height`（480 / 320）。

| 环境 | scaleFactor | 设置的 min DIP | 对应物理像素 |
| --- | --- | --- | --- |
| Linux 云端 xvfb（常见） | 1 | 480×320 | 480×320 |
| 200% 缩放 | 2 | 240×160 | 480×320 |
| 125% 缩放 | 1.25 | 384×256 | ≥480×320 |

限制：

- 跨显示器缩放变化时通过 `display-metrics-changed` 等重新应用最小值。
- 无窗口管理器时，外部 `xdotool windowsize` 可能绕过 Electron 的最小尺寸；有 openbox 等 WM 时会遵守 size hints。
- 验收同时看 `getMinimumSize()`、Electron `setSize` 钳制，以及（有 WM 时）外部缩窗后的 `xwininfo`。

## 渲染进程边界

- `contextIsolation: true`，`nodeIntegration: false`
- 预加载不暴露存储 / 会话 API
- 本步 `sandbox: false`：部分云端 `/dev/shm`（noexec / 权限异常）会导致沙箱渲染进程无法绘制；产品仍禁止渲染进程直接碰存储

## 命令

```bash
# 仓库根目录
npm install
npm run build -w @daily/desktop
npm run test -w @daily/desktop
npm run typecheck -w @daily/desktop

# Linux 云端验收（xvfb + openbox + 截图 + 最小尺寸）
DAILY_DESKTOP_ARTIFACT_DIR=/tmp/daily-desktop-step3 \
  npm run verify:linux -w @daily/desktop
```
