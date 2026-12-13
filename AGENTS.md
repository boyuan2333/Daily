# Agent Guidance

## Product Boundary

This repository is for a Windows-local "execution continuity saver", not a generic to-do list. It helps a person resume a route they prepared while clear-headed when they lose context, freeze, or become distracted.

The governing product rule is:

> Planning mode writes the route. Guide mode only reads, executes, pauses, and captures. Guide mode does not re-plan, re-choose, or require the user to explain their state.

Guide mode is an interaction mode the user enters explicitly or the application enters during recovery. It is not a medical state. Do not infer, diagnose, or automatically determine Guide mode from behavior, medical information, brain state, or any other personal signal.

## Non-Negotiable Behavior

- The system may store many routes, projects, paused plans, inbox entries, and archives, but it has at most one active route. `activeRouteId` is the sole source of truth: when it points to a route, that route is the only route with lifecycle status `active`; when it is null, no route may remain `active` and the no-active-route state is valid and required.
- Guide mode shows only the active route's one executable next action. It must not expose a choice of routes, tasks, priorities, or suggestions.
- Capturing an idea must persist the raw text and timestamp before confirming success, then return to the same current action. It may only add an inbox entry; it must never change `activeRouteId`, `currentStepId`, route lifecycle, step completion, or an existing execution snapshot.
- Pausing must persist a complete return anchor even when the user leaves no note.
- A completed fallback returns to the original current step. It must never complete, skip, or replace that step; only an explicit completion against the original step's completion standard can complete it.
- When stuck, use the step's single pre-written fallback. Without one, allow one sentence describing the block, save a pause anchor, and reduce choices to returning or pausing.
- Completing the final step completes and preserves the route, clears the active route, and shows a safe no-active-route state. Never auto-activate another route.
- In the no-active-route state, entering planning mode is the primary entry point and capture is an always-available secondary entry point. Such a capture must not create, activate, or switch a route.
- Switching active routes is allowed only in planning mode. Snapshot the old route first; guide mode and capture can never switch routes.

## Scope Guardrails

- Local-first and offline-capable are required for MVP-0 through MVP-2.
- Do not add accounts, cloud sync, collaboration, gamification, scoring, analytics dashboards, notification spam, or autonomous prioritization.
- AI, if present, is an optional default-off event-driven field-ops layer: do not auto-modify execution state, auto-prioritize, or call the model during silence windows; when AI is off or unreachable the app must remain fully usable. Explicit user-triggered decomposition may still appear later as a planning aid; neither form is required by MVP-0 through MVP-2. Confirmed product wording lives in `docs/PRODUCT_SPEC.md` and `docs/IMPLEMENTATION_PLAN.md`; field-ops engineering conventions are in `docs/plans/2026-11-29-ai-intervention-direction.md` §11.
- Preserve captured ideas so they can be reviewed, converted, or archived in planning mode.
- Archiving is reversible. Inbox entries, routes, steps, and execution snapshots must never be implicitly deleted. Deletion requires explicit user initiation and confirmation; interface simplification, automatic cleanup, and state transitions are never deletion reasons.

## Engineering Guardrails

- Model route state explicitly and test state transitions before UI integrations.
- Use atomic, verified durable writes: a success confirmation may appear only after the local storage layer confirms the relevant write. Follow the confirmed storage choice in `docs/IMPLEMENTATION_PLAN.md`.
- Keep technical choices documented as confirmed, proposed, or open. Do not convert candidates into facts without an explicit decision.
- The repository contains application code. Documentation-only tasks stay within documents; implementation tasks may change in-scope code under the confirmed product and technical decisions.
- Map the task's testable acceptance criteria to automated coverage or a manual acceptance script, using the existing acceptance-to-test mapping where applicable.

## Context by Task

Use the relevant sections of these documents as needed; this is not a reading checklist for every edit. Paths are relative to the repository root.

- Product behavior and state transitions: `docs/PRODUCT_SPEC.md` and the affected criteria in `docs/ACCEPTANCE.md`.
- UI and interaction changes: `docs/UX_DESIGN.md`, the confirmed decisions in `docs/IMPLEMENTATION_PLAN.md`, and the `已确认` UI baseline in `docs/DAILY_UI_UPDATE_NOTES.md` (its raw-feedback sections are not binding decisions). Feedback and proposals do not override core product rules.
- Technical choices and delivery scope: the confirmed decisions and relevant phase in `docs/IMPLEMENTATION_PLAN.md`, plus the assigned task's plan in `docs/plans/` if provided.
- Windows UI verification: the applicable flows and isolated-fixture instructions in `docs/MANUAL_ACCEPTANCE.md`.
- Earlier UI fixes or environment investigations: `docs/UI_FIX_BACKLOG.md` and `docs/TECHNICAL_SPIKE.md` are historical context. Recheck mutable status and environment facts when they matter to the task.
- 当前统一推进方向与任务队列：`docs/plans/2026-12-12-electron-shell-migration-roadmap.md`（按该队列十步推进）。设计依据是 `docs/plans/2026-11-29-ai-intervention-direction.md`。`docs/plans/2026-11-29-ai-first-roadmap.md` 与 `docs/plans/2026-11-23-fluent-redesign-roadmap.md` 保留并标明 superseded，不再作为队列权威；已完成的 C# AI 地基步骤 1–5 作为 TypeScript 移植的行为规格保留。
- 用户已决定（2026-12-11）：AI 为默认关闭的事件驱动可选场务层；关闭或不可达时应用必须完整可用；AI 不得完成、勾选、归档或改写执行状态；引导模式不显示鬼影，建议只在规划模式。规范正文与介入方向 §11 工程约定已套用/批准。
- 用户已决定（2026-12-12）：桌面壳换到 Electron；PR #5（WinUI 鬼影）不合入，行为验收转入新队列。
- 用户已决定（2026-12-13）：先自用后公开；桌面 + 移动共享 web 技术代码库；领域 / 会话 / 存储 / 呈现用 TypeScript 全量重写（废除「保留 C# + .NET 桥」）；可全新 schema、不迁移测试库；云端 AI + keychain 存 key；日常完成看引导接续、规划拆分重排、真实鬼影与观感；体积暂忽略；签名 / 安装包 / 更新属未来阶段。

## Completion & Permissions

- Within the authorized task, proceed with local edits, builds, tests, and reruns using isolated test data without seeking approval at each step. This does not authorize modifying real user data or bypassing tool approval gates.
- Define done from the task's acceptance criteria. For implementation work, build, run the affected tests, inspect the requested behavior, fix failures caused by the change, and rerun affected checks. Record actual commands, results, and any unverified criteria. Do not claim implementation completion without actual test and build evidence. Documentation-only work needs diff, reference, and consistency checks rather than an unrelated application build.
- Continue through verification and fixes instead of stopping at a first implementation for review, unless the task explicitly requires that checkpoint. Respect the task's final review or handoff requirements.
- If a genuine human decision or unavailable capability blocks completion, state the issue and the needed decision or access in one sentence; continue any independent in-scope work and report the blocker through the task's handoff channel.

## Agent Collaboration

- Follow `docs/AGENT_COLLABORATION_PLAYBOOK.md` for prompts, handoffs, same-workspace coordination, independent worktrees, and cross-computer work.
- Treat the playbook as an operational protocol; treat `PRODUCT_SPEC.md`, `ACCEPTANCE.md`, and `IMPLEMENTATION_PLAN.md` as the product and delivery authorities.
