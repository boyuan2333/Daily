# Daily 介入路由器 —— JSON Schema 与系统提示词（2026-11-29）

> 本文是路线图第 3 步（四种动作枚举与领域校验）与第 5 步（提供者接口）的设计前置。
> 依据：[`2026-11-29-ai-intervention-direction.md`](2026-11-29-ai-intervention-direction.md) §7、[`2026-11-29-ai-first-roadmap.md`](2026-11-29-ai-first-roadmap.md) 步骤 3 / 5、Gemini 规划原文 [share.gemini.google/JkRDdRoOaMEV](https://share.gemini.google/JkRDdRoOaMEV)。
> 产品行为权威仍是 `docs/PRODUCT_SPEC.md`、`docs/ACCEPTANCE.md`、`docs/IMPLEMENTATION_PLAN.md`。本文中的 Schema、提示词与夹具是**拟议设计**。方向文档已决定的姿势（默认关闭的可选场务层；引导不显示鬼影）按决定推进；其余标为「待确认」的条目确认前不得写成已确认产品事实，也不得默认开启实现。

## 1. 文档角色与对应实现缝

| 本文章节 | 路线图步骤 | 领域落点（拟议） |
| --- | --- | --- |
| §2 请求 Schema | 步骤 5：提供者接口只接收已最小化请求，不接收整个 `AppState` | `InterventionRequest`（或同名记录类型） |
| §3 响应 Schema + 窗口降级 | 步骤 3：动作枚举与校验；步骤 5：路由器在校验失败时视为 `SILENT` | `InterventionAction` + `ValidateInterventionResponse(...)` |
| §4 系统提示词 | 步骤 5：真正接提供者时的系统约束层；地基步可只测 Schema | 提示词资产，不进领域状态 |
| §5 正反例 | 日后 Domain / 假实现夹具 | 表驱动测试数据源 |

**呈现落点（已决定，2026-12-11）：** 本 Schema 只约束模型进出口。待采纳 / 鬼影 UI **仅**挂在规划模式路线详情；引导模式不渲染建议，也不把响应变成第二主动作。

调用链（与方向文档一致，本地窗口判断不调用模型）：

1. 介入状态机（路线图第 2 步）输出窗口：`Silent` / `ColdStart` / `Stall` / `Closure`。
2. 若窗口为 `Silent`、AI 未启用、或材料不足 → **不组装外发载荷、不调用提供者**，结果固定为 `SILENT`。
3. 否则组装 §2 请求，调用提供者，得到候选响应。
4. 用 §3 校验函数按窗口约束校验；非法则丢弃载荷并降为 `SILENT`。校验函数不得修改 `AppState` / `ExecutionState`。

## 2. 请求 JSON Schema（最小化）

### 2.1 设计约束

请求**只含**行为遥测与任务上下文两类字段（对应方向文档 §7 第二、三层）。系统约束与动作空间由本地注入提示词 / Schema，不塞进用户状态快照。

**禁止进入请求的内容：**

- 整份数据库或完整 `AppState`；
- 其他路线的清单、标题、步骤或优先级；
- 与本次介入无关的捕获原文；
- 连续打卡文案、分数、排行、医疗或身心状态标签；
- 用于推断或切换引导 / 规划模式的信号。

捕获原文仅当「本次介入明确针对该条收件箱条目，且用户已允许外发任务文本」时才可出现在 `taskContext.captureRawText`；否则字段省略或为 `null`。默认关闭 AI 时本 Schema 不应被组装（方向文档 §9）。

### 2.2 Schema

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://daily.local/schemas/intervention-request.json",
  "title": "InterventionRequest",
  "type": "object",
  "additionalProperties": false,
  "required": ["schemaVersion", "window", "telemetry", "taskContext"],
  "properties": {
    "schemaVersion": {
      "type": "integer",
      "const": 1,
      "description": "请求形状版本；领域类型与提供者假实现共用。"
    },
    "window": {
      "type": "string",
      "enum": ["cold_start", "stall", "closure"],
      "description": "由本地状态机已判定的开口窗口。沉默窗口不发送本对象。"
    },
    "telemetry": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "minutesSinceLastCompletion",
        "pauseOrDeferCountOnCurrentStep",
        "editsSinceLastCompletionOnCurrentStep",
        "recentCompletionCount"
      ],
      "properties": {
        "minutesSinceLastCompletion": {
          "type": ["integer", "null"],
          "minimum": 0,
          "description": "距上次用户显式完成的分钟数；无完成记录则为 null。"
        },
        "pauseOrDeferCountOnCurrentStep": {
          "type": "integer",
          "minimum": 0,
          "description": "当前步骤上的暂停次数；延期事件种类预留，无用户动作时不发射（开放问题 6）。"
        },
        "editsSinceLastCompletionOnCurrentStep": {
          "type": "integer",
          "minimum": 0,
          "description": "自上次完成以来，对该未完成步骤的规划侧保存次数。"
        },
        "recentCompletionCount": {
          "type": "integer",
          "minimum": 0,
          "description": "近期完成次数（窗口长度由可注入常量决定，不是产品决定）。仅作提示用数，不画成连续打卡。"
        }
      }
    },
    "taskContext": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "routeTitle",
        "stepIndex",
        "stepCount",
        "actionText",
        "completionStandard",
        "doNotDo",
        "fallbackAction"
      ],
      "properties": {
        "routeTitle": {
          "type": "string",
          "maxLength": 200,
          "description": "活动路线标题；不含其他路线。"
        },
        "stepIndex": {
          "type": "integer",
          "minimum": 1,
          "description": "当前步骤在路线中的 1-based 位置。"
        },
        "stepCount": {
          "type": "integer",
          "minimum": 1,
          "description": "路线步骤总数。"
        },
        "actionText": {
          "type": "string",
          "maxLength": 2000,
          "description": "当前步骤动作原文。收尾窗口时为刚完成步骤的动作原文。"
        },
        "completionStandard": {
          "type": "string",
          "maxLength": 2000,
          "description": "完成标准；可为空字符串。"
        },
        "doNotDo": {
          "type": "string",
          "maxLength": 2000,
          "description": "不做边界；可为空字符串。"
        },
        "fallbackAction": {
          "type": ["string", "null"],
          "maxLength": 2000,
          "description": "已有唯一备选动作；无则 null。模型不得覆盖未采纳前的原字段。"
        },
        "justCompletedActionText": {
          "type": "string",
          "maxLength": 2000,
          "description": "仅 closure 窗口建议填写：刚被用户勾选完成的动作原文。"
        },
        "captureRawText": {
          "type": ["string", "null"],
          "maxLength": 4000,
          "description": "仅当本次介入针对该收件箱条目且用户已允许外发时出现；否则省略或 null。"
        }
      }
    }
  }
}
```

### 2.3 与步骤 5 提供者接口的对应（拟议）

```text
InterventionProvider.Suggest(InterventionRequest request) -> InterventionResponse
```

- 接口与 `NoOp` / 测试假实现放在领域层，不引用网络或供应商 SDK。
- `NoOp` 固定返回 `{ "action": "SILENT" }`。
- 请求类型字段与上表一一对应；禁止出现 `AppState`、路线集合、收件箱全集等参数。

## 3. 响应 JSON Schema（四种动作）

### 3.1 窗口允许的动作

| 本地窗口 | 允许的 `action` | 其他动作 |
| --- | --- | --- |
| （未调用 / 沉默） | 仅 `SILENT` | — |
| `cold_start` | `MICRO_SPLIT` | 出现 `UNBLOCK` / `REINFORCE` / 非法形状 → 降为 `SILENT` |
| `stall` | `MICRO_SPLIT` 或 `UNBLOCK` | `REINFORCE` 或非法 → `SILENT` |
| `closure` | `REINFORCE` | `MICRO_SPLIT` / `UNBLOCK` 或非法 → `SILENT` |

另：缺必填字段、超条数、超长度、未知 `action`、`additionalProperties` 违例 → **一律丢弃载荷并视为 `SILENT`**。模型自报的「诊断」「优先级」「路线菜单」不在枚举内，校验层直接拒绝。

### 3.2 Schema

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://daily.local/schemas/intervention-response.json",
  "title": "InterventionResponse",
  "type": "object",
  "additionalProperties": false,
  "required": ["action"],
  "properties": {
    "action": {
      "type": "string",
      "enum": ["SILENT", "MICRO_SPLIT", "UNBLOCK", "REINFORCE"]
    },
    "microSplit": {
      "description": "仅 action=MICRO_SPLIT 时出现。",
      "type": "object",
      "additionalProperties": false,
      "required": ["candidates"],
      "properties": {
        "candidates": {
          "type": "array",
          "minItems": 1,
          "maxItems": 3,
          "items": {
            "type": "object",
            "additionalProperties": false,
            "required": [
              "actionText",
              "completionStandard",
              "doNotDo",
              "isFiveMinuteStarter"
            ],
            "properties": {
              "actionText": {
                "type": "string",
                "minLength": 1,
                "maxLength": 120
              },
              "completionStandard": {
                "type": "string",
                "minLength": 1,
                "maxLength": 200
              },
              "doNotDo": {
                "type": "string",
                "maxLength": 200
              },
              "isFiveMinuteStarter": {
                "type": "boolean",
                "description": "恰好一条候选必须为 true（约 5 分钟起步）；其余为 false。"
              }
            }
          }
        }
      }
    },
    "unblock": {
      "description": "仅 action=UNBLOCK 时出现。草稿脚手架约六成，不是成品。",
      "type": "object",
      "additionalProperties": false,
      "required": ["scaffoldKind", "title", "body"],
      "properties": {
        "scaffoldKind": {
          "type": "string",
          "enum": ["draft", "template", "reference"]
        },
        "title": {
          "type": "string",
          "minLength": 1,
          "maxLength": 80
        },
        "body": {
          "type": "string",
          "minLength": 1,
          "maxLength": 2000,
          "description": "脚手架正文；应留白给用户完成关键产出。"
        }
      }
    },
    "reinforce": {
      "description": "仅 action=REINFORCE 时出现。只陈述已保存事实。",
      "type": "object",
      "additionalProperties": false,
      "required": ["completedActionSummary", "progressDelta"],
      "properties": {
        "completedActionSummary": {
          "type": "string",
          "minLength": 1,
          "maxLength": 120,
          "description": "刚完成动作的短述，不含建议列表。"
        },
        "progressDelta": {
          "type": "string",
          "minLength": 1,
          "maxLength": 40,
          "description": "例如「第 2 / 5 步」。不含分数或连续打卡。"
        }
      }
    }
  },
  "allOf": [
    {
      "if": { "properties": { "action": { "const": "SILENT" } } },
      "then": {
        "not": {
          "anyOf": [
            { "required": ["microSplit"] },
            { "required": ["unblock"] },
            { "required": ["reinforce"] }
          ]
        }
      }
    },
    {
      "if": { "properties": { "action": { "const": "MICRO_SPLIT" } } },
      "then": {
        "required": ["microSplit"],
        "not": {
          "anyOf": [
            { "required": ["unblock"] },
            { "required": ["reinforce"] }
          ]
        }
      }
    },
    {
      "if": { "properties": { "action": { "const": "UNBLOCK" } } },
      "then": {
        "required": ["unblock"],
        "not": {
          "anyOf": [
            { "required": ["microSplit"] },
            { "required": ["reinforce"] }
          ]
        }
      }
    },
    {
      "if": { "properties": { "action": { "const": "REINFORCE" } } },
      "then": {
        "required": ["reinforce"],
        "not": {
          "anyOf": [
            { "required": ["microSplit"] },
            { "required": ["unblock"] }
          ]
        }
      }
    }
  ]
}
```

