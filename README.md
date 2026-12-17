# dev-toolkit-mcp

A zero-dependency [Model Context Protocol](https://modelcontextprotocol.io)
(MCP) server that gives Claude — and any other MCP client — a bundle of
**deterministic developer utilities**: the calculations and validations an
LLM should not guess at, implemented as exact local tools.

Arabic text normalization and tafqeet, Hijri date conversion, cron
explanation, seeded dice and loot simulation for game developers, Saudi
IBAN validation, ZATCA e-invoice QR payloads, and `.env` secret scanning —
in one stdio server with no dependencies and no network calls.

## Install

### Claude Code

```bash
claude mcp add dev-toolkit -- npx -y @6afe/dev-toolkit-mcp
```

### Claude Desktop

Add to your `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "dev-toolkit": {
      "command": "npx",
      "args": ["-y", "dev-toolkit-mcp"]
    }
  }
}
```

### Any MCP client

The server speaks MCP over stdio (JSON-RPC 2.0, newline-delimited).
Run it directly:

```bash
npx -y @6afe/dev-toolkit-mcp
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

Every tool returns human-readable text plus `structuredContent` for
programmatic use. Tool errors come back as `isError` content, never crashes.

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
node bin/dev-toolkit-mcp.js < examples/session.jsonl
```

## Notes

- Hijri conversion uses the arithmetic (civil) Islamic calendar; it can
  differ by a day from sighting-based calendars such as Umm al-Qura.
- `scan_env_secrets` is heuristic and masks previews; rotate anything
  that was ever committed, whether or not the scan flags it.
- Seeded dice/loot use a small game PRNG (mulberry32) — reproducible,
  not cryptographic.

## License

[MIT](LICENSE) © Mohammed Alshehri
