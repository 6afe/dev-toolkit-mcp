import { test } from "node:test";
import assert from "node:assert/strict";
import {
  callTool,
  listTools,
  bayanNormalize,
  generateUuid,
  formatJson,
  hashText,
  SERVER_INFO,
} from "../src/index.js";

import { readFileSync } from "node:fs";
const PKG = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

test("udda identity and 20 tools", () => {
  assert.equal(SERVER_INFO.name, "udda");
  assert.equal(SERVER_INFO.version, PKG.version);
  const names = listTools().map((t) => t.name);
  assert.equal(names.length, 20);
  for (const name of ["bayan_normalize", "generate_uuid", "format_json", "hash_text"]) {
    assert.ok(names.includes(name), name);
  }
});

test("bayan_normalize folds hamza carriers, digits, punctuation", () => {
  assert.equal(bayanNormalize("الإدَارَةُ، ١٢٣؟"), "الاداره, 123?");
  assert.equal(bayanNormalize("مُؤْمِن"), "مومن");
  assert.equal(bayanNormalize("سائل"), "سايل");
  assert.equal(bayanNormalize("مدرسةٌ", { keepTaMarbuta: true }), "مدرسة");
  assert.equal(bayanNormalize("مرحبا، بالعالم!", { stripPunctuation: true }), "مرحبا بالعالم");
  assert.equal(bayanNormalize("عدد ٤٥", { foldDigits: false }), "عدد ٤٥");
  const viaTool = callTool("bayan_normalize", { text: "الإدارة" });
  assert.equal(viaTool.structuredContent.normalized, "الاداره");
});

test("generate_uuid makes valid v4 UUIDs", () => {
  const uuids = generateUuid(50);
  const pattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  for (const uuid of uuids) assert.match(uuid, pattern);
  assert.equal(new Set(uuids).size, 50);
  assert.match(generateUuid(1, { uppercase: true })[0], /^[0-9A-F-]+$/);
  assert.throws(() => generateUuid(0), /count/);
  const viaTool = callTool("generate_uuid", { count: 3 });
  assert.equal(viaTool.structuredContent.uuids.length, 3);
});

test("format_json validates, formats, sorts keys, minifies", () => {
  const result = formatJson('{"b":1,"a":[2,{"d":4,"c":3}]}', { sortKeys: true });
  assert.equal(result.valid, true);
  assert.equal(result.type, "object");
  assert.equal(result.keys, 2);
  assert.ok(result.formatted.indexOf('"a"') < result.formatted.indexOf('"b"'));
  assert.equal(formatJson('{"a": 1}', { indent: 0 }).formatted, '{"a":1}');
  assert.equal(formatJson("[1,2]").type, "array");
  assert.throws(() => formatJson("{bad"), /invalid JSON/);
  assert.throws(() => formatJson("{}", { indent: 99 }), /indent/);
  const viaTool = callTool("format_json", { text: "{bad" });
  assert.equal(viaTool.isError, true);
});

test("hash_text digests match known vectors and warn on md5/sha1", () => {
  assert.equal(
    hashText("abc").digest,
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
  assert.equal(hashText("abc", { algorithm: "md5" }).digest, "900150983cd24fb0d6963f7d28e17f72");
  assert.match(hashText("abc", { algorithm: "md5" }).warning, /broken for security/);
  assert.equal(hashText("abc", { algorithm: "sha-256" }).algorithm, "sha256");
  assert.ok(hashText("abc", { encoding: "base64" }).digest.endsWith("="));
  assert.throws(() => hashText("abc", { algorithm: "crc32" }), /algorithm/);
  const viaTool = callTool("hash_text", { text: "abc" });
  assert.equal(viaTool.structuredContent.algorithm, "sha256");
});
