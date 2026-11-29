# Incident log: injected session message missing id broke history loading

Date: 2026-08-20

## Symptom

After restarting the web server, one historical session **failed to load** (the entire session was unusable). The inspection found two classes of problems, both rooted in this plugin:

### Problem 1 (startup failure, ruled out in this repository)

Inspection report: the plugin read `ctx.tools` without declaring `export const inject = ['tools']`, cordis refused → the profile could not boot.

**Verification result: this repository (both src and the lib build output) already has `export const inject = ['tools']` (src/index.ts:37); the problem does not exist here** — the inspection side may have judged against an older version. The rule itself stands and must be followed: **any cordis service accessed via `ctx.<serviceName>` must appear in the `inject` declaration**, or cordis throws `cannot get property "<name>" without inject` at a point during boot, far from the offending code.

### Problem 2 (the real incident: corrupted session log)

`echoCompletion()` (src/tools.ts) injected a notice message into the session via `agent.inject()` when a background generation finished; the early implementation passed a **bare object literal**:

```ts
owner.inject({ role: 'user', content: [...], source: {...} })   // missing id
```

But the host's `agent.inject()` contract requires a **well-formed message** (the `Message` shape): the host itself always goes through `createUserMessage()` (`@deepseek-ai/dsh-llm`), which fills in `id: crypto.randomUUID()` and `role: 'user'`. By bypassing the helper, the plugin **wrote a message event without an id into the session log**; on load, `assertMessageEventShape` (packages/core/session/src/index.ts:301) validates everything and **refuses to load the whole session**. 

Evidence: the bad event carried the signature `"source":{"kind":"plugin","plugin":"comfyui","form":"notice",...}`, and its body was exactly the hard-coded Chinese notice text in `echoCompletion`; of 2,238 message events in the full log, exactly this 1 was missing its id.

## Fix

1. **Code** (fixed, src/tools.ts echoCompletion): the injected message now carries the complete shape — `id: crypto.randomUUID()` (same format as the host helper) + `role: 'user'` + `content` + `source`. The fix site carries a CONTRACT comment.
2. **Data** (repaired by the inspection side): the corrupted session log was rewritten and repaired.

## Detection results (2026-08-20, full recheck of this plugin)

- **Code layer**: a repository-wide grep confirmed the only message-injection point is `echoCompletion`, which now includes `id`; `inject = ['tools']` exists in both src and lib.
- **Data layer**: frame-by-frame decompression (`node:zlib` zstdDecompressSync, per-frame scan via the `scanZstdFrames` logic) over all 3 session logs:
  - session-208c847a…: 575 frames / 860 lines / missingId=0
  - session-4f7331fb…: 30998 frames / 42584 lines / missingId=0
  - session-c10ba985…: 9431 frames / 12754 lines / missingId=0
- **Build**: typecheck + build fully green.

## Lessons (must follow)

- **Any message written into the session log / model context must satisfy the host's `Message` contract**: `id` (non-empty string, UUID) + `role` + `content` + `source`, all four present. Use the host's `createUserMessage()` when possible; otherwise hand-construct the same shape (including `id`).
- This class of error gets **zero compile-time hints**, surfaces only at runtime, and reports far from the cause (one exploded at boot, the other at history load days later) — both look like the harness itself is broken. Plugins must actively honor the contract.
- Session logs are append-only persistent data: **one bad event = the whole session is bricked** (validation failure refuses the load), and the repair must rewrite already-persisted files (stop the process, back up, re-compress) — extremely costly. Better to fail the injection than to write bad data (`echoCompletion` is already wrapped in try/catch, best-effort).
- After adding any code path that "injects content into the session/model", re-check the session logs with the detection script (`scripts/analyze-sessions.mjs`).