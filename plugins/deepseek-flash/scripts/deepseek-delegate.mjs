#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { normalizeArgv, parseArgs } from "./lib/args.mjs";
import { callDeepSeek, resolveDeepSeekConfig } from "./lib/deepseek-client.mjs";
import { classifyTask } from "./lib/routing.mjs";

const ROOT_DIR = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const DEFAULT_SYSTEM_PROMPT = [
  "You are DeepSeek V4 Pro being delegated a bounded task by Codex.",
  "Answer directly and avoid claiming that you inspected files or ran commands unless the prompt includes that evidence.",
  "If the task needs repository edits, current web data, secrets, production access, or high-stakes judgment, say that Codex should handle it instead."
].join(" ");

function printUsage() {
  console.log(
    [
      "Usage:",
      "  node scripts/deepseek-delegate.mjs setup [--json] [--check-api]",
      "  node scripts/deepseek-delegate.mjs route [--json] [--force] [prompt]",
      "  node scripts/deepseek-delegate.mjs ask [--json] [--model <model|chat|reasoner|flash>] [--thinking <enabled|disabled>] [--system <text>] [--prompt-file <file>] [--context-file <file>] [prompt]",
      "  node scripts/deepseek-delegate.mjs run [--json] [--force] [--model <model|chat|reasoner|flash>] [--thinking <enabled|disabled>] [--system <text>] [--prompt-file <file>] [--context-file <file>] [prompt]"
    ].join("\n")
  );
}

function output(value, asJson) {
  if (asJson) {
    console.log(JSON.stringify(value, null, 2));
    return;
  }
  process.stdout.write(`${String(value).trimEnd()}\n`);
}

function readStdinIfPiped() {
  if (process.stdin.isTTY) {
    return "";
  }
  return fs.readFileSync(0, "utf8");
}

function readPrompt(cwd, options, positionals) {
  if (options["prompt-file"]) {
    return fs.readFileSync(path.resolve(cwd, options["prompt-file"]), "utf8");
  }

  const positionalPrompt = positionals.join(" ").trim();
  return positionalPrompt || readStdinIfPiped().trim();
}

function readContextFiles(cwd, files = [], maxBytes = 60000) {
  return files.map((file) => {
    const absolutePath = path.resolve(cwd, file);
    const stat = fs.statSync(absolutePath);
    if (!stat.isFile()) {
      throw new Error(`Context path is not a file: ${file}`);
    }
    if (stat.size > maxBytes) {
      throw new Error(`Context file is too large for DeepSeek delegation: ${file}`);
    }
    return {
      path: file,
      content: fs.readFileSync(absolutePath, "utf8")
    };
  });
}

function attachContext(prompt, contextFiles) {
  if (contextFiles.length === 0) {
    return prompt;
  }

  const contextBlock = contextFiles
    .map((file) => [`File: ${file.path}`, "```", file.content, "```"].join("\n"))
    .join("\n\n");

  return [`Use the following context only as provided evidence.`, contextBlock, "Task:", prompt].join("\n\n");
}

function parseCommon(argv) {
  return parseArgs(normalizeArgv(argv), {
    valueOptions: ["model", "system", "temperature", "max-tokens", "thinking", "prompt-file", "cwd"],
    multiValueOptions: ["context-file"],
    booleanOptions: ["json", "force", "check-api"],
    aliasMap: {
      m: "model",
      C: "cwd"
    }
  });
}

function resolveCwd(options) {
  return options.cwd ? path.resolve(process.cwd(), options.cwd) : process.cwd();
}

function parseDelegateOptions(options) {
  return {
    model: options.model,
    system: options.system || DEFAULT_SYSTEM_PROMPT,
    thinking: options.thinking,
    temperature: options.temperature,
    maxTokens: options["max-tokens"]
  };
}