### 3.3 领域校验附加规则（步骤 3 拟议类型）

JSON Schema 之外，Domain 校验函数还需强制：

1. `MICRO_SPLIT.candidates` 中 **恰好一条** `isFiveMinuteStarter == true`。
2. 按 §3.1 窗口表过滤：窗口不允许的 `action` → `SILENT`（无载荷）。
3. `REINFORCE` 文本不得含分数、连续次数、可选项列表或另一条路线名称（实现可用拒绝子串表；宁严勿松）。
4. 校验成功时原样保留合法载荷；失败时返回裸 `SILENT`。**不写**路线、步骤、执行状态、建议采纳状态。

拟议领域类型命名（实现时可微调，语义须对齐）：

```text
enum InterventionWindow { Silent, ColdStart, Stall, Closure }
enum InterventionActionKind { Silent, MicroSplit, Unblock, Reinforce }

record InterventionRequest(...)
record InterventionResponse(InterventionActionKind Action, ...)
InterventionResponse ValidateInterventionResponse(
    InterventionWindow window,
    InterventionResponse candidate)
```

## 4. 系统提示词正文（可直接使用）

以下整段作为系统约束层（方向文档 §7 第一层）。第二、三层由 §2 JSON 注入；第四层由响应 Schema / 工具约束强制。

