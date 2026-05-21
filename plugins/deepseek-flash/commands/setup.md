---
description: Check whether the DeepSeek V4 Pro delegate is configured for Codex.
---

# DeepSeek V4 Pro Setup

## Preflight

Run:

```bash
node plugins/deepseek-flash/scripts/deepseek-delegate.mjs setup
```

This command does not make a network request by default.

## Plan

Verify Node.js, `DEEPSEEK_API_KEY`, endpoint, and model settings.

## Commands

Use `--json` when structured output is needed:

```bash
node plugins/deepseek-flash/scripts/deepseek-delegate.mjs setup --json
```

Use `--check-api` only when the user wants a live DeepSeek API health check:

```bash
node plugins/deepseek-flash/scripts/deepseek-delegate.mjs setup --check-api
```

## Verification

Ready means Node.js is supported and `DEEPSEEK_API_KEY` is present. Live API availability is verified only with `--check-api`.

## Summary

Report whether the delegate is ready and list missing environment variables without printing secret values.

## Next Steps

If missing, ask the user to export `DEEPSEEK_API_KEY` and optionally `DEEPSEEK_PRO_MODEL`, `DEEPSEEK_FLASH_MODEL`, or `DEEPSEEK_THINKING`.
