---
description: Ask DeepSeek V4 Pro directly, bypassing the router for an explicitly selected prompt.
---

# DeepSeek V4 Pro Ask

## Preflight

Use this only when the user explicitly asks to call DeepSeek or when Codex has already decided the prompt is safe to offload.

## Plan

Call DeepSeek with the requested prompt and optional small context files.

## Commands

Run:

```bash
node plugins/deepseek-flash/scripts/deepseek-delegate.mjs ask --model pro "$ARGUMENTS"
```

For thinking mode:

```bash
node plugins/deepseek-flash/scripts/deepseek-delegate.mjs ask --model pro --thinking enabled "$ARGUMENTS"
```

## Verification

Do not treat the answer as verified repo truth. Verify with Codex tools before editing or making claims.

## Summary

Return the DeepSeek answer and mention the model when useful.

## Next Steps

If the result will affect files, Codex should apply and verify the change itself.
