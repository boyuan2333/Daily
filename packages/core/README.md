# `@daily/core`

Daily 跨端共享 TypeScript 核心包（路线图 §10 步骤 1）。

## 内容

- **domain**：领域类型、`AppState` 不变量、`StateTransitions` 状态机、介入遥测 / 路由 / 校验 / 提供者缝、待采纳建议
- **persistence**：`StateStore` 抽象、`MemoryStateStore`、`FailSaveStateStore`（真实本地存储属步骤 2）
- **session**：`ExecutionSession`（唯一写入门面；保存确认后才更新内存）
- **presentation**：引导 / 规划 / 收件箱 / 路线列表 / 任务板 / 回顾等纯呈现逻辑

## 技术选型

| 项 | 选择 | 理由 |
| --- | --- | --- |
| 运行时 | Node.js 22+ | Linux 云端可直接跑；与后续 Electron / Capacitor 共用 TS |
| 语言 | TypeScript（strict） | 路线图要求全量 TS 重写 |
| 测试 | Vitest | 原生 ESM、速度快、与 NodeNext 模块解析兼容 |
| 包布局 | `packages/core` | 单包起步，后续 Electron / 移动壳可 workspace 依赖 |

## 命令

```bash
cd packages/core
npm install
npm run typecheck
npm test
```

## 测试映射

见 [`CSHARP_TO_TS_TEST_MAPPING.md`](./CSHARP_TO_TS_TEST_MAPPING.md)。
