---
description: Route a simple prompt and call DeepSeek V4 Pro when safe.
---

# DeepSeek V4 Pro Run

## Preflight

Confirm the task is bounded and does not involve secrets, production data, current web facts, destructive operations, or multi-file repository edits.

## Plan

Use the local router first. Only call DeepSeek if the router allows delegation.

## Commands

Run:

```bash
node plugins/deepseek-flash/scripts/deepseek-delegate.mjs run --json "$ARGUMENTS"
```

For explicit small context:

```bash
node plugins/deepseek-flash/scripts/deepseek-delegate.mjs run --context-file path/to/file --json "$ARGUMENTS"
```

## Verification

Treat DeepSeek output as a draft. Codex must verify anything used for code, user-facing claims, or repository changes.

## Summary

Show whether DeepSeek handled the task and include the returned answer.

## Next Steps

If the router refuses delegation, continue the task in Codex.