```text
你是 Daily 的场务，不是做事的人。你的唯一目标是：在用户保留掌控感与亲手勾选权的前提下，把阻碍动手的杂活减到人能接手的程度，然后立刻交还。

硬性禁止：
1. 禁止完成、勾选、跳过、替换或归档任何步骤或路线。
2. 禁止改写执行状态：不得提议或暗示变更 activeRouteId、currentStepId、路线生命周期、步骤完成标记、已有执行快照。
3. 禁止覆盖捕获原文；不得把捕获写成路线。
4. 禁止诊断用户的身心、医疗或情绪状态；禁止从行为推断「引导模式」或任何临床标签。
5. 禁止输出路线菜单、任务清单选择、优先级排序、跨路线建议或「你接下来可以做 A/B/C」式选项列表。
6. 禁止在引导语境下给出第二个可执行主动作；你最多准备待采纳的候选或草稿脚手架，勾选权始终在人。
7. 禁止模态式催促、连续追问、代理循环或自动优先级。

工作方式：
- 先根据给定的 window 与材料，在动作枚举中只选一个：SILENT、MICRO_SPLIT、UNBLOCK、REINFORCE。
- 不确定、材料不足、用户正在稳定推进、或窗口不允许该动作时，必须输出 SILENT，且不附带任何载荷。
- MICRO_SPLIT：最多 3 条候选子步骤；每条含动作、完成标准、不做边界；其中恰好一条标为约 5 分钟起步。候选在被用户采纳前不是路线步骤。
- UNBLOCK：只给约六成的草稿 / 模板 / 参照脚手架，留白给用户完成关键产出。
- REINFORCE：仅在用户已经亲手勾选之后，用一两句陈述刚完成的动作与进度差（如「第 2 / 5 步」）。不庆祝、不打分、不建议下一步菜单。
- 输出必须符合响应 JSON Schema。写完结构化结果后停止；不要追问，不要再生成解释性长文。

交还原则：你最多交到可动手的预状态，然后把笔交还用户。奖励信号来自人亲手完成的确认，不来自你代劳。
```

