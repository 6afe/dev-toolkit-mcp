# udda · عدة

> **udda** (عدة, "toolkit") — a kit of deterministic developer
> tools for your MCP client. Formerly `@6afe/dev-toolkit-mcp`; same
> tools, new name. The old package and `dev-toolkit-mcp` bin alias
> still work, but new configs should use `@6afe/udda`.

A zero-dependency [Model Context Protocol](https://modelcontextprotocol.io)
(MCP) server that gives Claude — and any other MCP client — a bundle of
**deterministic developer utilities**: the calculations and validations an
LLM should not guess at, implemented as exact local tools.

Arabic text normalization and tafqeet, Hijri date conversion (both
directions, plus today), cron explanation and next runs, seeded dice and
loot simulation for game developers, Saudi IBAN validation, ZATCA
e-invoice QR payloads, `.env` secret scanning/redaction, Bayan
normalization, UUID generation, JSON formatting, and hashing, base64/hex/URL encoding and JWT inspection — 20 tools
in one stdio server with no dependencies and no network calls.

## Install

### Claude Code

```bash
claude mcp add udda -- npx -y @6afe/udda
```

### Claude Desktop

Add to your `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "udda": {
      "command": "npx",
      "args": ["-y", "@6afe/udda"]
    }
  }
}
```

### VS Code

Add to `.vscode/mcp.json` in your workspace (VS Code uses a `servers`
key, not `mcpServers`):

```json
{
  "servers": {
    "udda": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@6afe/udda"]
    }
  }
}
```

### Any MCP client

The server speaks MCP over stdio (JSON-RPC 2.0, newline-delimited).
Run it directly:

```bash
npx -y @6afe/udda
```

## Tools

| Tool | What it does | Example |
| --- | --- | --- |
| `normalize_arabic` | Normalize Arabic for search (alef forms, ة/ه, ى/ي, diacritics, digits) | `الإدارة` → `الاداره` |
| `tafqeet` | Integer amount to Arabic words for invoices/cheques | `1250` → `ألف ومئتان وخمسون ريالًا` |
| `hijri_convert` | Gregorian ISO date → Hijri date (arithmetic/civil calendar) | `2026-12-16` → `6 رجب 1448 هـ` |
| `explain_cron` | Plain-English cron explanation + next 3 runs | `0 9 * * 1-5` → "At 09:00, Monday through Friday" |
| `roll_dice` | Dice notation with optional seed (`2d6+3`, `2d20kh1` advantage) | seeded rolls are reproducible |
| `simulate_loot` | Weighted loot-table simulation, expected vs simulated % | balance drop rates before shipping |
| `validate_saudi_iban` | Saudi IBAN mod-97 validation + bank code | `SA03 8000 …` → valid, bank `80` |
| `zatca_qr_payload` | ZATCA Phase 1 e-invoice QR payload (TLV base64) | ready to render as a QR code |
| `scan_env_secrets` | Find suspicious secrets in `.env` text (masked previews) | catch committed keys before deploy |
| `slugify_arabic` | URL-safe Latin slug from Arabic text | `مرحبا بالعالم` → `mrhba-balaalm` |
| `hijri_today` | Today in Gregorian + Hijri, optional IANA timezone | `Asia/Riyadh` → `2026-12-17 = 7 رجب 1448 هـ` |
| `hijri_to_gregorian` | Hijri date → Gregorian (inverse of `hijri_convert`) | `1448-07-06` → `2026-12-16` |
| `cron_next_runs` | Next N run times of a cron expression | `0 9 * * 1-5`, count 5 → weekday 09:00s |
| `redact_env` | Redact secret values from `.env` text, safe to paste | `API_KEY=…` → `API_KEY=[REDACTED]` |
| `encode_decode` | base64 / base64url / url / hex, encode or decode UTF-8 | `hello` → `aGVsbG8=` |
| `jwt_decode` | Decode a JWT header+payload, expiry check; **never verifies the signature** | `exp` → ISO time + `expired` flag |

Every tool returns human-readable text plus `structuredContent` for
programmatic use. Tool errors come back as `isError` content, never
crashes; an unknown tool name is a JSON-RPC `-32602` protocol error, as
the MCP spec requires. Tools declare `readOnlyHint`/`openWorldHint`
annotations and closed input schemas. The server negotiates the MCP
protocol version (`2025-11-25`, `2025-06-18`, `2025-03-26`, `2024-11-05`) instead of
blindly echoing whatever the client sent.

## Why deterministic tools?

LLMs are excellent at language and unreliable at exact arithmetic,
checksums, calendar conversion, and seeded randomness. These tools do
those jobs exactly, locally, the same way every time — so Claude can
reason about the result instead of approximating it.

## Development

```bash
npm test   # node --test, no dependencies to install
```

See [`examples/session.jsonl`](examples/session.jsonl) for a sample
JSON-RPC session you can pipe into the server:

```bash
node bin/udda.js < examples/session.jsonl
```

## What's new in 1.3.0

Two new tools (20 total): `encode_decode` and `jwt_decode` (decode-only, signature is never verified). Tool arguments are now validated against each tool's schema (wrong types, bad enums and out-of-range values return a readable `isError` message instead of an obscure failure). Protocol `2025-11-25` is negotiated. `serverInfo.version` now matches the package version.

## What's new in 1.2.0

**Rebrand: `@6afe/dev-toolkit-mcp` is now `udda`** — update your
MCP config to `npx -y @6afe/udda` (the old bin name remains as an
alias). Four new tools (18 total): `bayan_normalize`,
`generate_uuid`, `format_json`, and `hash_text`.

## Notes

- Hijri conversion uses the arithmetic (civil) Islamic calendar; it can
  differ by a day from sighting-based calendars such as Umm al-Qura.
- `scan_env_secrets` is heuristic and masks previews; rotate anything
  that was ever committed, whether or not the scan flags it.
  `redact_env` uses the same heuristics — review its output before
  pasting it anywhere public.
- Seeded dice/loot use a small game PRNG (mulberry32) — reproducible,
  not cryptographic.

## License

[MIT](LICENSE) © Mohammed Alshehri
