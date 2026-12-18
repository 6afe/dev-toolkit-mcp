/**
 * Minimal MCP server over stdio: JSON-RPC 2.0, newline-delimited.
 * No SDK dependency. Stdout carries protocol messages only;
 * diagnostics go to stderr.
 */
import { createInterface } from "node:readline";
import { readFileSync } from "node:fs";
import { listTools, callTool } from "./tools.js";

// Single source of truth for the version: package.json (the old hard-coded
// string had drifted from the published version).
const PKG_VERSION = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;

export const SERVER_INFO = { name: "udda", title: "udda · عدة developer toolkit", version: PKG_VERSION };
export const DEFAULT_PROTOCOL_VERSION = "2024-11-05";
/** Protocol revisions this server actually implements, newest first. */
export const SUPPORTED_PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

function response(id, result) {
  return { jsonrpc: "2.0", id, result };
}
function errorResponse(id, code, message) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

/**
 * Handle one parsed JSON-RPC message.
 * Returns a response object, or null for notifications.
 */
export function handleMessage(message) {
  // JSON-RPC batch (allowed by protocol 2024-11-05; newer clients do not
  // send batches, but answering them costs nothing).
  if (Array.isArray(message)) {
    if (message.length === 0) return errorResponse(null, -32600, "Invalid Request: empty batch");
    const replies = message.map((m) => handleMessage(m)).filter((r) => r !== null);
    return replies.length ? replies : null;
  }
  if (!message || typeof message !== "object" || typeof message.method !== "string" ||
      (message.jsonrpc !== undefined && message.jsonrpc !== "2.0")) {
    return errorResponse(message?.id ?? null, -32600, "Invalid Request");
  }
  const { id, method, params } = message;
  const isNotification = id === undefined || id === null;

  switch (method) {
    case "initialize": {
      // Version negotiation: echo the client's version only when we
      // actually support it; otherwise answer with our newest supported
      // revision and let the client decide whether to continue.
      const requested = params?.protocolVersion;
      const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(requested)
        ? requested
        : SUPPORTED_PROTOCOL_VERSIONS[0];
      return response(id, {
        protocolVersion,
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions:
          "udda (formerly @6afe/dev-toolkit-mcp): developer " +
          "utilities. Deterministic Arabic normalization/slug/tafqeet, Hijri conversion " +
          "(both directions, plus today), cron explanation and next runs, " +
          "seeded dice/loot, Saudi IBAN validation, ZATCA QR payloads, .env " +
          "secret scanning/redaction, Bayan normalization, UUIDs, JSON " +
          "formatting, and hashing. All tools are read-only and local.",
      });
    }
    case "notifications/initialized":
    case "notifications/cancelled":
      return null;
    case "ping":
      return isNotification ? null : response(id, {});
    case "tools/list": {
      // Every tool fits in one page, so no cursor is ever issued; a cursor
      // from a client is therefore invalid.
      if (params?.cursor !== undefined && params?.cursor !== null) {
        return errorResponse(id, -32602, "Invalid cursor");
      }
      return response(id, { tools: listTools() });
    }
    case "tools/call": {
      const name = params?.name;
      if (typeof name !== "string") {
        return errorResponse(id, -32602, "tools/call requires params.name (string)");
      }
      const args = params?.arguments ?? {};
      if (typeof args !== "object" || args === null || Array.isArray(args)) {
        return errorResponse(id, -32602, "tools/call params.arguments must be an object");
      }
      if (!listTools().some((t) => t.name === name)) {
        // Per MCP spec, an unknown tool is a protocol error (-32602),
        // not tool-result content.
        return errorResponse(id, -32602, `Unknown tool: ${name}`);
      }
      return response(id, callTool(name, args));
    }
    default:
      if (isNotification) return null;
      return errorResponse(id, -32601, `Method not found: ${method}`);
  }
}

/**
 * Handle one raw input line. Returns a JSON string to write,
 * or null when no response should be sent.
 */
export function handleLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return null;
  let message;
  try {
    message = JSON.parse(trimmed);
  } catch {
    return JSON.stringify(errorResponse(null, -32700, "Parse error"));
  }
  try {
    const result = handleMessage(message);
    return result ? JSON.stringify(result) : null;
  } catch (error) {
    console.error(`[udda] internal error: ${error.stack ?? error}`);
    return JSON.stringify(errorResponse(message?.id ?? null, -32603, "Internal error"));
  }
}

export function startServer({ input = process.stdin, output = process.stdout } = {}) {
  // Client closed the pipe: exit quietly instead of crashing on EPIPE.
  output.on?.("error", (error) => {
    if (error.code === "EPIPE") process.exit(0);
    throw error;
  });
  const rl = createInterface({ input, terminal: false });
  rl.on("line", (line) => {
    const reply = handleLine(line);
    if (reply !== null) output.write(`${reply}\n`);
  });
  return rl;
}
