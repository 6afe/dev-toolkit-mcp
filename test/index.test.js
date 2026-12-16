import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  handleMessage, handleLine, listTools, callTool,
  normalizeArabic, slugifyArabic, numberToArabicWords, hijriConvert,
  explainCron, nextCronRuns, rollDice, simulateLoot,
  validateSaudiIban, zatcaQrPayload, scanEnvSecrets,
} from "../src/index.js";

const BIN = fileURLToPath(new URL("../bin/dev-toolkit-mcp.js", import.meta.url));

function rpcSession(lines) {
  return new Promise((resolve, reject) => {
    const proc = spawn("node", [BIN], { stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    let err = "";
    proc.stdout.on("data", (d) => (out += d));
    proc.stderr.on("data", (d) => (err += d));
    proc.on("error", reject);
    proc.on("close", () => resolve({ messages: out.trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)), err }));
    for (const line of lines) proc.stdin.write(`${typeof line === "string" ? line : JSON.stringify(line)}\n`);
    proc.stdin.end();
  });
}

/* ---------- protocol (unit) ---------- */

test("initialize echoes client protocol version", () => {
  const res = handleMessage({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } });
  assert.equal(res.result.protocolVersion, "2025-03-26");
  assert.deepEqual(res.result.capabilities, { tools: {} });
  assert.equal(res.result.serverInfo.name, "dev-toolkit-mcp");
  assert.equal(res.result.serverInfo.version, "1.0.0");
});

test("initialize defaults protocol version", () => {
  const res = handleMessage({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
  assert.equal(res.result.protocolVersion, "2024-11-05");
});

test("notifications/initialized gets no response", () => {
  assert.equal(handleMessage({ jsonrpc: "2.0", method: "notifications/initialized" }), null);
});

test("ping returns empty result", () => {
  assert.deepEqual(handleMessage({ jsonrpc: "2.0", id: 9, method: "ping" }).result, {});
});

test("unknown method returns -32601", () => {
  const res = handleMessage({ jsonrpc: "2.0", id: 2, method: "resources/list" });
  assert.equal(res.error.code, -32601);
});

test("unknown notification is ignored", () => {
  assert.equal(handleMessage({ jsonrpc: "2.0", method: "notifications/whatever" }), null);
});

test("tools/list exposes 10 tools with schemas", () => {
  const res = handleMessage({ jsonrpc: "2.0", id: 3, method: "tools/list" });
  assert.equal(res.result.tools.length, 10);
  for (const tool of res.result.tools) {
    assert.equal(typeof tool.name, "string");
    assert.equal(typeof tool.description, "string");
    assert.equal(tool.inputSchema.type, "object");
  }
});

test("tools/call without name returns -32602", () => {
  const res = handleMessage({ jsonrpc: "2.0", id: 4, method: "tools/call", params: {} });
  assert.equal(res.error.code, -32602);
});

test("malformed JSON line returns parse error, not a crash", () => {
  const res = JSON.parse(handleLine("this is not json"));
  assert.equal(res.error.code, -32700);
  assert.equal(res.id, null);
});

test("blank line is ignored", () => {
  assert.equal(handleLine("   "), null);
});

test("unknown tool returns isError content", () => {
  const res = callTool("nope", {});
  assert.equal(res.isError, true);
  assert.match(res.content[0].text, /Unknown tool/);
});

test("tool argument errors return isError, not a crash", () => {
  const res = callTool("tafqeet", { amount: 1.5 });
  assert.equal(res.isError, true);
});

/* ---------- protocol (spawned server) ---------- */

test("spawned server handles a full session", async () => {
  const { messages } = await rpcSession([
    { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "test", version: "0" } } },
    { jsonrpc: "2.0", method: "notifications/initialized" },
    { jsonrpc: "2.0", id: 2, method: "tools/list" },
    { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "normalize_arabic", arguments: { text: "الإدارة" } } },
    { jsonrpc: "2.0", id: 4, method: "ping" },
  ]);
  assert.equal(messages.length, 4);
  assert.equal(messages[0].result.serverInfo.name, "dev-toolkit-mcp");
  assert.equal(messages[1].result.tools.length, 10);
  assert.equal(messages[2].result.content[0].text, "الاداره");
  assert.deepEqual(messages[3].result, {});
});

test("spawned server survives malformed lines and keeps answering", async () => {
  const { messages } = await rpcSession([
    "garbage{{{",
    { jsonrpc: "2.0", id: 1, method: "ping" },
    { jsonrpc: "2.0", id: 2, method: "unknown/method" },
    { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "slugify_arabic", arguments: { text: "مرحبا بالعالم" } } },
  ]);
  assert.equal(messages.length, 4);
  assert.equal(messages[0].error.code, -32700);
  assert.deepEqual(messages[1].result, {});
  assert.equal(messages[2].error.code, -32601);
  assert.equal(messages[3].result.content[0].text, "mrhba-balaalm");
});

