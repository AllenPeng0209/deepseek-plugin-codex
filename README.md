# DeepSeek V4 Pro Plugin for Codex

This repository is a Codex plugin package that lets Codex delegate simple, low-risk work to DeepSeek V4 Pro through a conservative local router.

The design follows the shape of `openai/codex-plugin-cc`: a marketplace manifest, one plugin under `plugins/`, markdown commands/skills, and a Node.js companion script. The important boundary is that this plugin does not transparently replace Codex's own model for every turn. It gives Codex a safe delegation path for bounded tasks so expensive `xhigh` Codex sessions can keep complex repository work while cheaper DeepSeek handles simple prompts.

## What It Does

- Routes simple explanation, rewrite, summarization, translation, regex, and small snippet tasks to DeepSeek V4 Pro by default.
- Keeps multi-file edits, repo-wide refactors, destructive operations, high-stakes domains, and current-web questions in Codex.
- Uses `DEEPSEEK_API_KEY` from the environment only.
- Supports `DEEPSEEK_MODEL`, `DEEPSEEK_PRO_MODEL`, and `DEEPSEEK_FLASH_MODEL` so Pro and Flash model names can be changed without code edits.
- Ships tests that mock API calls and do not require a real DeepSeek key.

## Install

### Install From A Published GitHub Repo

After publishing this repository, install it with:

```bash
codex plugin marketplace add AllenPeng0209/deepseek-plugin-codex
```

### Install From A Local Checkout

From this repository root, run:

```bash
codex plugin marketplace add "$(pwd)"
```

Then enable the plugin in Codex if the app prompts you to do so. For local CLI usage, no install step is required.

## Configure

### Shell Environment

```bash
export DEEPSEEK_API_KEY="..."
export DEEPSEEK_BASE_URL="https://api.deepseek.com"
export DEEPSEEK_MODEL="deepseek-v4-pro"
export DEEPSEEK_PRO_MODEL="deepseek-v4-pro"
export DEEPSEEK_FLASH_MODEL="deepseek-v4-flash"
export DEEPSEEK_THINKING="disabled"
```

The plugin treats `--model pro` and `--model v4-pro` as aliases for `DEEPSEEK_PRO_MODEL`; `--model flash` and `--model v4-flash` remain aliases for `DEEPSEEK_FLASH_MODEL`. For simple cost-saving tasks it sends `thinking: {"type": "disabled"}` by default. Override with:

```bash
export DEEPSEEK_THINKING="enabled"
```

### Codex Desktop Env File

For Codex Desktop, the wrapper also auto-loads `~/.codex/deepseek-plugin.env` when `DEEPSEEK_API_KEY` is not already in the process environment.

```bash
mkdir -p ~/.codex
cat > ~/.codex/deepseek-plugin.env <<'EOF'
DEEPSEEK_API_KEY=...
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-v4-pro
DEEPSEEK_PRO_MODEL=deepseek-v4-pro
DEEPSEEK_FLASH_MODEL=deepseek-v4-flash
DEEPSEEK_THINKING=disabled
EOF
chmod 600 ~/.codex/deepseek-plugin.env
```

Do not commit this file.

## Use

Check setup without making a network call:

```bash
npm run deepseek -- setup
```

Classify a task:

```bash
npm run deepseek -- route "Explain this stack trace"
```

Run a safe delegated task:

```bash
npm run deepseek -- run "Rewrite this paragraph to be shorter"
```

Ask directly, bypassing the router:

```bash
npm run deepseek -- ask --model pro "Give me a zod schema for this JSON"
```

Pass a small file as evidence:

```bash
npm run deepseek -- run --context-file src/example.ts "Explain what this file does"
```

## Global Auto Mode

To make the delegate usable from any project, create a global wrapper:

```bash
mkdir -p ~/.codex/bin
cat > ~/.codex/bin/deepseek-codex <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
exec node "/absolute/path/to/deepseek-plugin-codex/plugins/deepseek-flash/scripts/deepseek-delegate.mjs" "$@"
EOF
chmod +x ~/.codex/bin/deepseek-codex
```

Then add a global Codex instruction in `~/.codex/config.toml`:

```toml
persistent_instructions = "For simple low-risk explanation, rewrite, translation, summarization, regex, short draft, and small standalone snippet tasks, first route through DeepSeek by running `~/.codex/bin/deepseek-codex run --json \"<task>\"`. If delegate=false, handle it in Codex."
```

This still is not a transparent model proxy. It makes new Codex sessions much more likely to route simple tasks through DeepSeek, while complex work stays in Codex.

## Codex Routing Rule

Use DeepSeek only when the task is bounded and low risk. Keep the task in Codex when it needs:

- repository inspection beyond explicitly provided context files
- file edits across multiple files
- tests, builds, browser checks, or shell execution
- current information, web browsing, prices, policies, schedules, or docs
- auth, payments, secrets, security, production data, legal, financial, or medical judgment

## Test

```bash
npm test
```

The tests cover local routing, payload construction, missing-key behavior, and CLI setup/route behavior.

## Open-Source Release Checklist

- Do not commit `.env`, `.env.*`, or `~/.codex/deepseek-plugin.env`.
- Rotate any API key that was pasted into chat, terminal logs, or issue trackers.
- Run `npm test`.
- Run `git diff --check`.
- Verify local marketplace install with `codex plugin marketplace add "$(pwd)"`.
- Replace `AllenPeng0209/deepseek-plugin-codex` in docs if the published repository has a different name.
