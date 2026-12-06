import crypto from "crypto";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

export const DEFAULT_MCP_SECRET_SLUG = "enlace-traza-74";
export const MCP_ROUTE_PREFIX = "/api/qt-nucleo-admin";
export const SUPPORTED_SCOPES = ["admin:read", "admin:alerts:sync"];
export const DEFAULT_SCOPE = SUPPORTED_SCOPES.join(" ");

export const ACCESS_TOKEN_TTL_SECONDS = 2 * 60 * 60; // 2 hours
export const REFRESH_TOKEN_TTL_SECONDS = 12 * 60 * 60; // 12 hours (still revoked on admin logout)
export const AUTH_CODE_TTL_SECONDS = 5 * 60; // 5 minutes

export function getMcpSecretSlug() {
  const raw = (process.env.MCP_ADMIN_SECRET_PATH || "").trim();
  if (!raw) return DEFAULT_MCP_SECRET_SLUG;
  const cleaned = raw
    .replace(/^https?:\/\/[^/]+/i, "")
    .replace(/^\/?api\/qt-nucleo-admin\//i, "")
    .replace(/^\/+|\/+$/g, "");
  return cleaned || DEFAULT_MCP_SECRET_SLUG;
}

export function getMcpEndpointPath() {
  return `${MCP_ROUTE_PREFIX}/${getMcpSecretSlug()}`;
}

export function isValidMcpSlug(candidate) {
  if (!candidate || typeof candidate !== "string") return false;
  const expected = getMcpSecretSlug();
  const a = Buffer.from(candidate.trim());
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function getPublicOrigin(req) {
  try {
    const forwardedHost = req.headers.get("x-forwarded-host");
    const forwardedProto = req.headers.get("x-forwarded-proto") || "https";
    if (forwardedHost) {
      return `${forwardedProto}://${forwardedHost.split(",")[0].trim()}`;
    }
    const url = new URL(req.url);
    return url.origin;
  } catch {
    return (process.env.NEXTAUTH_URL || "http://localhost:3000").replace(/\/+$/, "");
  }
}

export function hashSecret(raw) {
  return crypto.createHash("sha256").update(String(raw)).digest("hex");
}

export function generateSecureToken(prefix = "qt_") {
  return `${prefix}${crypto.randomBytes(32).toString("base64url")}`;
}

export function verifyPkceS256(codeVerifier, codeChallenge) {
  if (!codeVerifier || !codeChallenge) return false;
  const computed = crypto
    .createHash("sha256")
    .update(String(codeVerifier))
    .digest("base64url");
  const a = Buffer.from(computed);
  const b = Buffer.from(String(codeChallenge));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function isSafeRedirectUri(uri) {
  if (!uri || typeof uri !== "string") return false;
  try {
    const parsed = new URL(uri);
    const proto = parsed.protocol.toLowerCase();
    if (proto === "https:") return true;
    if (proto === "http:") {
      const host = parsed.hostname.toLowerCase();
      return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
    }
    // Allow RFC 8252 native desktop app custom URI schemes (e.g. cursor://, claude://, vscode://)
    if (/^[a-z][a-z0-9+.-]*:$/.test(proto)) {
      const blocked = new Set(["javascript:", "data:", "vbscript:", "file:", "blob:"]);
      return !blocked.has(proto);
    }
    return false;
  } catch {
    return false;
  }
}

export function normalizeScopes(rawScope) {
  if (!rawScope || typeof rawScope !== "string") return DEFAULT_SCOPE;
  const requested = rawScope
    .split(/\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const allowed = requested.filter((s) => SUPPORTED_SCOPES.includes(s));
  return allowed.length > 0 ? [...new Set(allowed)].join(" ") : DEFAULT_SCOPE;
}

export function buildCorsHeaders(req, { methods = "GET, POST, DELETE, OPTIONS" } = {}) {
  const origin = req?.headers?.get("origin") || "*";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": methods,
    "Access-Control-Allow-Headers":
      "Authorization, Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version",
    "Access-Control-Expose-Headers": "Mcp-Session-Id, WWW-Authenticate",
    ...(origin !== "*" ? { "Access-Control-Allow-Credentials": "true", Vary: "Origin" } : {}),
  };
}

export function buildUnauthorizedHeaders(req) {
  const origin = getPublicOrigin(req);
  const resourceMetadataUrl = `${origin}/.well-known/oauth-protected-resource${getMcpEndpointPath()}`;
  return {
    ...buildCorsHeaders(req),
    "WWW-Authenticate": `Bearer realm="quicktrace-admin-mcp", resource_metadata="${resourceMetadataUrl}", scope="${DEFAULT_SCOPE}"`,
  };
}

/**
 * Validates that the incoming MCP request belongs to an active ADMIN session:
 * 1) OAuth 2.1 Bearer access token issued after any admin logout and not revoked/expired.
 * 2) Active NextAuth ADMIN browser session cookie.
 */
export async function authenticateMcpAdminRequest(req) {
  const authHeader = req.headers.get("authorization") || "";
  if (/^Bearer\s+/i.test(authHeader)) {
    const rawToken = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!rawToken) return { authenticated: false, reason: "empty_bearer" };

    const tokenHash = hashSecret(rawToken);
    const tokenRecord = await prisma.mcpOAuthToken.findUnique({
      where: { accessTokenHash: tokenHash },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
            adminSessionRevokedAt: true,
          },
        },
      },
    });

    if (!tokenRecord || tokenRecord.revokedAt) {
      return { authenticated: false, reason: "token_revoked_or_missing" };
    }

    const now = new Date();
    if (tokenRecord.expiresAt <= now) {
      return { authenticated: false, reason: "token_expired" };
    }

    if (!tokenRecord.user || tokenRecord.user.role !== "ADMIN") {
      return { authenticated: false, reason: "not_admin" };
    }

    // Strict active admin session check: if admin signed out after this token was issued, reject!
    if (
      tokenRecord.user.adminSessionRevokedAt &&
      tokenRecord.createdAt <= tokenRecord.user.adminSessionRevokedAt
    ) {
      await prisma.mcpOAuthToken
        .update({ where: { id: tokenRecord.id }, data: { revokedAt: now } })
        .catch(() => {});
      return { authenticated: false, reason: "admin_session_closed" };
    }

    // Touch lastUsedAt in the background
    prisma.mcpOAuthToken
      .update({ where: { id: tokenRecord.id }, data: { lastUsedAt: now } })
      .catch(() => {});

    return {
      authenticated: true,
      method: "oauth",
      user: tokenRecord.user,
      scope: tokenRecord.scope,
      clientId: tokenRecord.clientId,
    };
  }

  // Fallback: direct active NextAuth ADMIN session cookie
  try {
    const session = await getServerSession(authOptions);
    if (session?.user?.role === "ADMIN" && session.user.id) {
      const dbAdmin = await prisma.user.findUnique({
        where: { id: parseInt(session.user.id, 10) },
        select: { id: true, email: true, name: true, role: true },
      });
      if (dbAdmin && dbAdmin.role === "ADMIN") {
        return {
          authenticated: true,
          method: "session",
          user: dbAdmin,
          scope: DEFAULT_SCOPE,
          clientId: "browser-admin-session",
        };
      }
    }
  } catch (err) {
    console.error("[MCP Auth] Error reading NextAuth session:", err);
  }

  return { authenticated: false, reason: "unauthenticated" };
}