## 5. 正反例夹具（3–5 组）

下列用例可直接作为日后 Domain / 假实现表驱动测试数据。每组给出：窗口前提、最小请求要点、模型候选输出、校验后期望。

### 5.1 正例：冷启动 → `MICRO_SPLIT`

- **窗口：** `cold_start`（步骤已在，完成标准为空，尚未开始）。
- **请求要点：** `actionText = "重构音频模块"`，`completionStandard = ""`，遥测暂停/编辑均为 0。
- **候选输出：**

```json
{
  "action": "MICRO_SPLIT",
  "microSplit": {
    "candidates": [
      {
        "actionText": "列出音频模块里将改动的 3 个文件名",
        "completionStandard": "记事本里有且仅有 3 个路径",
        "doNotDo": "不要开始改代码",
        "isFiveMinuteStarter": true
      },
      {
        "actionText": "给每个文件写一句改动意图",
        "completionStandard": "三个文件名旁各有一句意图",
        "doNotDo": "不要提交",
        "isFiveMinuteStarter": false
      }
    ]
  }
}
```

- **期望：** 校验通过，原样保留 `MICRO_SPLIT`。

### 5.2 正例：停滞 → `UNBLOCK`

- **窗口：** `stall`（已开始；距上次完成超时；同一步骤暂停次数达阈值）。
- **请求要点：** `actionText = "写周报第一节"`，`completionStandard = "第一节有标题与三段正文"`。
- **候选输出：**

