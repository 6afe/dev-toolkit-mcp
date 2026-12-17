# Changelog

## 1.2.1

- Published as `@6afe/udda` (npm blocked the unscoped name for similarity).


## 1.2.0

- **Rebrand: `@6afe/dev-toolkit-mcp` is now `udda`** (عدة, "toolkit"). Update MCP configs to `npx -y udda`; the
  `dev-toolkit-mcp` bin name remains as an alias and serverInfo
  now reports `udda`.
- Four new tools (18 total): `bayan_normalize` (Bayan-style Arabic
  normalization: NFKC, hamza carriers, digits, punctuation),
  `generate_uuid` (RFC 4122 v4, batches), `format_json`
  (validate/pretty-print/minify, stable key sorting), and
  `hash_text` (sha256/sha512/sha1/md5, hex/base64).

## 1.1.0

- Four new tools (14 total): `hijri_today` (optional IANA timezone),
  `hijri_to_gregorian` (validated inverse of `hijri_convert`),
  `cron_next_runs` (count 1–50, optional `from`), and `redact_env`
  (secret values replaced with `[REDACTED]`, structure preserved,
  originals never returned).
- Protocol compliance: real version negotiation (supports
  `2025-06-18` / `2025-03-26` / `2024-11-05`; unsupported client
  versions get the newest supported revision instead of a blind echo),
  `instructions` in the initialize result, `tools.listChanged: false`,
  tool annotations (`readOnlyHint`, `destructiveHint: false`,
  `openWorldHint: false`, `idempotentHint` where true), closed input
  schemas (`additionalProperties: false`), unknown tool names now
  return JSON-RPC `-32602` per spec (the direct `callTool()` API still
  returns `isError` content), non-object `arguments` rejected with
  `-32602`, clear missing-required-argument errors, and JSON-RPC batch
  requests answered for older clients.
- README: fixed the Claude Desktop config, which used the unscoped
  package name `dev-toolkit-mcp` instead of `@6afe/dev-toolkit-mcp`;
  added a VS Code (`.vscode/mcp.json`) config example.

## 1.0.0

- Initial release: zero-dependency MCP stdio server (JSON-RPC 2.0).
- Tools: `normalize_arabic`, `tafqeet`, `hijri_convert`, `explain_cron`,
  `roll_dice`, `simulate_loot`, `validate_saudi_iban`, `zatca_qr_payload`,
  `scan_env_secrets`, `slugify_arabic`.
- Structured content alongside text results; tool errors as `isError`.