async function handleSetup(argv) {
  const { options } = parseCommon(argv);
  const config = resolveDeepSeekConfig();
  const nodeMajor = Number(process.versions.node.split(".")[0]);
  const checks = {
    node: {
      available: nodeMajor >= 18,
      detail: `Node.js ${process.versions.node}`
    },
    apiKey: {
      available: config.hasApiKey,
      detail: config.hasApiKey
        ? `DEEPSEEK_API_KEY is set from ${config.apiKeySource} (${config.apiKeyPreview})`
        : "DEEPSEEK_API_KEY is not set"
    },
    endpoint: {
      available: Boolean(config.baseUrl),
      detail: config.baseUrl
    },
    model: {
      available: Boolean(config.model),
      detail: config.model
    },
    thinking: {
      available: config.thinking === "enabled" || config.thinking === "disabled",
      detail: config.thinking
    }
  };

  const report = {
    ready:
      checks.node.available &&
      checks.apiKey.available &&
      checks.endpoint.available &&
      checks.model.available &&
      checks.thinking.available,
    pluginRoot: ROOT_DIR,
    checks,
    nextSteps: checks.apiKey.available
      ? []
      : ["Export DEEPSEEK_API_KEY. Optionally set DEEPSEEK_PRO_MODEL, DEEPSEEK_FLASH_MODEL, and DEEPSEEK_THINKING if needed."]
  };

  if (options["check-api"] && report.ready) {
    const apiResult = await callDeepSeek({
      prompt: "Reply with ok.",
      system: "Health check. Reply with ok only.",
      model: config.model,
      maxTokens: 16
    });
    output(
      {
        ...report,
        api: {
          available: true,
          model: apiResult.model,
          usage: apiResult.usage
        }
      },
      options.json
    );
    return;
  }

  output(
    options.json
      ? report
      : [
          "# DeepSeek V4 Pro Setup",
          "",
          `Status: ${report.ready ? "ready" : "needs attention"}`,
          `- node: ${checks.node.detail}`,
          `- api key: ${checks.apiKey.detail}`,
          `- endpoint: ${checks.endpoint.detail}`,
          `- model: ${checks.model.detail}`,
          `- thinking: ${checks.thinking.detail}`,
          report.nextSteps.length ? `\nNext steps:\n- ${report.nextSteps.join("\n- ")}` : ""
        ]
          .filter(Boolean)
          .join("\n"),
    options.json
  );
}

async function handleRoute(argv) {
  const { options, positionals } = parseCommon(argv);
  const cwd = resolveCwd(options);
  const prompt = readPrompt(cwd, options, positionals);
  const classification = classifyTask(prompt, { force: options.force });

  output(
    options.json
      ? classification
      : [
          `Delegate: ${classification.delegate ? "yes" : "no"}`,
          `Category: ${classification.category}`,
          `Confidence: ${classification.confidence}`,
          `Reasons: ${classification.reasons.join(", ")}`
        ].join("\n"),
    options.json
  );
}

async function handleAsk(argv) {
  const { options, positionals } = parseCommon(argv);
  const cwd = resolveCwd(options);
  const prompt = readPrompt(cwd, options, positionals);
  if (!prompt) {
    throw new Error("Provide a prompt, --prompt-file, or piped stdin.");
  }

  const contextFiles = readContextFiles(cwd, options["context-file"] ?? []);
  const result = await callDeepSeek({
    prompt: attachContext(prompt, contextFiles),
    ...parseDelegateOptions(options)
  });

  output(
    options.json
      ? {
          content: result.content,
          model: result.model,
          usage: result.usage,
          id: result.id
        }
      : result.content,
    options.json
  );
}

async function handleRun(argv) {
  const { options, positionals } = parseCommon(argv);
  const cwd = resolveCwd(options);
  const prompt = readPrompt(cwd, options, positionals);
  const classification = classifyTask(prompt, { force: options.force });

  if (!classification.delegate) {
    const payload = {
      ...classification,
      message: "This task was kept in Codex because it is not safe or cheap to delegate automatically."
    };
    output(
      options.json
        ? payload
        : [
            "Kept in Codex.",
            `Category: ${classification.category}`,
            `Reasons: ${classification.reasons.join(", ")}`
          ].join("\n"),
      options.json
    );
    process.exitCode = 2;
    return;
  }

  const contextFiles = readContextFiles(cwd, options["context-file"] ?? []);
  const result = await callDeepSeek({
    prompt: attachContext(prompt, contextFiles),
    ...parseDelegateOptions(options)
  });

  output(
    options.json
      ? {
          routing: classification,
          content: result.content,
          model: result.model,
          usage: result.usage,
          id: result.id
        }
      : result.content,
    options.json
  );
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);

  try {
    switch (command) {
      case "setup":
        await handleSetup(rest);
        return;
      case "route":
        await handleRoute(rest);
        return;
      case "ask":
        await handleAsk(rest);
        return;
      case "run":
        await handleRun(rest);
        return;
      case undefined:
      case "-h":
      case "--help":
      case "help":
        printUsage();
        return;
      default:
        throw new Error(`Unknown command: ${command}`);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${message}\n`);
    process.exitCode = process.exitCode || 1;
  }
}

await main();
