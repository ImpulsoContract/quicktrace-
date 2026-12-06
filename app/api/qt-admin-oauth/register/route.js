import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  buildCorsHeaders,
  generateSecureToken,
  isSafeRedirectUri,
} from "@/lib/mcp/oauth";

export const dynamic = "force-dynamic";

export async function OPTIONS(req) {
  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders(req, { methods: "POST, OPTIONS" }),
  });
}

/**
 * RFC 7591 OAuth 2.0 Dynamic Client Registration endpoint for MCP clients
 * (Claude Desktop, ChatGPT, Cursor, Antigravity, MCP Inspector, etc.).
 */
export async function POST(req) {
  const cors = buildCorsHeaders(req, { methods: "POST, OPTIONS" });
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "invalid_client_metadata", error_description: "JSON body required" },
        { status: 400, headers: cors }
      );
    }

    const rawUris = Array.isArray(body.redirect_uris) ? body.redirect_uris : [];
    const validUris = rawUris.filter(isSafeRedirectUri);

    if (validUris.length === 0) {
      return NextResponse.json(
        {
          error: "invalid_redirect_uri",
          error_description: "At least one valid HTTPS, localhost, or native-scheme redirect_uri is required.",
        },
        { status: 400, headers: cors }
      );
    }

    const clientName =
      typeof body.client_name === "string" && body.client_name.trim()
        ? body.client_name.trim().slice(0, 120)
        : "MCP Client";

    const clientId = generateSecureToken("qtmcp_cli_");

    await prisma.mcpOAuthClient.create({
      data: {
        clientId,
        clientName,
        redirectUris: validUris,
        grantTypes: ["authorization_code", "refresh_token"],
        tokenEndpointAuthMethod: "none",
      },
    });

    return NextResponse.json(
      {
        client_id: clientId,
        client_id_issued_at: Math.floor(Date.now() / 1000),
        client_name: clientName,
        redirect_uris: validUris,
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        token_endpoint_auth_method: "none",
      },
      { status: 201, headers: cors }
    );
  } catch (err) {
    console.error("[MCP OAuth] Dynamic registration error:", err);
    return NextResponse.json(
      { error: "server_error", error_description: "Failed to register OAuth client." },
      { status: 500, headers: cors }
    );
  }
}
