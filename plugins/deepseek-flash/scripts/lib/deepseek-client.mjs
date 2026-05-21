import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const DEFAULT_BASE_URL = "https://api.deepseek.com";
export const DEFAULT_MODEL = "deepseek-v4-pro";
export const DEFAULT_THINKING = "disabled";
export const DEFAULT_ENV_FILE = path.join(os.homedir(), ".codex", "deepseek-plugin.env");

function stripTrailingSlash(value) {
  return String(value ?? "").replace(/\/+$/, "");
}

function parseNumber(value, fallback) {
  if (value == null || value === "") {
    return fallback;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function maskKey(value) {
  const key = String(value ?? "");
  if (!key) {
    return null;
  }
  if (key.length <= 8) {
    return "****";
  }
  return `${key.slice(0, 4)}...${key.slice(-4)}`;
}

function parseEnvFile(content) {
  const values = {};
  for (const rawLine of String(content ?? "").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }

    const separator = line.indexOf("=");
    if (separator <= 0) {
      continue;
    }

    const key = line.slice(0, separator).trim();
    const rawValue = line.slice(separator + 1).trim();
    const value =
      (rawValue.startsWith("\"") && rawValue.endsWith("\"")) ||
      (rawValue.startsWith("'") && rawValue.endsWith("'"))
        ? rawValue.slice(1, -1)
        : rawValue;
    values[key] = value;
  }
  return values;
}

function readEnvFile(filePath) {
  if (!filePath || !fs.existsSync(filePath)) {
    return {};
  }
  return parseEnvFile(fs.readFileSync(filePath, "utf8"));
}

export function resolveModelAlias(model, env = process.env) {
  const requested = String(model ?? env.DEEPSEEK_MODEL ?? DEFAULT_MODEL).trim();
  const normalized = requested.toLowerCase();

  if (normalized === "chat") {
    return env.DEEPSEEK_CHAT_MODEL || DEFAULT_MODEL;
  }
  if (normalized === "reasoner") {
    return env.DEEPSEEK_REASONER_MODEL || DEFAULT_MODEL;
  }
  if (normalized === "pro" || normalized === "v4-pro") {
    return env.DEEPSEEK_PRO_MODEL || DEFAULT_MODEL;
  }
  if (normalized === "flash" || normalized === "v4-flash") {
    return env.DEEPSEEK_FLASH_MODEL || "deepseek-v4-flash";
  }

  return requested || DEFAULT_MODEL;
}

export function resolveDeepSeekConfig(options = {}) {
  const env = options.env ?? process.env;
  const envFilePath = options.envFile ?? env.DEEPSEEK_ENV_FILE ?? DEFAULT_ENV_FILE;
  const fileEnv = options.fileEnv ?? readEnvFile(envFilePath);
  const mergedEnv = { ...fileEnv, ...env };
  const apiKey = options.apiKey ?? mergedEnv.DEEPSEEK_API_KEY ?? "";
  const baseUrl = stripTrailingSlash(options.baseUrl ?? mergedEnv.DEEPSEEK_BASE_URL ?? DEFAULT_BASE_URL);
  const model = resolveModelAlias(options.model, mergedEnv);
  const thinking = String(options.thinking ?? mergedEnv.DEEPSEEK_THINKING ?? DEFAULT_THINKING).trim().toLowerCase();

  return {
    apiKey,
    hasApiKey: Boolean(apiKey),
    apiKeyPreview: maskKey(apiKey),
    baseUrl,
    model,
    thinking,
    envFile: envFilePath,
    apiKeySource: apiKey ? (options.apiKey || env.DEEPSEEK_API_KEY ? "environment" : "env-file") : null
  };
}

export function buildChatPayload(options = {}) {
  const messages = [
    options.system ? { role: "system", content: String(options.system) } : null,
    { role: "user", content: String(options.prompt ?? "") }
  ].filter(Boolean);

  const thinking = String(options.thinking ?? DEFAULT_THINKING).trim().toLowerCase();
  const normalizedThinking = thinking === "enabled" || thinking === "disabled" ? thinking : DEFAULT_THINKING;

  return {
    model: options.model ?? DEFAULT_MODEL,
    messages,
    thinking: { type: normalizedThinking },
    temperature: parseNumber(options.temperature, 0.2),
    max_tokens: parseNumber(options.maxTokens, 2048),
    stream: false
  };
}

export async function callDeepSeek(options = {}) {
  const env = options.env ?? process.env;
  const config = resolveDeepSeekConfig({ ...options, env });

  if (!config.hasApiKey) {
    throw new Error("DEEPSEEK_API_KEY is required. Export it before calling DeepSeek.");
  }

  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  if (typeof fetchImpl !== "function") {
    throw new Error("A fetch implementation is required. Use Node.js 18.18 or later.");
  }

  const payload = buildChatPayload({
    prompt: options.prompt,
    system: options.system,
    model: config.model,
    thinking: config.thinking,
    temperature: options.temperature,
    maxTokens: options.maxTokens
  });

  const response = await fetchImpl(`${config.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data?.error?.message || data?.message || response.statusText || "DeepSeek request failed";
    throw new Error(`DeepSeek API error ${response.status}: ${message}`);
  }

  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string") {
    throw new Error("DeepSeek response did not include choices[0].message.content.");
  }

  return {
    content,
    model: data.model ?? config.model,
    id: data.id ?? null,
    usage: data.usage ?? null,
    raw: data
  };
}
