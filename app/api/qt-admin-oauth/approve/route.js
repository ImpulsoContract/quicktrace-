import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import {
  AUTH_CODE_TTL_SECONDS,
  generateSecureToken,
  hashSecret,
  isSafeRedirectUri,
  normalizeScopes,
} from "@/lib/mcp/oauth";

export const dynamic = "force-dynamic";

/**
 * Called by the Admin OAuth Consent page (/oauth/admin-authorize) once an authenticated
 * ADMIN clicks "Autorizar conexión MCP". Issues a single-use PKCE S256 authorization code.
 */
export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Solo una sesión de administrador activa puede autorizar el acceso MCP." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const {
      client_id: clientId,
      redirect_uri: redirectUri,
      state,
      code_challenge: codeChallenge,
      code_challenge_method: codeChallengeMethod = "S256",
      scope,
      resource,
    } = body || {};

    if (!clientId || !redirectUri || !codeChallenge) {
      return NextResponse.json(
        { error: "Faltan parámetros OAuth obligatorios (client_id, redirect_uri, code_challenge)." },
        { status: 400 }
      );
    }

    if (String(codeChallengeMethod).toUpperCase() !== "S256") {
      return NextResponse.json(
        { error: "OAuth 2.1 requiere code_challenge_method=S256 (PKCE)." },
        { status: 400 }
      );
    }

    if (!isSafeRedirectUri(redirectUri)) {
      return NextResponse.json({ error: "redirect_uri no permitido." }, { status: 400 });
    }

    // Verify client_id against registered clients (if registered, redirect_uri MUST match!)
    const registeredClient = await prisma.mcpOAuthClient.findUnique({
      where: { clientId: String(clientId) },
    });

    if (!registeredClient) {
      return NextResponse.json(
        { error: "Cliente OAuth no registrado. El cliente MCP debe registrarse primero." },
        { status: 400 }
      );
    }

    if (!registeredClient.redirectUris.includes(redirectUri)) {
      return NextResponse.json(
        { error: "El redirect_uri no coincide con los registrados para este cliente MCP." },
        { status: 400 }
      );
    }

    const adminUser = await prisma.user.findUnique({
      where: { id: parseInt(session.user.id, 10) },
      select: { id: true, role: true },
    });

    if (!adminUser || adminUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Usuario administrador no válido." }, { status: 403 });
    }

    const rawCode = generateSecureToken("qtmcp_code_");
    const codeHash = hashSecret(rawCode);
    const expiresAt = new Date(Date.now() + AUTH_CODE_TTL_SECONDS * 1000);
    const grantedScope = normalizeScopes(scope);

    await prisma.mcpOAuthCode.create({
      data: {
        codeHash,
        clientId: registeredClient.clientId,
        userId: adminUser.id,
        redirectUri,
        scope: grantedScope,
        codeChallenge: String(codeChallenge),
        codeChallengeMethod: "S256",
        resource: resource ? String(resource) : null,
        expiresAt,
      },
    });

    const callbackUrl = new URL(redirectUri);
    callbackUrl.searchParams.set("code", rawCode);
    if (state) callbackUrl.searchParams.set("state", String(state));

    return NextResponse.json({
      success: true,
      redirectUrl: callbackUrl.toString(),
    });
  } catch (err) {
    console.error("[MCP OAuth] Approve error:", err);
    return NextResponse.json(
      { error: "Error interno al generar el código de autorización." },
      { status: 500 }
    );
  }
}
