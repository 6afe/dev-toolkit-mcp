/**
 * Minimal MCP server over stdio: JSON-RPC 2.0, newline-delimited.
 * No SDK dependency. Stdout carries protocol messages only;
 * diagnostics go to stderr.
 */
import { createInterface } from "node:readline";
import { listTools, callTool } from "./tools.js";

export const SERVER_INFO = { name: "dev-toolkit-mcp", version: "1.0.0" };
export const DEFAULT_PROTOCOL_VERSION = "2024-11-05";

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
  if (!message || typeof message !== "object" || typeof message.method !== "string") {
    return errorResponse(message?.id ?? null, -32600, "Invalid Request");
  }
  const { id, method, params } = message;
  const isNotification = id === undefined || id === null;

  switch (method) {
    case "initialize":
      return response(id, {
        protocolVersion: params?.protocolVersion ?? DEFAULT_PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      });
    case "notifications/initialized":
    case "notifications/cancelled":
      return null;
    case "ping":
      return isNotification ? null : response(id, {});
    case "tools/list":
      return response(id, { tools: listTools() });
    case "tools/call": {
      const name = params?.name;
      if (typeof name !== "string") {
        return errorResponse(id, -32602, "tools/call requires params.name");
      }
      return response(id, callTool(name, params?.arguments ?? {}));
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
    console.error(`[dev-toolkit-mcp] internal error: ${error.stack ?? error}`);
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