test("spawned server writes nothing but protocol to stdout", async () => {
  const { messages, err } = await rpcSession([
    { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "roll_dice", arguments: { notation: "2d6+3", seed: "boss-7" } } },
  ]);
  assert.equal(messages.length, 1);
  assert.equal(err, "");
});

/* ---------- tools ---------- */

test("normalize_arabic unifies variants and digits", () => {
  assert.equal(normalizeArabic("الإدارة ٢٠٢٦"), "الاداره 2026");
  assert.equal(normalizeArabic("مُحَمَّد"), "محمد");
  assert.equal(normalizeArabic("کتاب"), "كتاب");
});

test("slugify_arabic builds latin slugs", () => {
  assert.equal(slugifyArabic("مرحبا بالعالم ٢٠٢٦"), "mrhba-balaalm-2026");
});

test("tafqeet converts amounts to Arabic words", () => {
  assert.equal(numberToArabicWords(1250), "ألف ومئتان وخمسون");
  assert.equal(numberToArabicWords(0), "صفر");
  assert.equal(numberToArabicWords(3_000_000), "ثلاثة ملايين");
  assert.equal(callTool("tafqeet", { amount: 100 }).content[0].text, "مئة ريالًا");
  assert.equal(callTool("tafqeet", { amount: 100, currency: "دولارًا" }).content[0].text, "مئة دولارًا");
});

test("hijri_convert converts known dates", () => {
  const result = hijriConvert("2026-12-16");
  assert.deepEqual([result.year, result.month, result.day], [1448, 7, 6]);
  assert.equal(result.monthNameAr, "رجب");
  const ramadan = hijriConvert("2026-02-18");
  assert.equal(ramadan.month, 9);
});

test("hijri_convert rejects invalid dates", () => {
  assert.equal(callTool("hijri_convert", { date: "2026-02-30" }).isError, true);
  assert.equal(callTool("hijri_convert", { date: "16/12/2026" }).isError, true);
});

test("explain_cron explains weekday schedules", () => {
  assert.equal(explainCron("0 9 * * 1-5"), "At 09:00, Monday through Friday");
  assert.equal(explainCron("*/15 * * * *"), "Every 15 minutes");
  assert.equal(explainCron("@daily"), "At 00:00");
  assert.equal(explainCron("30 8 1 * *"), "At 08:30, on day 1 of the month");
});

test("explain_cron surfaces DOM/DOW OR rule", () => {
  assert.match(explainCron("0 0 1 * 1"), /or Monday/);
});

test("nextCronRuns skips weekends", () => {
  const runs = nextCronRuns("0 9 * * 1-5", { from: new Date(2026, 11, 18, 10, 0), count: 3 });
  assert.deepEqual(runs.map((d) => d.getDay()), [1, 2, 3]);
  assert.ok(runs.every((d) => d.getHours() === 9 && d.getMinutes() === 0));
});

test("explain_cron tool returns explanation and next runs", () => {
  const res = callTool("explain_cron", { expression: "0 9 * * 1-5" });
  assert.match(res.content[0].text, /Monday through Friday/);
  assert.equal(res.structuredContent.nextRuns.length, 3);
});

test("invalid cron returns isError", () => {
  assert.equal(callTool("explain_cron", { expression: "99 * * * *" }).isError, true);
  assert.equal(callTool("explain_cron", { expression: "* * *" }).isError, true);
});

test("roll_dice is deterministic with a seed", () => {
  const a = rollDice("2d6+3", "boss-7");
  const b = rollDice("2d6+3", "boss-7");
  assert.deepEqual(a, b);
  assert.equal(a.total, a.rolls[0] + a.rolls[1] + 3);
});

test("roll_dice advantage keeps the higher die", () => {
  const result = rollDice("2d20kh1", "adv");
  assert.equal(result.kept.length, 1);
  assert.equal(result.kept[0], Math.max(...result.rolls));
  const dis = rollDice("2d20kl1", "adv");
  assert.equal(dis.kept[0], Math.min(...dis.rolls));
});

test("roll_dice rejects bad notation", () => {
  assert.equal(callTool("roll_dice", { notation: "banana" }).isError, true);
});

