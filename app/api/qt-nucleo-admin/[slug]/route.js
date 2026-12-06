import { NextResponse } from "next/server";
import {
  authenticateMcpAdminRequest,
  buildCorsHeaders,
  buildUnauthorizedHeaders,
  isValidMcpSlug,
} from "@/lib/mcp/oauth";
import { handleMcpJsonRpcMessage } from "@/lib/mcp/server";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function OPTIONS(req, { params }) {
  if (!isValidMcpSlug(params?.slug)) {
    return new Response(null, { status: 404 });
  }
  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders(req),
  });
}

export async function GET(req, { params }) {
  if (!isValidMcpSlug(params?.slug)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const auth = await authenticateMcpAdminRequest(req);
  if (!auth.authenticated) {
    return NextResponse.json(
      {
        error: "unauthorized",
        error_description: "Active QuickTrace admin session or OAuth 2.1 admin token required.",
      },
      { status: 401, headers: buildUnauthorizedHeaders(req) }
    );
  }

  // Per MCP Streamable HTTP spec: return 405 if server does not open standalone SSE streams on GET
  return new Response(null, {
    status: 405,
    headers: {
      ...buildCorsHeaders(req),
      Allow: "POST, DELETE, OPTIONS",
    },
  });
}

export async function DELETE(req, { params }) {
  if (!isValidMcpSlug(params?.slug)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const auth = await authenticateMcpAdminRequest(req);
  if (!auth.authenticated) {
    return NextResponse.json(
      { error: "unauthorized" },
      { status: 401, headers: buildUnauthorizedHeaders(req) }
    );
  }

  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders(req),
  });
}

export async function POST(req, { params }) {
  if (!isValidMcpSlug(params?.slug)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const auth = await authenticateMcpAdminRequest(req);
  if (!auth.authenticated) {
    return NextResponse.json(
      {
        error: "unauthorized",
        error_description: "Active QuickTrace admin session or OAuth 2.1 admin token required.",
      },
      { status: 401, headers: buildUnauthorizedHeaders(req) }
    );
  }

  const cors = buildCorsHeaders(req);

  let payload;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error: invalid JSON body" },
      },
      { status: 400, headers: cors }
    );
  }

  // Support both single JSON-RPC message and batch arrays
  if (Array.isArray(payload)) {
    if (payload.length === 0) {
      return NextResponse.json(
        {
          jsonrpc: "2.0",
          id: null,
          error: { code: -32600, message: "Invalid Request: empty batch" },
        },
        { status: 400, headers: cors }
      );
    }

    const responses = [];
    for (const msg of payload) {
      const res = await handleMcpJsonRpcMessage(msg, auth);
      if (res !== null) responses.push(res);
    }

    if (responses.length === 0) {
      return new Response(null, { status: 202, headers: cors });
    }

    return NextResponse.json(responses, {
      status: 200,
      headers: {
        ...cors,
        "Content-Type": "application/json",
      },
    });
  }

  const response = await handleMcpJsonRpcMessage(payload, auth);
  if (response === null) {
    return new Response(null, { status: 202, headers: cors });
  }

  return NextResponse.json(response, {
    status: 200,
    headers: {
      ...cors,
      "Content-Type": "application/json",
    },
  });
}
