import { NextResponse } from "next/server";
import {
  SUPPORTED_SCOPES,
  buildCorsHeaders,
  getMcpEndpointPath,
  getPublicOrigin,
  isValidMcpSlug,
} from "@/lib/mcp/oauth";

export const dynamic = "force-dynamic";

export async function OPTIONS(req) {
  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders(req, { methods: "GET, OPTIONS" }),
  });
}

/**
 * RFC 9728 OAuth 2.0 Protected Resource Metadata.
 * ONLY responds when the exact secret MCP path segments are requested;
 * returns 404 for all other paths so the secret MCP URL is never leaked.
 */
export async function GET(req, { params }) {
  const segments = Array.isArray(params?.path) ? params.path : [];
  if (
    segments.length !== 3 ||
    segments[0] !== "api" ||
    segments[1] !== "qt-nucleo-admin" ||
    !isValidMcpSlug(segments[2])
  ) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const origin = getPublicOrigin(req);
  const resourceUrl = `${origin}${getMcpEndpointPath()}`;

  return NextResponse.json(
    {
      resource: resourceUrl,
      authorization_servers: [origin],
      bearer_methods_supported: ["header"],
      scopes_supported: SUPPORTED_SCOPES,
      resource_name: "QuickTrace Admin MCP",
    },
    {
      status: 200,
      headers: {
        ...buildCorsHeaders(req, { methods: "GET, OPTIONS" }),
        "Cache-Control": "no-store",
      },
    }
  );
}
