"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  ShieldCheck,
  Copy,
  Check,
  Trash2,
  RefreshCw,
  Loader2,
  Lock,
  Terminal,
  LogOut,
} from "lucide-react";

function fmtDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminMcpPanel() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [revoking, setRevoking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch(`/api/admin/mcp/sessions?t=${Date.now()}`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "No se pudo cargar la configuración MCP.");
      }
      setData(json.data);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const handleCopyUrl = async () => {
    if (!data?.mcpUrl) return;
    try {
      await navigator.clipboard.writeText(data.mcpUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleRevoke = async (tokenId = null) => {
    setRevoking(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      const res = await fetch("/api/admin/mcp/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(tokenId ? { tokenId } : { revokeAll: true }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "No se pudo revocar la sesión MCP.");
      }
      setStatusMsg(
        tokenId
          ? "Conexión MCP revocada correctamente."
          : "Todas las sesiones MCP activas han sido revocadas de inmediato."
      );
      await loadSessions();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setRevoking(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="glass-card" style={{ padding: "3rem", background: "white", textAlign: "center", color: "#64748b" }}>
        <Loader2 size={28} className="animate-spin" style={{ margin: "0 auto 0.75rem auto", color: "var(--corp-green)" }} />
        <div>Cargando panel del servidor MCP...</div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      {/* Header + URL */}
      <section className="glass-card" style={{ padding: "2rem", background: "white" }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: "1rem", marginBottom: "1.25rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <div style={{ width: "44px", height: "44px", borderRadius: "12px", background: "#f0fdf4", border: "1px solid #bbf7d0", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--corp-green)" }}>
              <ShieldCheck size={24} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: "1.25rem", fontWeight: 800, color: "#0f172a" }}>
                Servidor MCP de Administración (OAuth 2.1)
              </h2>
              <p style={{ margin: "0.2rem 0 0 0", fontSize: "0.86rem", color: "#64748b" }}>
                Conecta Claude, ChatGPT, Cursor o Antigravity usando OAuth 2.1 estándar vinculado a tu sesión de administrador.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadSessions}
            disabled={loading}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.4rem",
              padding: "0.5rem 0.9rem",
              borderRadius: "8px",
              border: "1px solid var(--border)",
              background: "#ffffff",
              color: "#334155",
              fontWeight: 600,
              fontSize: "0.82rem",
              cursor: "pointer",
            }}
          >
            <RefreshCw size={14} />
            Actualizar
          </button>
        </div>

        {/* Secret URL box */}
        <div style={{ background: "#f8fafc", border: "1px solid #cbd5e1", borderRadius: "12px", padding: "1rem 1.15rem", marginBottom: "1rem" }}>
          <div style={{ fontSize: "0.78rem", fontWeight: 800, color: "#475569", textTransform: "uppercase", marginBottom: "0.45rem" }}>
            URL del servidor MCP (Streamable HTTP + OAuth 2.1)
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem", alignItems: "center" }}>
            <code
              style={{
                flex: "1 1 280px",
                background: "#0f172a",
                color: "#e2e8f0",
                padding: "0.65rem 0.9rem",
                borderRadius: "8px",
                fontSize: "0.86rem",
                wordBreak: "break-all",
              }}
            >
              {data?.mcpUrl}
            </code>
            <button
              type="button"
              onClick={handleCopyUrl}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.4rem",
                padding: "0.62rem 1rem",
                borderRadius: "8px",
                border: "none",
                background: "var(--corp-green)",
                color: "#ffffff",
                fontWeight: 700,
                fontSize: "0.84rem",
                cursor: "pointer",
              }}
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? "Copiada" : "Copiar URL"}
            </button>
          </div>
          <p style={{ margin: "0.55rem 0 0 0", fontSize: "0.78rem", color: "#64748b", lineHeight: 1.45 }}>
            Puedes personalizar el tramo final de esta ruta definiendo la variable de entorno{" "}
            <code>MCP_ADMIN_SECRET_PATH</code> en Vercel. Cualquier petición con una ruta distinta devuelve <code>404</code>.
          </p>
        </div>

        <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: "10px", padding: "0.8rem 1rem", fontSize: "0.82rem", color: "#1e40af", display: "flex", alignItems: "flex-start", gap: "0.55rem", lineHeight: 1.5 }}>
          <Lock size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
          <div>
            <strong>Seguridad vinculada a tu sesión de administrador:</strong> Al conectar un cliente MCP, abrirá tu navegador para comprobar que tienes la sesión de administrador abierta y pedir confirmación OAuth 2.1 (PKCE S256). Al cerrar sesión en <strong>/admin</strong> o pulsar <em>Revocar todas las sesiones</em>, todos los tokens MCP quedan invalidados al instante.
          </div>
        </div>

        {statusMsg && (
          <div style={{ marginTop: "1rem", padding: "0.75rem 1rem", borderRadius: "10px", background: "#f0fdf4", border: "1px solid #bbf7d0", color: "#166534", fontSize: "0.84rem", fontWeight: 600 }}>
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div style={{ marginTop: "1rem", padding: "0.75rem 1rem", borderRadius: "10px", background: "#fef2f2", border: "1px solid #fecaca", color: "#991b1b", fontSize: "0.84rem", fontWeight: 600 }}>
            {errorMsg}
          </div>
        )}
      </section>

      {/* Active MCP Sessions */}
      <section className="glass-card" style={{ padding: "1.75rem 2rem", background: "white" }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", marginBottom: "1rem" }}>
          <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800, color: "#0f172a" }}>
            Sesiones MCP activas ({data?.activeSessions?.length || 0})
          </h3>

          {(data?.activeSessions?.length || 0) > 0 && (
            <button
              type="button"
              disabled={revoking}
              onClick={() => handleRevoke(null)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.4rem",
                padding: "0.5rem 0.9rem",
                borderRadius: "8px",
                border: "1px solid #fecaca",
                background: "#fef2f2",
                color: "#dc2626",
                fontWeight: 700,
                fontSize: "0.82rem",
                cursor: revoking ? "wait" : "pointer",
              }}
            >
              <LogOut size={14} />
              Revocar todas las sesiones MCP
            </button>
          )}
        </div>

        {!data?.activeSessions || data.activeSessions.length === 0 ? (
          <p style={{ margin: 0, fontSize: "0.86rem", color: "#64748b" }}>
            No hay ningún cliente MCP conectado actualmente.
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
            {data.activeSessions.map((s) => (
              <div
                key={s.id}
                style={{
                  border: "1px solid var(--border)",
                  borderRadius: "10px",
                  padding: "0.75rem 1rem",
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "0.75rem",
                  background: "#f8fafc",
                }}
              >
                <div style={{ fontSize: "0.84rem" }}>
                  <div style={{ fontWeight: 800, color: "#0f172a" }}>{s.clientName || s.clientId}</div>
                  <div style={{ color: "#64748b", fontSize: "0.78rem", marginTop: "0.15rem" }}>
                    Autorizada: {fmtDate(s.createdAt)} · Último uso: {fmtDate(s.lastUsedAt)} · Expira: {fmtDate(s.expiresAt)}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={revoking}
                  onClick={() => handleRevoke(s.id)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.35rem",
                    padding: "0.42rem 0.75rem",
                    borderRadius: "8px",
                    border: "1px solid #fecaca",
                    background: "#ffffff",
                    color: "#dc2626",
                    fontWeight: 700,
                    fontSize: "0.78rem",
                    cursor: "pointer",
                  }}
                >
                  <Trash2 size={13} />
                  Revocar
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Available Tools Reference */}
      <section className="glass-card" style={{ padding: "1.75rem 2rem", background: "white" }}>
        <h3 style={{ margin: "0 0 1rem 0", fontSize: "1.05rem", fontWeight: 800, color: "#0f172a", display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <Terminal size={18} style={{ color: "var(--corp-green)" }} />
          Herramientas expuestas ({data?.tools?.length || 0})
        </h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "0.75rem" }}>
          {(data?.tools || []).map((tool) => (
            <div
              key={tool.name}
              style={{
                border: "1px solid var(--border)",
                borderRadius: "10px",
                padding: "0.75rem 0.9rem",
                background: "#f8fafc",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", marginBottom: "0.3rem" }}>
                <code style={{ fontWeight: 800, fontSize: "0.82rem", color: "#0f172a" }}>{tool.name}</code>
                <span
                  style={{
                    fontSize: "0.68rem",
                    fontWeight: 700,
                    padding: "0.12rem 0.45rem",
                    borderRadius: "999px",
                    background: tool.readOnly ? "#e0f2fe" : "#fef3c7",
                    color: tool.readOnly ? "#0369a1" : "#92400e",
                  }}
                >
                  {tool.readOnly ? "Solo lectura" : "Acción"}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: "0.78rem", color: "#475569", lineHeight: 1.45 }}>
                {tool.description}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
