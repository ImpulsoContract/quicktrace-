import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { buildCorsHeaders, hashSecret } from "@/lib/mcp/oauth";

export const dynamic = "force-dynamic";

export async function OPTIONS(req) {
  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders(req, { methods: "POST, OPTIONS" }),
  });
}

/**
 * RFC 7009 OAuth 2.0 Token Revocation endpoint.
 */
export async function POST(req) {
  const cors = buildCorsHeaders(req, { methods: "POST, OPTIONS" });
  try {
    const contentType = (req.headers.get("content-type") || "").toLowerCase();
    let token = "";
    if (contentType.includes("application/json")) {
      const body = await req.json().catch(() => ({}));
      token = String(body?.token || "").trim();
    } else {
      const params = new URLSearchParams(await req.text().catch(() => ""));
      token = String(params.get("token") || "").trim();
    }

    if (token) {
      const hashed = hashSecret(token);
      await prisma.mcpOAuthToken.updateMany({
        where: {
          revokedAt: null,
          OR: [{ accessTokenHash: hashed }, { refreshTokenHash: hashed }],
        },
        data: { revokedAt: new Date() },
      });
    }

    return NextResponse.json({ revoked: true }, { status: 200, headers: cors });
  } catch (err) {
    console.error("[MCP OAuth] Revoke error:", err);
    return NextResponse.json({ revoked: false }, { status: 200, headers: cors });
  }
}
