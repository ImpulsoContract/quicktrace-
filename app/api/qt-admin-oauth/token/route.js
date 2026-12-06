import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_SECONDS,
  buildCorsHeaders,
  generateSecureToken,
  hashSecret,
  verifyPkceS256,
} from "@/lib/mcp/oauth";

export const dynamic = "force-dynamic";

export async function OPTIONS(req) {
  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders(req, { methods: "POST, OPTIONS" }),
  });
}

async function parseTokenRequestBody(req) {
  const contentType = (req.headers.get("content-type") || "").toLowerCase();
  if (contentType.includes("application/json")) {
    return (await req.json().catch(() => ({}))) || {};
  }
  const text = await req.text().catch(() => "");
  const params = new URLSearchParams(text);
  const out = {};
  for (const [k, v] of params.entries()) out[k] = v;
  return out;
}

/**
 * OAuth 2.1 Token Endpoint supporting:
 * - grant_type=authorization_code (strict PKCE S256 verification)
 * - grant_type=refresh_token (rotation + strict check that admin session has not been closed)
 */
export async function POST(req) {
  const cors = buildCorsHeaders(req, { methods: "POST, OPTIONS" });
  const headers = {
    ...cors,
    "Cache-Control": "no-store",
    Pragma: "no-cache",
  };

  try {
    const body = await parseTokenRequestBody(req);
    const grantType = String(body.grant_type || "").trim();

    if (grantType === "authorization_code") {
      const {
        code,
        redirect_uri: redirectUri,
        client_id: clientId,
        code_verifier: codeVerifier,
      } = body;

      if (!code || !redirectUri || !clientId || !codeVerifier) {
        return NextResponse.json(
          { error: "invalid_request", error_description: "Missing required OAuth 2.1 parameters." },
          { status: 400, headers }
        );
      }

      const codeHash = hashSecret(code);
      const codeRecord = await prisma.mcpOAuthCode.findUnique({
        where: { codeHash },
        include: {
          user: {
            select: { id: true, role: true, adminSessionRevokedAt: true },
          },
        },
      });

      const now = new Date();
      if (
        !codeRecord ||
        codeRecord.consumedAt ||
        codeRecord.expiresAt <= now ||
        codeRecord.clientId !== String(clientId) ||
        codeRecord.redirectUri !== String(redirectUri)
      ) {
        return NextResponse.json(
          { error: "invalid_grant", error_description: "Invalid, expired, or already used authorization code." },
          { status: 400, headers }
        );
      }

      if (!verifyPkceS256(codeVerifier, codeRecord.codeChallenge)) {
        return NextResponse.json(
          { error: "invalid_grant", error_description: "PKCE code_verifier verification failed." },
          { status: 400, headers }
        );
      }

      if (!codeRecord.user || codeRecord.user.role !== "ADMIN") {
        return NextResponse.json(
          { error: "access_denied", error_description: "Admin role required." },
          { status: 403, headers }
        );
      }

      // If admin logged out after approving, block token issuance
      if (
        codeRecord.user.adminSessionRevokedAt &&
        codeRecord.createdAt <= codeRecord.user.adminSessionRevokedAt
      ) {
        return NextResponse.json(
          { error: "invalid_grant", error_description: "Admin session was closed." },
          { status: 400, headers }
        );
      }

      // Mark code as consumed atomically
      await prisma.mcpOAuthCode.update({
        where: { id: codeRecord.id },
        data: { consumedAt: now },
      });

      const clientRecord = await prisma.mcpOAuthClient.findUnique({
        where: { clientId: codeRecord.clientId },
        select: { clientName: true },
      });

      const rawAccessToken = generateSecureToken("qtmcp_at_");
      const rawRefreshToken = generateSecureToken("qtmcp_rt_");
      const expiresAt = new Date(now.getTime() + ACCESS_TOKEN_TTL_SECONDS * 1000);
      const refreshExpiresAt = new Date(now.getTime() + REFRESH_TOKEN_TTL_SECONDS * 1000);

      await prisma.mcpOAuthToken.create({
        data: {
          accessTokenHash: hashSecret(rawAccessToken),
          refreshTokenHash: hashSecret(rawRefreshToken),
          clientId: codeRecord.clientId,
          clientName: clientRecord?.clientName || "MCP Client",
          userId: codeRecord.userId,
          scope: codeRecord.scope,
          resource: codeRecord.resource,
          expiresAt,
          refreshExpiresAt,
        },
      });

      return NextResponse.json(
        {
          access_token: rawAccessToken,
          token_type: "Bearer",
          expires_in: ACCESS_TOKEN_TTL_SECONDS,
          refresh_token: rawRefreshToken,
          scope: codeRecord.scope,
        },
        { status: 200, headers }
      );
    }

    if (grantType === "refresh_token") {
      const { refresh_token: refreshToken, client_id: clientId } = body;
      if (!refreshToken) {
        return NextResponse.json(
          { error: "invalid_request", error_description: "refresh_token is required." },
          { status: 400, headers }
        );
      }

      const rtHash = hashSecret(refreshToken);
      const existing = await prisma.mcpOAuthToken.findUnique({
        where: { refreshTokenHash: rtHash },
        include: {
          user: {
            select: { id: true, role: true, adminSessionRevokedAt: true },
          },
        },
      });

      const now = new Date();
      if (
        !existing ||
        existing.revokedAt ||
        (existing.refreshExpiresAt && existing.refreshExpiresAt <= now) ||
        (clientId && existing.clientId !== String(clientId)) ||
        !existing.user ||
        existing.user.role !== "ADMIN"
      ) {
        return NextResponse.json(
          { error: "invalid_grant", error_description: "Invalid or expired refresh token." },
          { status: 400, headers }
        );
      }

      if (
        existing.user.adminSessionRevokedAt &&
        existing.createdAt <= existing.user.adminSessionRevokedAt
      ) {
        await prisma.mcpOAuthToken
          .update({ where: { id: existing.id }, data: { revokedAt: now } })
          .catch(() => {});
        return NextResponse.json(
          { error: "invalid_grant", error_description: "Admin session was closed." },
          { status: 400, headers }
        );
      }

      // Rotate tokens
      const rawAccessToken = generateSecureToken("qtmcp_at_");
      const rawRefreshToken = generateSecureToken("qtmcp_rt_");
      const expiresAt = new Date(now.getTime() + ACCESS_TOKEN_TTL_SECONDS * 1000);
      const refreshExpiresAt = new Date(now.getTime() + REFRESH_TOKEN_TTL_SECONDS * 1000);

      await prisma.$transaction([
        prisma.mcpOAuthToken.update({
          where: { id: existing.id },
          data: { revokedAt: now },
        }),
        prisma.mcpOAuthToken.create({
          data: {
            accessTokenHash: hashSecret(rawAccessToken),
            refreshTokenHash: hashSecret(rawRefreshToken),
            clientId: existing.clientId,
            clientName: existing.clientName,
            userId: existing.userId,
            scope: existing.scope,
            resource: existing.resource,
            expiresAt,
            refreshExpiresAt,
          },
        }),
      ]);

      return NextResponse.json(
        {
          access_token: rawAccessToken,
          token_type: "Bearer",
          expires_in: ACCESS_TOKEN_TTL_SECONDS,
          refresh_token: rawRefreshToken,
          scope: existing.scope,
        },
        { status: 200, headers }
      );
    }

    return NextResponse.json(
      { error: "unsupported_grant_type", error_description: `Unsupported grant_type: ${grantType}` },
      { status: 400, headers }
    );
  } catch (err) {
    console.error("[MCP OAuth] Token error:", err);
    return NextResponse.json(
      { error: "server_error", error_description: "Failed to process token request." },
      { status: 500, headers }
    );
  }
}
