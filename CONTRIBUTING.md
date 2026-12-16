# Contributing

Issues and pull requests are welcome.

- Keep the zero-dependency rule: Node >= 18 built-ins only.
- Every tool must be deterministic for the same input (seed any randomness).
- Add tests in `test/` (`node --test`) for new tools and edge cases.
- Stdout is protocol-only; log diagnostics to stderr.
- Never return unmasked secret values from any tool.
