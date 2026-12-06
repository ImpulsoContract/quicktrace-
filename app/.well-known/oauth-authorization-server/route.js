import { NextResponse } from "next/server";
import {
  SUPPORTED_SCOPES,
  buildCorsHeaders,
  getPublicOrigin,
} from "@/lib/mcp/oauth";

export const dynamic = "force-dynamic";

export async function OPTIONS(req) {
  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders(req, { methods: "GET, OPTIONS" }),
  });
}

/**
 * RFC 8414 OAuth 2.0 Authorization Server Metadata for QuickTrace Admin MCP.
 * Publishes OAuth 2.1 endpoints without revealing the secret MCP resource URL.
 */
export async function GET(req) {
  const origin = getPublicOrigin(req);

  return NextResponse.json(
    {
      issuer: origin,
      authorization_endpoint: `${origin}/oauth/admin-authorize`,
      token_endpoint: `${origin}/api/qt-admin-oauth/token`,
      registration_endpoint: `${origin}/api/qt-admin-oauth/register`,
      revocation_endpoint: `${origin}/api/qt-admin-oauth/revoke`,
      response_types_supported: ["code"],
      response_modes_supported: ["query"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["none"],
      scopes_supported: SUPPORTED_SCOPES,
    },
    {
      status: 200,
      headers: {
        ...buildCorsHeaders(req, { methods: "GET, OPTIONS" }),
        "Cache-Control": "public, max-age=300",
      },
    }
  );
}
