import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const clientId = (searchParams.get("client_id") || "").trim();
  if (!clientId) {
    return NextResponse.json({ error: "client_id requerido" }, { status: 400 });
  }

  const client = await prisma.mcpOAuthClient.findUnique({
    where: { clientId },
    select: { clientId: true, clientName: true, redirectUris: true },
  });

  if (!client) {
    return NextResponse.json({ error: "Cliente MCP no encontrado" }, { status: 404 });
  }

  return NextResponse.json({ success: true, data: client });
}