test("simulate_loot reports expected and simulated percentages", () => {
  const result = simulateLoot(
    [{ item: "gold", weight: 75 }, { item: "gem", weight: 25 }],
    10000, "loot-seed",
  );
  assert.equal(result.results[0].expectedPercent, 75);
  assert.ok(Math.abs(result.results[0].simulatedPercent - 75) < 3);
  assert.equal(result.results.reduce((sum, r) => sum + r.count, 0), 10000);
});

test("simulate_loot is deterministic and zero-weight never drops", () => {
  const entries = [{ item: "a", weight: 1 }, { item: "never", weight: 0 }];
  const a = simulateLoot(entries, 500, "s");
  assert.deepEqual(a, simulateLoot(entries, 500, "s"));
  assert.equal(a.results[1].count, 0);
});

test("validate_saudi_iban accepts a valid IBAN and extracts bank code", () => {
  const result = validateSaudiIban("SA03 8000 0000 6080 1016 7519");
  assert.equal(result.valid, true);
  assert.equal(result.bankCode, "80");
});

test("validate_saudi_iban rejects checksum and format failures", () => {
  assert.equal(validateSaudiIban("SA0380000000608010167518").valid, false);
  assert.equal(validateSaudiIban("SA123").valid, false);
  assert.equal(validateSaudiIban("DE89370400440532013000").valid, false);
});

test("zatca_qr_payload matches the published example structure", () => {
  const payload = zatcaQrPayload({
    sellerName: "Bobs Records",
    vatNumber: "310122393500003",
    timestamp: "2022-04-25T15:30:00Z",
    total: 100,
    vatTotal: 15,
  });
  assert.equal(payload, "AQxCb2JzIFJlY29yZHMCDzMxMDEyMjM5MzUwMDAwMwMUMjAyMi0wNC0yNVQxNTozMDowMFoEBjEwMC4wMAUFMTUuMDA=");
  const bytes = Buffer.from(payload, "base64");
  assert.equal(bytes[0], 1);
  assert.equal(bytes[1], "Bobs Records".length);
});

test("zatca_qr_payload validates VAT number and handles Arabic names", () => {
  assert.equal(callTool("zatca_qr_payload", {
    sellerName: "متجر", vatNumber: "123", timestamp: "2026-12-16T10:00:00Z", total: 115, vatTotal: 15,
  }).isError, true);
  const payload = zatcaQrPayload({
    sellerName: "متجر الرياض", vatNumber: "310122393500003",
    timestamp: "2026-12-16T10:00:00+03:00", total: 115, vatTotal: 15,
  });
  const bytes = Buffer.from(payload, "base64");
  assert.equal(bytes[1], Buffer.byteLength("متجر الرياض", "utf8"));
});

test("scan_env_secrets finds known formats with masked previews", () => {
  const fake = "sk-" + "a".repeat(32);
  const result = scanEnvSecrets(`OPENAI_API_KEY=${fake}\nPORT=3000\n`);
  assert.equal(result.count, 1);
  assert.equal(result.findings[0].line, 1);
  assert.ok(!JSON.stringify(result).includes(fake));
});

test("scan_env_secrets ignores placeholders and clean files", () => {
  const result = scanEnvSecrets("API_KEY=your-api-key-here\nDATABASE_URL=postgres://localhost:5432/app\nDEBUG=true\n");
  assert.equal(result.count, 0);
});

test("scan_env_secrets flags high-entropy values", () => {
  const result = scanEnvSecrets("SESSION_VALUE=Xk9mQ2wZ8vN4pL7rT1yB6cD3fG5hJ0sA\n");
  assert.equal(result.count, 1);
  assert.match(result.findings[0].kind, /high-entropy|secret/);
});

test("every listed tool is callable through tools/call", () => {
  const samples = {
    normalize_arabic: { text: "الإدارة" },
    tafqeet: { amount: 42 },
    hijri_convert: { date: "2026-12-16" },
    explain_cron: { expression: "0 9 * * 1-5" },
    roll_dice: { notation: "1d20", seed: "x" },
    simulate_loot: { entries: [{ item: "gold", weight: 1 }], rolls: 10, seed: "x" },
    validate_saudi_iban: { iban: "SA0380000000608010167519" },
    zatca_qr_payload: { sellerName: "Shop", vatNumber: "310122393500003", timestamp: "2026-12-16T10:00:00Z", total: 115, vatTotal: 15 },
    scan_env_secrets: { text: "PORT=3000" },
    slugify_arabic: { text: "مرحبا" },
  };
  for (const tool of listTools()) {
    const res = handleMessage({
      jsonrpc: "2.0", id: 1, method: "tools/call",
      params: { name: tool.name, arguments: samples[tool.name] },
    });
    assert.ok(res.result.content[0].text.length > 0, tool.name);
    assert.notEqual(res.result.isError, true, tool.name);
  }
});
