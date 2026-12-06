"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import {
  ShieldCheck,
  ShieldAlert,
  Loader2,
  CheckCircle2,
  XCircle,
  Lock,
  LogOut,
} from "lucide-react";

function AdminAuthorizeContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { data: session, status } = useSession();

  const clientId = searchParams.get("client_id") || "";
  const redirectUri = searchParams.get("redirect_uri") || "";
  const responseType = searchParams.get("response_type") || "code";
  const state = searchParams.get("state") || "";
  const codeChallenge = searchParams.get("code_challenge") || "";
  const codeChallengeMethod = searchParams.get("code_challenge_method") || "S256";
  const scope = searchParams.get("scope") || "admin:read admin:alerts:sync";
  const resource = searchParams.get("resource") || "";

  const [clientInfo, setClientInfo] = useState(null);
  const [loadingClient, setLoadingClient] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (status === "unauthenticated") {
      const currentUrl = `/oauth/admin-authorize?${searchParams.toString()}`;
      router.replace(`/login?callbackUrl=${encodeURIComponent(currentUrl)}`);
    }
  }, [status, searchParams, router]);

  useEffect(() => {
    if (status === "authenticated" && session?.user?.role === "ADMIN" && clientId) {
      setLoadingClient(true);
      setErrorMsg("");
      fetch(`/api/qt-admin-oauth/client-info?client_id=${encodeURIComponent(clientId)}`)
        .then(async (res) => {
          const json = await res.json();
          if (!res.ok || !json.success) {
            throw new Error(json.error || "Cliente MCP no registrado.");
          }
          setClientInfo(json.data);
        })
        .catch((err) => setErrorMsg(err.message))
        .finally(() => setLoadingClient(false));
    }
  }, [status, session, clientId]);

  const handleApprove = async () => {
    setSubmitting(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/qt-admin-oauth/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: clientId,
          redirect_uri: redirectUri,
          state,
          code_challenge: codeChallenge,
          code_challenge_method: codeChallengeMethod,
          scope,
          resource,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.redirectUrl) {
        throw new Error(json.error || "No se pudo autorizar el cliente MCP.");
      }
      window.location.href = json.redirectUrl;
    } catch (err) {
      setErrorMsg(err.message);
      setSubmitting(false);
    }
  };

  const handleDeny = () => {
    if (redirectUri) {
      try {
        const url = new URL(redirectUri);
        url.searchParams.set("error", "access_denied");
        if (state) url.searchParams.set("state", state);
        window.location.href = url.toString();
        return;
      } catch {
        // ignore invalid redirectUri
      }
    }
    router.push("/admin");
  };

  if (status === "loading" || status === "unauthenticated") {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f8fafc" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.75rem", color: "#475569" }}>
          <Loader2 size={28} className="animate-spin" style={{ color: "var(--corp-green, #426216)" }} />
          <span>Verificando sesión de administrador...</span>
        </div>
      </div>
    );
  }

  if (session?.user?.role !== "ADMIN") {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f8fafc", padding: "1.5rem" }}>
        <div style={{ maxWidth: "460px", width: "100%", background: "#ffffff", borderRadius: "16px", border: "1px solid #fecaca", padding: "2rem", textAlign: "center", boxShadow: "0 10px 30px rgba(0,0,0,0.06)" }}>
          <ShieldAlert size={44} style={{ color: "#dc2626", margin: "0 auto 1rem auto" }} />
          <h1 style={{ margin: "0 0 0.5rem 0", fontSize: "1.25rem", fontWeight: 800, color: "#0f172a" }}>
            Acceso exclusivo para administradores
          </h1>
          <p style={{ margin: "0 0 1.25rem 0", fontSize: "0.9rem", color: "#475569", lineHeight: 1.5 }}>
            Has iniciado sesión como <strong>{session?.user?.email}</strong> ({session?.user?.role}), pero este servidor MCP solo puede autorizarse con una sesión de <strong>Administrador</strong> abierta.
          </p>
          <button
            type="button"
            onClick={() =>
              signOut({
                callbackUrl: `/login?callbackUrl=${encodeURIComponent(
                  `/oauth/admin-authorize?${searchParams.toString()}`
                )}`,
              })
            }
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.5rem",
              padding: "0.65rem 1.2rem",
              borderRadius: "10px",
              border: "none",
              background: "#dc2626",
              color: "#ffffff",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <LogOut size={16} />
            Cerrar sesión e iniciar como Administrador
          </button>
        </div>
      </div>
    );
  }

  const invalidParams =
    responseType !== "code" || !clientId || !redirectUri || !codeChallenge;

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f8fafc", padding: "1.5rem" }}>
      <div style={{ maxWidth: "500px", width: "100%", background: "#ffffff", borderRadius: "18px", border: "1px solid #e2e8f0", padding: "2rem", boxShadow: "0 15px 35px rgba(15,23,42,0.08)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1rem" }}>
          <div style={{ width: "44px", height: "44px", borderRadius: "12px", background: "#f0fdf4", border: "1px solid #bbf7d0", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--corp-green, #426216)" }}>
            <ShieldCheck size={24} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 800, color: "#0f172a" }}>
              Autorizar acceso MCP Administrador
            </h1>
            <p style={{ margin: "0.15rem 0 0 0", fontSize: "0.82rem", color: "#64748b" }}>
              QuickTrace · OAuth 2.1 (PKCE S256)
            </p>
          </div>
        </div>

        <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "0.9rem 1rem", marginBottom: "1rem", fontSize: "0.86rem", color: "#334155" }}>
          <div style={{ marginBottom: "0.45rem" }}>
            <span style={{ color: "#64748b" }}>Aplicación solicitante:</span>{" "}
            <strong>
              {loadingClient ? "Cargando..." : clientInfo?.clientName || clientId || "Desconocida"}
            </strong>
          </div>
          <div style={{ marginBottom: "0.45rem" }}>
            <span style={{ color: "#64748b" }}>Sesión de administrador:</span>{" "}
            <strong>{session?.user?.email}</strong>
          </div>
          <div>
            <span style={{ color: "#64748b" }}>Permisos solicitados:</span>
            <ul style={{ margin: "0.35rem 0 0 1.2rem", padding: 0, lineHeight: 1.5 }}>
              <li>Lectura completa de administración (clientes, planes, recetas, elaboraciones, entradas, afiliados y alertas sanitarias)</li>
              <li>Sincronización bajo demanda de alertas sanitarias (AESAN / RASFF)</li>
            </ul>
          </div>
        </div>

        <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: "10px", padding: "0.75rem 0.9rem", marginBottom: "1.15rem", fontSize: "0.8rem", color: "#1e40af", display: "flex", alignItems: "flex-start", gap: "0.5rem", lineHeight: 1.45 }}>
          <Lock size={15} style={{ flexShrink: 0, marginTop: "2px" }} />
          <span>
            Esta conexión queda vinculada a tu sesión de administrador. Al cerrar sesión en <strong>/admin</strong> o revocar accesos desde el panel, el token MCP dejará de funcionar de inmediato.
          </span>
        </div>

        {(invalidParams || errorMsg) && (
          <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "10px", padding: "0.75rem 0.9rem", marginBottom: "1rem", fontSize: "0.84rem", color: "#991b1b", fontWeight: 600 }}>
            {errorMsg || "Parámetros OAuth 2.1 incompletos o no válidos (se requiere response_type=code, client_id, redirect_uri y code_challenge S256)."}
          </div>
        )}

        <div style={{ display: "flex", gap: "0.65rem", justifyContent: "flex-end" }}>
          <button
            type="button"
            onClick={handleDeny}
            disabled={submitting}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.4rem",
              padding: "0.65rem 1.05rem",
              borderRadius: "10px",
              border: "1px solid #cbd5e1",
              background: "#ffffff",
              color: "#334155",
              fontWeight: 700,
              fontSize: "0.88rem",
              cursor: "pointer",
            }}
          >
            <XCircle size={16} />
            Cancelar
          </button>

          <button
            type="button"
            onClick={handleApprove}
            disabled={submitting || loadingClient || invalidParams || !clientInfo}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.45rem",
              padding: "0.65rem 1.2rem",
              borderRadius: "10px",
              border: "none",
              background:
                submitting || loadingClient || invalidParams || !clientInfo
                  ? "#94a3b8"
                  : "var(--corp-green, #426216)",
              color: "#ffffff",
              fontWeight: 700,
              fontSize: "0.88rem",
              cursor:
                submitting || loadingClient || invalidParams || !clientInfo
                  ? "not-allowed"
                  : "pointer",
            }}
          >
            {submitting ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
            {submitting ? "Autorizando..." : "Autorizar conexión MCP"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminAuthorizePage() {
  return (
    <Suspense
      fallback={
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f8fafc" }}>
          <Loader2 size={28} className="animate-spin" style={{ color: "#426216" }} />
        </div>
      }
    >
      <AdminAuthorizeContent />
    </Suspense>
  );
}
