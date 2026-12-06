import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getMcpEndpointPath, getPublicOrigin } from "@/lib/mcp/oauth";
import { ADMIN_MCP_TOOLS } from "@/lib/mcp/adminTools";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  try {
    const userId = parseInt(session.user.id, 10);
    const now = new Date();
    const origin = getPublicOrigin(req);
    const mcpPath = getMcpEndpointPath();

    const [adminUser, tokens] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { adminSessionRevokedAt: true },
      }),
      prisma.mcpOAuthToken.findMany({
        where: {
          userId,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        select: {
          id: true,
          clientId: true,
          clientName: true,
          scope: true,
          createdAt: true,
          lastUsedAt: true,
          expiresAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
    ]);

    const activeSessions = tokens.filter(
      (tok) =>
        !adminUser?.adminSessionRevokedAt ||
        tok.createdAt > adminUser.adminSessionRevokedAt
    );

    return NextResponse.json({
      success: true,
      data: {
        mcpUrl: `${origin}${mcpPath}`,
        mcpPath,
        isCustomEnvPath: Boolean((process.env.MCP_ADMIN_SECRET_PATH || "").trim()),
        activeSessions,
        tools: ADMIN_MCP_TOOLS.map((t) => ({
          name: t.name,
          description: t.description,
          readOnly: Boolean(t.annotations?.readOnlyHint),
        })),
      },
    });
  } catch (err) {
    console.error("Error GET /api/admin/mcp/sessions:", err);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  try {
    const userId = parseInt(session.user.id, 10);
    const body = await req.json().catch(() => ({}));
    const now = new Date();

    if (body?.tokenId) {
      const tokenId = parseInt(body.tokenId, 10);
      await prisma.mcpOAuthToken.updateMany({
        where: { id: tokenId, userId, revokedAt: null },
        data: { revokedAt: now },
      });
      return NextResponse.json({ success: true, revokedSingle: tokenId });
    }

    // Revoke all active MCP sessions for this admin and bump adminSessionRevokedAt
    await Promise.all([
      prisma.user.update({
        where: { id: userId },
        data: { adminSessionRevokedAt: now },
      }),
      prisma.mcpOAuthToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);

    return NextResponse.json({ success: true, revokedAll: true });
  } catch (err) {
    console.error("Error POST /api/admin/mcp/sessions:", err);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
