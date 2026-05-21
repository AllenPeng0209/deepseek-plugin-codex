import assert from "node:assert/strict";
import test from "node:test";

import {
  buildChatPayload,
  callDeepSeek,
  resolveDeepSeekConfig,
  resolveModelAlias
} from "../plugins/deepseek-flash/scripts/lib/deepseek-client.mjs";

test("resolves model aliases without hardcoding a secret", () => {
  assert.equal(resolveModelAlias("chat"), "deepseek-v4-pro");
  assert.equal(resolveModelAlias("reasoner"), "deepseek-v4-pro");
  assert.equal(resolveModelAlias("pro"), "deepseek-v4-pro");
  assert.equal(resolveModelAlias("flash", { DEEPSEEK_FLASH_MODEL: "deepseek-v4-flash" }), "deepseek-v4-flash");
  assert.equal(resolveModelAlias("deepseek-v4-pro"), "deepseek-v4-pro");
});

test("builds an OpenAI-compatible chat completions payload", () => {
  const payload = buildChatPayload({
    prompt: "Summarize this.",
    system: "Be concise.",
    model: "deepseek-v4-pro",
    temperature: 0.2,
    maxTokens: 512
  });

  assert.deepEqual(payload.messages, [
    { role: "system", content: "Be concise." },
    { role: "user", content: "Summarize this." }
  ]);
  assert.equal(payload.model, "deepseek-v4-pro");
  assert.deepEqual(payload.thinking, { type: "disabled" });
  assert.equal(payload.temperature, 0.2);
  assert.equal(payload.max_tokens, 512);
});

test("requires DEEPSEEK_API_KEY for API calls", async () => {
  await assert.rejects(
    () =>
      callDeepSeek({
        prompt: "hello",
        env: {},
        fileEnv: {},
        fetchImpl: async () => {
          throw new Error("fetch should not be called");
        }
      }),
    /DEEPSEEK_API_KEY/
  );
});

test("calls DeepSeek chat completions endpoint with bearer auth", async () => {
  const calls = [];
  const response = await callDeepSeek({
    prompt: "hello",
    system: "Answer directly.",
    env: {
      DEEPSEEK_API_KEY: "test-key",
      DEEPSEEK_BASE_URL: "https://example.test/",
      DEEPSEEK_MODEL: "deepseek-v4-pro"
    },
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      return {
        ok: true,
        status: 200,
        statusText: "OK",
        async json() {
          return {
            id: "cmpl-test",
            model: "deepseek-v4-pro",
            choices: [{ message: { content: "hi" } }],
            usage: { prompt_tokens: 3, completion_tokens: 1, total_tokens: 4 }
          };
        }
      };
    }
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://example.test/chat/completions");
  assert.equal(calls[0].init.headers.Authorization, "Bearer test-key");
  assert.equal(response.content, "hi");
  assert.equal(response.usage.total_tokens, 4);
});

test("setup config reports missing key without leaking values", () => {
  const config = resolveDeepSeekConfig({
    env: {
      DEEPSEEK_BASE_URL: "https://example.test/v1",
      DEEPSEEK_MODEL: "deepseek-v4-pro"
    },
    fileEnv: {}
  });

  assert.equal(config.hasApiKey, false);
  assert.equal(config.apiKeyPreview, null);
  assert.equal(config.baseUrl, "https://example.test/v1");
});

test("setup config can read a private env file fallback", () => {
  const config = resolveDeepSeekConfig({
    env: {},
    fileEnv: {
      DEEPSEEK_API_KEY: "test-secret-key",
      DEEPSEEK_MODEL: "deepseek-v4-pro"
    }
  });

  assert.equal(config.hasApiKey, true);
  assert.equal(config.apiKeySource, "env-file");
  assert.equal(config.apiKeyPreview, "test...-key");
  assert.equal(config.model, "deepseek-v4-pro");
});
