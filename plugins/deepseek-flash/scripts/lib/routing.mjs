const CURRENT_INFO_PATTERNS = [
  /\b(latest|today|current|recent|now|pricing|price|news|browse|web|internet|search)\b/i,
  /最新|今天|当前|价格|新闻|联网|搜索|浏览/i
];

const DESTRUCTIVE_PATTERNS = [
  /\b(delete|drop|destroy|wipe|reset|purge|rotate|revoke)\b.*\b(prod|production|database|db|secret|key|token)\b/i,
  /\brm\s+-rf\b/i,
  /(删除|清空|重置).*(prod|production|database|db|生产|数据库|密钥|token)/i
];

const COMPLEX_REPO_PATTERNS = [
  /\b(refactor|rewrite|migrate|redesign|modify|implement|fix|update)\b.*\b(entire|whole|all|repo|repository|codebase|every|schema|middleware|auth|database)\b/i,
  /\b(multi[- ]file|across files|all related tests|every test|end-to-end|e2e|integration)\b/i,
  /\b(run|fix|repair|debug|investigate)\b.*\b(test|tests|build|typecheck|type-check|lint|pytest|ci)\b/i,
  /\b(test|tests|build|typecheck|type-check|lint|pytest|ci)\b.*\b(fail|failure|failing|error|broken)\b/i,
  /(运行|修复|排查|调试).*(测试|build|构建|typecheck|类型检查|lint|CI|失败)/i,
  /整个仓库|全仓|多文件|所有测试|数据库 schema|鉴权|权限|端到端|集成测试/i
];

const TOOL_EXECUTION_PATTERNS = [
  /\b(open|click|screenshot|browser|playwright|localhost|127\.0\.0\.1|run command|execute|shell|terminal)\b/i,
  /打开|点击|截图|浏览器|运行命令|执行命令|终端|本地页面/i
];

const HIGH_STAKES_PATTERNS = [
  /\b(security|vulnerability|auth|payment|billing|medical|legal|financial|trading|production incident)\b/i,
  /安全|漏洞|鉴权|支付|账单|医疗|法律|金融|交易|线上事故/i
];

const SIMPLE_TASK_PATTERNS = [
  /\b(explain|summarize|rewrite|translate|format|draft|name|brainstorm|compare|regex|one[- ]liner)\b/i,
  /\b(simple|small|quick|concise|plain english)\b/i,
  /解释|总结|润色|翻译|格式化|起名|头脑风暴|对比|正则|一句话|简单|快速/i
];

function matchesAny(patterns, text) {
  return patterns.some((pattern) => pattern.test(text));
}

function preview(prompt) {
  const normalized = String(prompt ?? "").trim().replace(/\s+/g, " ");
  return normalized.length <= 120 ? normalized : `${normalized.slice(0, 117)}...`;
}

export function classifyTask(prompt, options = {}) {
  const text = String(prompt ?? "").trim();
  const force = Boolean(options.force);

  if (force) {
    return {
      delegate: true,
      forced: true,
      category: "forced",
      confidence: "low",
      reasons: ["forced by caller"],
      promptPreview: preview(text)
    };
  }

  if (!text) {
    return {
      delegate: false,
      forced: false,
      category: "empty",
      confidence: "high",
      reasons: ["missing task prompt"],
      promptPreview: ""
    };
  }

  const riskReasons = [
    matchesAny(CURRENT_INFO_PATTERNS, text) ? "requires current or external verification" : null,
    matchesAny(DESTRUCTIVE_PATTERNS, text) ? "destructive or high-risk operation" : null,
    matchesAny(COMPLEX_REPO_PATTERNS, text) ? "multi-file or repository edit" : null,
    matchesAny(TOOL_EXECUTION_PATTERNS, text) ? "requires tool or browser execution" : null,
    matchesAny(HIGH_STAKES_PATTERNS, text) ? "high-stakes domain or sensitive system" : null
  ].filter(Boolean);

  if (riskReasons.length > 0) {
    return {
      delegate: false,
      forced: false,
      category: "complex",
      confidence: "high",
      reasons: riskReasons,
      promptPreview: preview(text)
    };
  }

  const looksSimple = matchesAny(SIMPLE_TASK_PATTERNS, text) || text.length < 600;

  return {
    delegate: looksSimple,
    forced: false,
    category: looksSimple ? "simple" : "needs-codex-judgment",
    confidence: looksSimple ? "medium" : "low",
    reasons: looksSimple ? ["low-risk bounded task"] : ["task is too broad for automatic delegation"],
    promptPreview: preview(text)
  };
}

export function shouldDelegate(classification) {
  return Boolean(classification?.delegate);
}
