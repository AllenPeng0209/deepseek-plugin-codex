---
name: deepseek-flash-router
description: Use when the user wants Codex to reduce cost by delegating simple, low-risk prompts to DeepSeek V4 Pro or Flash, or when deciding whether a prompt is safe to offload.
---

# DeepSeek V4 Router

Use this skill to decide whether a task should be delegated to DeepSeek V4 Pro through the local wrapper. Flash remains available only when explicitly selected.

## Default Boundary

Delegate only bounded, low-risk tasks:

- explain, summarize, rewrite, translate, format, draft, compare, brainstorm, regex, and small snippet generation
- tasks that can be answered from the prompt and explicitly provided `--context-file` inputs
- tasks where a weaker/cheaper model returning a draft is acceptable

Keep the task in Codex:

- multi-file edits, repo-wide refactors, migrations, test fixes, build failures, and architecture decisions
- any task requiring shell commands, browser checks, MCP/app calls, or current web verification
- security, auth, billing, secrets, production systems, legal, financial, medical, or destructive operations
- anything where DeepSeek output would need to be treated as authoritative without Codex verification

## Workflow

1. Run the local router first:

```bash
node plugins/deepseek-flash/scripts/deepseek-delegate.mjs route --json "<task>"
```

2. If `delegate` is `true`, call DeepSeek:

```bash
node plugins/deepseek-flash/scripts/deepseek-delegate.mjs run --json "<task>"
```

3. If context is needed, pass only small, non-secret files:

```bash
node plugins/deepseek-flash/scripts/deepseek-delegate.mjs run --context-file path/to/file "<task>"
```

4. Treat DeepSeek output as a draft. Codex remains responsible for final edits, verification, and user-facing conclusions.

## Environment

Required:

```bash
DEEPSEEK_API_KEY
```

Optional:

```bash
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-v4-pro
DEEPSEEK_PRO_MODEL=deepseek-v4-pro
DEEPSEEK_FLASH_MODEL=deepseek-v4-flash
DEEPSEEK_THINKING=disabled
```

Use `--model pro` to target `DEEPSEEK_PRO_MODEL`. Use `--model flash` only when lower cost is more important than model strength.
