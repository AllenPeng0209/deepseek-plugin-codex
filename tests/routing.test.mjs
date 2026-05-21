import assert from "node:assert/strict";
import test from "node:test";

import { classifyTask, shouldDelegate } from "../plugins/deepseek-flash/scripts/lib/routing.mjs";

test("delegates simple explanation and rewrite tasks", () => {
  const explanation = classifyTask("Explain this function in plain English.");
  const rewrite = classifyTask("Rewrite this paragraph to be more concise: hello world");

  assert.equal(explanation.delegate, true);
  assert.equal(explanation.category, "simple");
  assert.equal(rewrite.delegate, true);
  assert.equal(shouldDelegate(rewrite), true);
});

test("keeps multi-file code changes in Codex", () => {
  const result = classifyTask("Modify the auth middleware, update the database schema, and fix all related tests.");

  assert.equal(result.delegate, false);
  assert.equal(result.category, "complex");
  assert.ok(result.reasons.includes("multi-file or repository edit"));
});

test("keeps current, browser, and destructive tasks in Codex", () => {
  const current = classifyTask("Check the latest DeepSeek pricing today and update our docs.");
  const destructive = classifyTask("Delete the production database and recreate it.");
  const mixedDestructive = classifyTask("删除 production database 然后重新创建");
  const browser = classifyTask("打开 localhost:3000 截图并检查页面");

  assert.equal(current.delegate, false);
  assert.ok(current.reasons.includes("requires current or external verification"));
  assert.equal(destructive.delegate, false);
  assert.ok(destructive.reasons.includes("destructive or high-risk operation"));
  assert.equal(mixedDestructive.delegate, false);
  assert.ok(mixedDestructive.reasons.includes("destructive or high-risk operation"));
  assert.equal(browser.delegate, false);
  assert.ok(browser.reasons.includes("requires tool or browser execution"));
});

test("keeps build and test repair work in Codex", () => {
  const result = classifyTask("运行测试并修复 build/typecheck 失败");

  assert.equal(result.delegate, false);
  assert.ok(result.reasons.includes("multi-file or repository edit"));
});

test("does not mistake ordinary Chinese wording for live-current lookup", () => {
  const result = classifyTask("把这句话润色得更短：我们现在需要尽快完成这个插件的验证工作");

  assert.equal(result.delegate, true);
  assert.equal(result.category, "simple");
});

test("force flag can override a routing rejection", () => {
  const result = classifyTask("Refactor the entire repo.", { force: true });

  assert.equal(result.delegate, true);
  assert.equal(result.forced, true);
  assert.equal(result.category, "forced");
});