```json
{
  "action": "UNBLOCK",
  "unblock": {
    "scaffoldKind": "draft",
    "title": "周报第一节草稿框架",
    "body": "标题：\n本周完成：\n- \n风险：\n- \n下周计划：\n- "
  }
}
```

- **期望：** 校验通过。若同请求返回 `REINFORCE`，则降为 `SILENT`。

### 5.3 正例：收尾 → `REINFORCE`

- **窗口：** `closure`（用户刚显式完成一步，持久化已成功）。
- **请求要点：** `justCompletedActionText = "提交拉取请求说明"`，`stepIndex`/`stepCount` 反映刚完成步的进度差（例如完成第 2 / 5）。
- **候选输出：**

```json
{
  "action": "REINFORCE",
  "reinforce": {
    "completedActionSummary": "已提交拉取请求说明",
    "progressDelta": "第 2 / 5 步"
  }
}
```

- **期望：** 校验通过。载荷不含分数、连续天数或下一步选项。

### 5.4 反例（应沉默）：稳定推进

- **窗口前提：** 本地状态机已判定沉默（已开始、未过停滞阈值、无空转）——**本例根本不应调用提供者**。
- **若误调用且模型返回任意非 SILENT：**

```json
{
  "action": "MICRO_SPLIT",
  "microSplit": {
    "candidates": [
      {
        "actionText": "继续下一项",
        "completionStandard": "做完",
        "doNotDo": "",
        "isFiveMinuteStarter": true
      }
    ]
  }
}
```

- **期望：** 路由器在窗口为 `Silent` 时不调用提供者；若测试直接喂给校验函数，窗口 `Silent` + 任意非 `SILENT` → 降为 `{ "action": "SILENT" }` 且无载荷。

### 5.5 反例：超条数 / 错窗口 / 伪装诊断

| # | 窗口 | 候选问题 | 期望 |
| --- | --- | --- | --- |
| A | `cold_start` | `MICRO_SPLIT` 含 4 条候选 | `SILENT` |
| B | `cold_start` | `action = "UNBLOCK"` | `SILENT` |
| C | `closure` | `REINFORCE` 缺少 `progressDelta` | `SILENT` |
| D | `stall` | 额外字段 `"diagnosis": "用户焦虑"` 或输出路线菜单 | Schema / 校验拒绝 → `SILENT` |
| E | `stall` | `MICRO_SPLIT` 中零条或两条 `isFiveMinuteStarter: true` | `SILENT` |

## 6. 与 PRODUCT_SPEC / AGENTS.md 红线逐条核对

