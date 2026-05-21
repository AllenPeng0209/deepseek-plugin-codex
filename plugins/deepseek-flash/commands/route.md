---
description: Decide whether a prompt is safe to delegate to DeepSeek V4 Pro.
---

# DeepSeek V4 Pro Route

## Preflight

Read the user's task text. Do not inspect repo files unless the user explicitly asks for routing with a provided file.

## Plan

Classify the task as simple delegation or keep-in-Codex.

## Commands

Run:

```bash
node plugins/deepseek-flash/scripts/deepseek-delegate.mjs route --json "$ARGUMENTS"
```

## Verification

Check `delegate`, `category`, `confidence`, and `reasons`.

## Summary

Return the routing decision concisely.

## Next Steps

If delegated, use the `run` command. If refused, keep the work in Codex.
