import { ADMIN_MCP_TOOLS, ADMIN_MCP_TOOLS_BY_NAME } from "./adminTools.js";

const SUPPORTED_PROTOCOL_VERSIONS = [
  "2025-06-18",
  "2025-03-26",
  "2024-11-05",
];

const SERVER_INFO = {
  name: "quicktrace-admin-mcp",
  version: "1.0.0",
};

function jsonRpcResult(id, result) {
  return { jsonrpc: "2.0", id, result };
}

function jsonRpcError(id, code, message, data = undefined) {
  return {
    jsonrpc: "2.0",
    id: id ?? null,
    error: {
      code,
      message,
      ...(data !== undefined ? { data } : {}),
    },
  };
}

/**
 * Process a single JSON-RPC 2.0 MCP message (stateless, Vercel Serverless friendly).
 * Returns `null` for notifications (no id).
 */
export async function handleMcpJsonRpcMessage(message, authContext) {
  if (!message || typeof message !== "object" || message.jsonrpc !== "2.0") {
    return jsonRpcError(null, -32600, "Invalid JSON-RPC 2.0 request");
  }

  const { id, method, params } = message;
  const isNotification = id === undefined || id === null;

  if (typeof method !== "string") {
    return isNotification
      ? null
      : jsonRpcError(id, -32600, "Missing or invalid method");
  }

  // Notifications
  if (method === "notifications/initialized" || method === "notifications/cancelled") {
    return null;
  }

  if (method === "ping") {
    return jsonRpcResult(id, {});
  }

  if (method === "initialize") {
    const requestedVersion = params?.protocolVersion;
    const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(requestedVersion)
      ? requestedVersion
      : SUPPORTED_PROTOCOL_VERSIONS[0];

    return jsonRpcResult(id, {
      protocolVersion,
      capabilities: {
        tools: { listChanged: false },
      },
      serverInfo: SERVER_INFO,
      instructions:
        "Servidor MCP administrativo de QuickTrace autenticado exclusivamente mediante sesión de administrador activa. Incluye herramientas de lectura administrativa y sincronización de alertas sanitarias AESAN/RASFF.",
    });
  }

  if (method === "tools/list") {
    return jsonRpcResult(id, {
      tools: ADMIN_MCP_TOOLS.map((t) => ({
        name: t.name,
        description: t.description,
        inputSchema: t.inputSchema,
        annotations: t.annotations,
      })),
    });
  }

  if (method === "tools/call") {
    const toolName = params?.name;
    const toolArgs = params?.arguments || {};

    if (!toolName || typeof toolName !== "string") {
      return jsonRpcError(id, -32602, "Missing tool name in tools/call");
    }

    const tool = ADMIN_MCP_TOOLS_BY_NAME.get(toolName);
    if (!tool) {
      return jsonRpcError(id, -32602, `Unknown tool: ${toolName}`);
    }

    try {
      const output = await tool.execute(toolArgs, authContext);
      return jsonRpcResult(id, {
        content: [
          {
            type: "text",
            text: JSON.stringify(output, null, 2),
          },
        ],
        isError: false,
      });
    } catch (err) {
      console.error(`[MCP Tool Error] ${toolName}:`, err);
      return jsonRpcResult(id, {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              { error: err.message || "Error ejecutando la herramienta MCP" },
              null,
              2
            ),
          },
        ],
        isError: true,
      });
    }
  }

  if (method === "resources/list") {
    return jsonRpcResult(id, { resources: [] });
  }

  if (method === "prompts/list") {
    return jsonRpcResult(id, { prompts: [] });
  }

  return isNotification
    ? null
    : jsonRpcError(id, -32601, `Method not found: ${method}`);
}
