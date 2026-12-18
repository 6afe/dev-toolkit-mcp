import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  callTool, listTools, handleMessage, encodeDecode, jwtDecode, validateArgs,
  SERVER_INFO, SUPPORTED_PROTOCOL_VERSIONS,
} from "../src/index.js";

const PKG = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const b64u = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = (payload, header = { alg: "HS256", typ: "JWT" }) => `${b64u(header)}.${b64u(payload)}.sig`;

test("serverInfo.version follows package.json (no drift)", () => {
  assert.equal(SERVER_INFO.version, PKG.version);
  assert.equal(typeof SERVER_INFO.title, "string");
});

test("protocol 2025-11-25 is negotiated; tools carry titles", () => {
  assert.equal(SUPPORTED_PROTOCOL_VERSIONS[0], "2025-11-25");
  const res = handleMessage({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-11-25" } });
  assert.equal(res.result.protocolVersion, "2025-11-25");
  for (const t of listTools()) assert.match(t.title, /^[A-Z]/, t.name);
});

test("tools/list rejects a cursor we never issued", () => {
  const res = handleMessage({ jsonrpc: "2.0", id: 2, method: "tools/list", params: { cursor: "abc" } });
  assert.equal(res.error.code, -32602);
  assert.ok(handleMessage({ jsonrpc: "2.0", id: 3, method: "tools/list", params: {} }).result.tools.length);
});

test("argument validation: types, enums, ranges, unknown keys -> isError", () => {
  const bad = [
    ["hash_text", { text: 5 }, /text must be string/],
    ["hash_text", { text: "a", algorithm: "crc32" }, /algorithm must be one of/],
    ["format_json", { text: "{}", indent: 99 }, /indent must be <= 8/],
    ["generate_uuid", { count: "3" }, /count must be integer/],
    ["generate_uuid", { count: 1.5 }, /count must be integer/],
    ["hash_text", { text: "a", bogus: 1 }, /unknown argument: bogus/],
    ["simulate_loot", { entries: [{ item: "x" }] }, /missing required argument.*entries\[0\]\.weight/],
  ];
  for (const [name, args, re] of bad) {
    const r = callTool(name, args);
    assert.equal(r.isError, true, name);
    assert.match(r.content[0].text, re);
  }
  assert.equal(callTool("roll_dice", { notation: "d20", seed: 7 }).isError, undefined);
  assert.equal(callTool("roll_dice", { notation: "d20", seed: "s" }).isError, undefined);
  assert.deepEqual(validateArgs({ type: "object", properties: {} }, {}), []);
});

test("encode_decode round-trips and rejects bad input", () => {
  for (const format of ["base64", "base64url", "url", "hex"]) {
    const enc = encodeDecode("مرحبا a/b?c=d&é", format, "encode");
    assert.equal(encodeDecode(enc.output, format, "decode").output, "مرحبا a/b?c=d&é", format);
  }
  assert.equal(encodeDecode("hello", "base64").output, "aGVsbG8=");
  assert.equal(encodeDecode("hello", "hex").output, "68656c6c6f");
  assert.equal(encodeDecode("aGVsbG8", "base64", "decode").output, "hello"); // unpadded
  assert.throws(() => encodeDecode("zz", "hex", "decode"), /not valid hex/);
  assert.throws(() => encodeDecode("abc", "hex", "decode"), /not valid hex/);
  assert.throws(() => encodeDecode("a", "base64", "decode"), /not valid base64/);
  assert.throws(() => encodeDecode("%E0%A4%A", "url", "decode"), /percent-encoding/);
  assert.throws(() => encodeDecode("/w==", "base64", "decode"), /UTF-8/);
  const viaTool = callTool("encode_decode", { text: "hi", format: "base64" });
  assert.equal(viaTool.structuredContent.output, "aGk=");
  assert.equal(callTool("encode_decode", { text: "x", format: "rot13" }).isError, true);
});

test("jwt_decode reads claims, flags expiry, never claims verification", () => {
  const token = jwt({ sub: "u1", iat: 1700000000, nbf: 1700000000, exp: 1700003600 });
  const live = jwtDecode(token, new Date("2023-11-14T22:30:00Z"));
  assert.equal(live.header.alg, "HS256");
  assert.equal(live.payload.sub, "u1");
  assert.equal(live.expiresAt, "2023-11-14T23:13:20.000Z");
  assert.equal(live.expired, false);
  assert.equal(live.signatureVerified, false);
  assert.equal(jwtDecode(token, new Date("2030-01-01")).expired, true);
  assert.equal(jwtDecode(token, new Date("2020-01-01")).notYetValid, true);
  assert.equal(jwtDecode(`Bearer ${token}`).payload.sub, "u1");
  assert.match(jwtDecode(jwt({}, { alg: "none" })).warning, /unsigned/);
  assert.throws(() => jwtDecode("a.b"), /3 dot-separated/);
  assert.throws(() => jwtDecode("!!.!!.x"), /not base64url/);
  assert.throws(() => jwtDecode(`${b64u("x").slice(0, 2)}.${b64u({})}.s`), /not valid JSON/);
  const r = callTool("jwt_decode", { token, now: "2023-11-14T22:30:00Z" });
  assert.match(r.content[0].text, /not expired/);
  assert.equal(callTool("jwt_decode", { token: "nope" }).isError, true);
});