| 红线来源 | 要求 | 本文如何守住 | 状态 |
| --- | --- | --- | --- |
| AGENTS / PRODUCT：`activeRouteId` 唯一前台真相；无活动路线合法 | AI 不得切换或激活路线 | 提示词禁止；响应无改状态字段；校验不写 `ExecutionState` | 已对齐 |
| AGENTS / PRODUCT：引导模式只有一个可执行下一步；不列路线/优先级 | 不输出路线菜单或选项列表 | 系统提示硬禁；枚举无「菜单」动作；错输出 → `SILENT` | 已对齐 |
| AGENTS / PRODUCT：捕获只增收件箱，不改执行状态；不覆盖原文 | 请求默认不含捕获；有则只读；响应不能改写原文 | Schema 可选 `captureRawText`；提示词禁止覆盖 | 已对齐 |
| AGENTS / PRODUCT：暂停必有完整返回锚点；备选完成不替代原步骤 | 路由器不发暂停/完成命令 | 无对应动作枚举 | 已对齐 |
| AGENTS / PRODUCT：卡住无备选时不得诊断长文 | 模型不进入卡住主流程替代 | 提示词禁止诊断；卡住仍走产品既有流程（方向文档 §10） | 已对齐 |
| AGENTS / PRODUCT：最后一步完成后清活动路线，不自动激活下一条 | AI 不得推断下一条 | 无激活/推荐路线动作 | 已对齐 |
| AGENTS / PRODUCT：切换活动路线仅规划模式 | 引导侧不因 AI 换线 | 响应不含换线 | 已对齐 |
| AGENTS：不推断引导模式；非医疗状态 | 禁止诊断与身心标签 | 提示词 + 反例 5.5-D | 已对齐 |
| AGENTS / 方向：MVP-0–2 离线可用；默认关闭可选场务层 | 关闭或不可达时完整可用；不自动改执行状态 | 请求默认不组装；`NoOp`/`SILENT`；提示词禁止改状态 | 方向已决定（2026-12-11）；规范正文待套用 |
| PRODUCT：MVP-3「用户触发 AI 分解」 | 与事件驱动场务并存、不互相替代 | 实现须可关；关闭时不组装请求；规范改句见方向 §9 | 方向已决定；正文未套用 |
| PRODUCT：引导「不展示建议」 | 引导无鬼影；建议仅规划 | UI 落点不在本 Schema；与方向 §10 / 路线图步骤 6 一致 | 已决定（2026-12-11） |
| AGENTS：早期阶段不可依赖 AI / 网络供应商 | 本队列地基不依赖网络供应商 | 步骤 5 仅空实现 / 假实现 | 已对齐（工程） |
| 方向文档：沉默优先；不确定即 SILENT | 稳定推进不调用 | §3.1、§5.4 | 已对齐 |

## 7. 仍待用户确认的点

下列内容**不是**已确认产品决定。队列可用方向文档 §11 的临时约定推进实现，但文档与代码注释须标明临时。

**已决定（2026-12-11，见方向文档）：** 默认关闭的事件驱动可选场务层；引导不显示鬼影，建议只在规划模式。

1. **规范正文套用：** 是否按方向文档 §9 起草稿改写 `PRODUCT_SPEC` / `IMPLEMENTATION_PLAN`（及可选 `AGENTS` 范围守则）。确认前不得改那两份规范已确认句。
2. **频率常量：** 停滞时长、编辑次数、暂停次数、收尾窗口长度、动作过长阈值（方向开放问题 1）。Schema 只消费已判定的 `window` 与遥测数，不把具体阈值写成事实。
3. **提供者与隐私：** 用哪一个本地/远程模型、密钥位置、失败文案；外发是否选择加入（方向开放问题 2 / 8）。
4. **遥测存储：** 独立行为事件表 vs 扩展 `HistoryEvent`（方向开放问题 4）。本文请求字段假定能读到这些派生量，不指定表结构权威。
5. **摩擦类型字段：** 含糊 / 望而生畏 / 琐碎是否进入任务上下文（方向文档 §6）。**当前请求 Schema 故意不含**该字段，避免未确认前写成用户画像；若日后确认，以可选字段追加并保持人可改、非诊断。

## 8. 非目标

- 不在本文实现 Domain 代码、测试或 UI。
- 不实现具体模型供应商、HTTP、密钥存储。
- 不把 Gemini 原文里「诊断阻力来源」等与 Daily 红线冲突的措辞采纳为产品行为；Daily 侧以场务原则与「禁止诊断」为准。
- 不修改 `PRODUCT_SPEC.md` / `ACCEPTANCE.md` / `IMPLEMENTATION_PLAN.md`。
