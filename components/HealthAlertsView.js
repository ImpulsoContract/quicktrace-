"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  ShieldAlert,
  Search,
  ExternalLink,
  CheckCircle2,
  Circle,
  RefreshCw,
  AlertTriangle,
  AlertCircle,
  Info,
  Calendar,
  Globe,
  Tag,
  Package,
  Filter,
  Loader2,
  X,
  ChevronLeft,
  ChevronRight,
  Clock,
  Sparkles,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nContext";

const SEVERITY_STYLES = {
  Alta: {
    bg: "#fef2f2",
    border: "#fecaca",
    accent: "#dc2626",
    text: "#991b1b",
    badgeBg: "#fee2e2",
    Icon: AlertTriangle,
  },
  Media: {
    bg: "#fffbeb",
    border: "#fde68a",
    accent: "#d97706",
    text: "#92400e",
    badgeBg: "#fef3c7",
    Icon: AlertCircle,
  },
  Baja: {
    bg: "#f8fafc",
    border: "#cbd5e1",
    accent: "#64748b",
    text: "#334155",
    badgeBg: "#e2e8f0",
    Icon: Info,
  },
};

const SOURCE_STYLES = {
  AESAN: {
    bg: "#eff6ff",
    border: "#bfdbfe",
    text: "#1d4ed8",
  },
  RASFF: {
    bg: "#eef2ff",
    border: "#c7d2fe",
    text: "#4338ca",
  },
};

function formatDate(isoString, withTime = false) {
  if (!isoString) return "—";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "—";
  const opts = withTime
    ? { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }
    : { day: "2-digit", month: "2-digit", year: "numeric" };
  return d.toLocaleString("es-ES", opts);
}

export default function HealthAlertsView({ userRole }) {
  const { t } = useI18n();

  const [alerts, setAlerts] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    reviewed: 0,
    unreviewed: 0,
    highUnreviewed: 0,
    bySeverity: { Alta: 0, Media: 0, Baja: 0 },
    bySource: { AESAN: 0, RASFF: 0 },
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });
  const [lastSync, setLastSync] = useState(null);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [reviewedFilter, setReviewedFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [togglingId, setTogglingId] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [feedbackMsg, setFeedbackMsg] = useState("");

  // Debounce text search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchAlerts = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", "20");
      if (severityFilter) params.set("severity", severityFilter);
      if (sourceFilter) params.set("source", sourceFilter);
      if (reviewedFilter && reviewedFilter !== "all") params.set("reviewed", reviewedFilter);
      if (debouncedSearch) params.set("search", debouncedSearch);
      params.set("t", String(Date.now()));

      const res = await fetch(`/api/client/health-alerts?${params.toString()}`);
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.error || "Error al cargar las alertas sanitarias.");
      }

      setAlerts(json.data || []);
      if (json.pagination) setPagination(json.pagination);
      if (json.stats) setStats(json.stats);
      setLastSync(json.lastSync || null);
    } catch (err) {
      console.error("Error fetching health alerts:", err);
      setErrorMsg(err.message || "Error al cargar las alertas sanitarias.");
    } finally {
      setLoading(false);
    }
  }, [page, severityFilter, sourceFilter, reviewedFilter, debouncedSearch]);

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  const handleToggleReviewed = async (alert) => {
    setTogglingId(alert.id);
    setErrorMsg("");
    const nextReviewed = !alert.isReviewed;

    try {
      const res = await fetch(`/api/client/health-alerts/${alert.id}/review`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewed: nextReviewed }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "No se pudo actualizar el estado de revisión.");
      }

      const updated = json.data;
      setAlerts((prev) =>
        prev.map((item) =>
          item.id === alert.id
            ? {
                ...item,
                isReviewed: updated.isReviewed,
                reviewedAt: updated.reviewedAt,
                reviewedByName: updated.reviewedByName,
              }
            : item
        )
      );

      setStats((prev) => {
        const delta = nextReviewed ? 1 : -1;
        const highDelta = alert.severity === "Alta" ? (nextReviewed ? -1 : 1) : 0;
        return {
          ...prev,
          reviewed: Math.max(0, prev.reviewed + delta),
          unreviewed: Math.max(0, prev.unreviewed - delta),
          highUnreviewed: Math.max(0, prev.highUnreviewed + highDelta),
        };
      });
    } catch (err) {
      setErrorMsg(err.message || "Error al actualizar la revisión.");
    } finally {
      setTogglingId(null);
    }
  };

  const handleManualSync = async () => {
    setSyncing(true);
    setErrorMsg("");
    setFeedbackMsg("");
    try {
      const res = await fetch("/api/client/health-alerts/sync", { method: "POST" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "No se pudo sincronizar las alertas.");
      }
      const created = json.data?.createdCount ?? 0;
      const duplicates = json.data?.skippedDuplicates ?? 0;
      setFeedbackMsg(
        (
          t("health_alerts.sync_success") ||
          "Sincronización completada: {created} alerta(s) nueva(s) incorporada(s), {duplicates} duplicada(s) omitida(s)."
        )
          .replace("{created}", String(created))
          .replace("{duplicates}", String(duplicates))
      );
      await fetchAlerts();
    } catch (err) {
      setErrorMsg(err.message || "Error al sincronizar alertas sanitarias.");
    } finally {
      setSyncing(false);
    }
  };

  const resetFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setSeverityFilter("");
    setSourceFilter("");
    setReviewedFilter("all");
    setPage(1);
  };

  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    Boolean(severityFilter) ||
    Boolean(sourceFilter) ||
    reviewedFilter !== "all";

  const getSeverityLabel = (sev) => {
    if (sev === "Alta") return t("health_alerts.severity_high") || "Alta";
    if (sev === "Media") return t("health_alerts.severity_medium") || "Media";
    return t("health_alerts.severity_low") || "Baja";
  };

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      {/* Header */}
      <div
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          borderRadius: "16px",
          padding: "1.5rem",
          boxShadow: "var(--shadow-sm)",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "1rem",
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-start", gap: "0.9rem", flex: "1 1 320px" }}>
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "12px",
              background: "#fef2f2",
              border: "1px solid #fecaca",
              color: "#dc2626",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <ShieldAlert size={24} />
          </div>
          <div>
            <h2
              style={{
                margin: 0,
                fontSize: "1.35rem",
                fontWeight: 800,
                color: "var(--text-main)",
                letterSpacing: "-0.01em",
              }}
            >
              {t("health_alerts.title") || "Alertas sanitarias"}
            </h2>
            <p
              style={{
                margin: "0.25rem 0 0 0",
                fontSize: "0.9rem",
                color: "var(--text-muted)",
                lineHeight: 1.45,
              }}
            >
              {t("health_alerts.subtitle") ||
                "Seguimiento diario automatizado de alertas alimentarias oficiales de AESAN y RASFF, resumidas y clasificadas por gravedad con IA."}
            </p>
            {lastSync && (
              <div
                style={{
                  marginTop: "0.5rem",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.4rem",
                  fontSize: "0.78rem",
                  color: "var(--text-muted)",
                  background: "var(--bg-main, #f8fafc)",
                  padding: "0.25rem 0.65rem",
                  borderRadius: "999px",
                  border: "1px solid var(--border)",
                }}
              >
                <Clock size={13} />
                <span>
                  {t("health_alerts.last_sync") || "Última actualización"}:{" "}
                  <strong>{formatDate(lastSync.finishedAt || lastSync.startedAt, true)}</strong>
                </span>
              </div>
            )}
          </div>
        </div>

        {(userRole === "CLIENT" || userRole === "ADMIN") && (
          <button
            type="button"
            onClick={handleManualSync}
            disabled={syncing}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.5rem",
              padding: "0.65rem 1.15rem",
              borderRadius: "10px",
              border: "1px solid var(--corp-green)",
              background: syncing ? "#e2e8f0" : "var(--corp-green)",
              color: syncing ? "#475569" : "#ffffff",
              fontWeight: 700,
              fontSize: "0.88rem",
              cursor: syncing ? "not-allowed" : "pointer",
              transition: "all 0.15s ease",
              whiteSpace: "nowrap",
            }}
          >
            {syncing ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
            {syncing
              ? t("health_alerts.syncing") || "Sincronizando..."
              : t("health_alerts.sync_now") || "Actualizar alertas"}
          </button>
        )}
      </div>

      {/* Feedback / Error banners */}
      {feedbackMsg && (
        <div
          style={{
            padding: "0.85rem 1rem",
            borderRadius: "12px",
            background: "#f0fdf4",
            border: "1px solid #bbf7d0",
            color: "#166534",
            fontSize: "0.88rem",
            fontWeight: 600,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "0.75rem",
          }}
        >
          <span>{feedbackMsg}</span>
          <button
            type="button"
            onClick={() => setFeedbackMsg("")}
            style={{ background: "none", border: "none", color: "#166534", cursor: "pointer", padding: 2 }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          style={{
            padding: "0.85rem 1rem",
            borderRadius: "12px",
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#991b1b",
            fontSize: "0.88rem",
            fontWeight: 600,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "0.75rem",
          }}
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg("")}
            style={{ background: "none", border: "none", color: "#991b1b", cursor: "pointer", padding: 2 }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: "0.9rem",
        }}
      >
        <div
          onClick={() => {
            setSeverityFilter("");
            setSourceFilter("");
            setReviewedFilter("all");
            setPage(1);
          }}
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: "14px",
            padding: "1rem 1.15rem",
            cursor: "pointer",
          }}
        >
          <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>
            {t("health_alerts.kpi_total") || "Total alertas"}
          </div>
          <div style={{ fontSize: "1.65rem", fontWeight: 800, color: "var(--text-main)", marginTop: "0.2rem" }}>
            {stats.total}
          </div>
          <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", marginTop: "0.15rem" }}>
            AESAN: {stats.bySource?.AESAN || 0} · RASFF: {stats.bySource?.RASFF || 0}
          </div>
        </div>

        <div
          onClick={() => {
            setReviewedFilter("unreviewed");
            setSeverityFilter("");
            setPage(1);
          }}
          style={{
            background: "var(--bg-surface)",
            border: reviewedFilter === "unreviewed" ? "2px solid var(--corp-green)" : "1px solid var(--border)",
            borderRadius: "14px",
            padding: "1rem 1.15rem",
            cursor: "pointer",
          }}
        >
          <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>
            {t("health_alerts.kpi_pending") || "Pendientes de revisar"}
          </div>
          <div style={{ fontSize: "1.65rem", fontWeight: 800, color: "#0f172a", marginTop: "0.2rem" }}>
            {stats.unreviewed}
          </div>
          <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", marginTop: "0.15rem" }}>
            {t("health_alerts.kpi_reviewed_count") || "Revisadas"}: {stats.reviewed}
          </div>
        </div>

        <div
          onClick={() => {
            setSeverityFilter("Alta");
            setReviewedFilter("unreviewed");
            setPage(1);
          }}
          style={{
            background: stats.highUnreviewed > 0 ? "#fef2f2" : "var(--bg-surface)",
            border: severityFilter === "Alta" ? "2px solid #dc2626" : "1px solid #fecaca",
            borderRadius: "14px",
            padding: "1rem 1.15rem",
            cursor: "pointer",
          }}
        >
          <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "#991b1b", textTransform: "uppercase" }}>
            {t("health_alerts.kpi_high_pending") || "Gravedad Alta pendientes"}
          </div>
          <div style={{ fontSize: "1.65rem", fontWeight: 800, color: "#dc2626", marginTop: "0.2rem" }}>
            {stats.highUnreviewed}
          </div>
          <div style={{ fontSize: "0.76rem", color: "#991b1b", marginTop: "0.15rem" }}>
            {t("health_alerts.kpi_total_high") || "Total gravedad Alta"}: {stats.bySeverity?.Alta || 0}
          </div>
        </div>

        <div
          onClick={() => {
            setSeverityFilter("Media");
            setPage(1);
          }}
          style={{
            background: "var(--bg-surface)",
            border: severityFilter === "Media" ? "2px solid #d97706" : "1px solid var(--border)",
            borderRadius: "14px",
            padding: "1rem 1.15rem",
            cursor: "pointer",
          }}
        >
          <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "#92400e", textTransform: "uppercase" }}>
            {t("health_alerts.kpi_medium_low") || "Media / Baja"}
          </div>
          <div style={{ fontSize: "1.65rem", fontWeight: 800, color: "#b45309", marginTop: "0.2rem" }}>
            {stats.bySeverity?.Media || 0}{" "}
            <span style={{ fontSize: "1rem", color: "#64748b", fontWeight: 700 }}>
              / {stats.bySeverity?.Baja || 0}
            </span>
          </div>
          <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", marginTop: "0.15rem" }}>
            {t("health_alerts.kpi_preventive") || "Avisos preventivos e informativos"}
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          borderRadius: "14px",
          padding: "1rem 1.15rem",
          display: "flex",
          flexWrap: "wrap",
          gap: "0.75rem",
          alignItems: "center",
        }}
      >
        {/* Text search */}
        <div style={{ position: "relative", flex: "1 1 260px", minWidth: "220px" }}>
          <Search
            size={16}
            style={{
              position: "absolute",
              left: "0.75rem",
              top: "50%",
              transform: "translateY(-50%)",
              color: "var(--text-muted)",
              pointerEvents: "none",
            }}
          />
          <input
            type="text"
            className="input-field"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={
              t("health_alerts.search_placeholder") ||
              "Buscar producto, peligro, lote, referencia o país..."
            }
            style={{ paddingLeft: "2.25rem", paddingRight: searchInput ? "2rem" : "0.75rem", width: "100%" }}
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput("")}
              style={{
                position: "absolute",
                right: "0.55rem",
                top: "50%",
                transform: "translateY(-50%)",
                background: "none",
                border: "none",
                color: "var(--text-muted)",
                cursor: "pointer",
                padding: 2,
              }}
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Severity filter */}
        <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
          <Filter size={15} style={{ color: "var(--text-muted)" }} />
          <select
            className="input-field"
            value={severityFilter}
            onChange={(e) => {
              setSeverityFilter(e.target.value);
              setPage(1);
            }}
            style={{ minWidth: "155px" }}
          >
            <option value="">{t("health_alerts.filter_all_severities") || "Todas las gravedades"}</option>
            <option value="Alta">{t("health_alerts.severity_high") || "Alta"}</option>
            <option value="Media">{t("health_alerts.severity_medium") || "Media"}</option>
            <option value="Baja">{t("health_alerts.severity_low") || "Baja"}</option>
          </select>
        </div>

        {/* Source filter */}
        <select
          className="input-field"
          value={sourceFilter}
          onChange={(e) => {
            setSourceFilter(e.target.value);
            setPage(1);
          }}
          style={{ minWidth: "145px" }}
        >
          <option value="">{t("health_alerts.filter_all_sources") || "Todas las fuentes"}</option>
          <option value="AESAN">AESAN</option>
          <option value="RASFF">RASFF</option>
        </select>

        {/* Review status filter */}
        <select
          className="input-field"
          value={reviewedFilter}
          onChange={(e) => {
            setReviewedFilter(e.target.value);
            setPage(1);
          }}
          style={{ minWidth: "165px" }}
        >
          <option value="all">{t("health_alerts.filter_all_status") || "Todos los estados"}</option>
          <option value="unreviewed">{t("health_alerts.filter_unreviewed") || "Pendientes de revisar"}</option>
          <option value="reviewed">{t("health_alerts.filter_reviewed") || "Revisadas"}</option>
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            style={{
              background: "none",
              border: "1px solid var(--border)",
              borderRadius: "8px",
              padding: "0.55rem 0.85rem",
              fontSize: "0.82rem",
              fontWeight: 600,
              color: "var(--text-muted)",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "0.3rem",
            }}
          >
            <X size={14} />
            {t("health_alerts.clear_filters") || "Limpiar"}
          </button>
        )}
      </div>

      {/* Alert List */}
      {loading ? (
        <div
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: "16px",
            padding: "3rem 1.5rem",
            textAlign: "center",
            color: "var(--text-muted)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "0.75rem",
          }}
        >
          <Loader2 size={28} className="animate-spin" style={{ color: "var(--corp-green)" }} />
          <span>{t("health_alerts.loading") || "Cargando alertas sanitarias..."}</span>
        </div>
      ) : alerts.length === 0 ? (
        <div
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: "16px",
            padding: "3rem 1.5rem",
            textAlign: "center",
            color: "var(--text-muted)",
          }}
        >
          <ShieldAlert size={36} style={{ margin: "0 auto 0.75rem auto", opacity: 0.45 }} />
          <div style={{ fontWeight: 700, fontSize: "1rem", color: "var(--text-main)" }}>
            {hasActiveFilters
              ? t("health_alerts.empty_filtered") || "No se encontraron alertas con los filtros seleccionados."
              : t("health_alerts.empty_all") || "Todavía no hay alertas sanitarias registradas."}
          </div>
          {!hasActiveFilters && (userRole === "CLIENT" || userRole === "ADMIN") && (
            <p style={{ fontSize: "0.86rem", marginTop: "0.4rem" }}>
              {t("health_alerts.empty_hint") ||
                "Puedes esperar a la actualización automática diaria de las 06:00 o pulsar en «Actualizar alertas» para cargar las más recientes ahora."}
            </p>
          )}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.95rem" }}>
          {alerts.map((alert) => {
            const sevStyle = SEVERITY_STYLES[alert.severity] || SEVERITY_STYLES.Baja;
            const srcStyle = SOURCE_STYLES[alert.source] || SOURCE_STYLES.AESAN;
            const SevIcon = sevStyle.Icon;

            return (
              <article
                key={alert.id}
                style={{
                  background: alert.isReviewed ? "#fafafa" : "var(--bg-surface)",
                  border: `1px solid ${alert.isReviewed ? "var(--border)" : sevStyle.border}`,
                  borderLeft: `5px solid ${alert.isReviewed ? "#94a3b8" : sevStyle.accent}`,
                  borderRadius: "14px",
                  padding: "1.2rem 1.35rem",
                  boxShadow: alert.isReviewed ? "none" : "var(--shadow-sm)",
                  opacity: alert.isReviewed ? 0.88 : 1,
                  transition: "all 0.15s ease",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.85rem",
                }}
              >
                {/* Top badges row */}
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "0.5rem",
                  }}
                >
                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.45rem" }}>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.3rem",
                        padding: "0.24rem 0.65rem",
                        borderRadius: "999px",
                        fontSize: "0.76rem",
                        fontWeight: 800,
                        background: sevStyle.badgeBg,
                        color: sevStyle.text,
                        border: `1px solid ${sevStyle.border}`,
                      }}
                    >
                      <SevIcon size={13} />
                      {t("health_alerts.severity_prefix") || "Gravedad"}: {getSeverityLabel(alert.severity)}
                    </span>

                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        padding: "0.24rem 0.6rem",
                        borderRadius: "999px",
                        fontSize: "0.74rem",
                        fontWeight: 800,
                        background: srcStyle.bg,
                        color: srcStyle.text,
                        border: `1px solid ${srcStyle.border}`,
                      }}
                    >
                      {alert.source}
                    </span>

                    <span
                      style={{
                        fontSize: "0.76rem",
                        fontWeight: 700,
                        color: "var(--text-muted)",
                        fontFamily: "monospace",
                        background: "#f1f5f9",
                        padding: "0.2rem 0.5rem",
                        borderRadius: "6px",
                      }}
                    >
                      {alert.reference}
                    </span>

                    {alert.isReviewed && (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.3rem",
                          padding: "0.22rem 0.6rem",
                          borderRadius: "999px",
                          fontSize: "0.74rem",
                          fontWeight: 700,
                          background: "#dcfce7",
                          color: "#166534",
                        }}
                      >
                        <CheckCircle2 size={13} />
                        {t("health_alerts.status_reviewed") || "Revisada"}
                      </span>
                    )}
                  </div>

                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      gap: "0.75rem",
                      fontSize: "0.78rem",
                      color: "var(--text-muted)",
                    }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                      <Calendar size={13} />
                      {t("health_alerts.published_label") || "Publicación"}: <strong>{formatDate(alert.publishedAt)}</strong>
                    </span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                      <Clock size={13} />
                      {t("health_alerts.captured_label") || "Captura"}: {formatDate(alert.capturedAt)}
                    </span>
                  </div>
                </div>

                {/* Title & Product */}
                <div>
                  <h3
                    style={{
                      margin: 0,
                      fontSize: "1.06rem",
                      fontWeight: 800,
                      color: "var(--text-main)",
                      lineHeight: 1.35,
                    }}
                  >
                    {alert.title}
                  </h3>
                  {alert.product && (
                    <div
                      style={{
                        marginTop: "0.3rem",
                        fontSize: "0.86rem",
                        color: "var(--text-main)",
                        display: "flex",
                        alignItems: "baseline",
                        gap: "0.35rem",
                      }}
                    >
                      <strong style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>
                        {t("health_alerts.product_label") || "Producto"}:
                      </strong>
                      <span>{alert.product}</span>
                    </div>
                  )}
                </div>

                {/* Structured Metadata Pills */}
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                  {alert.productCategory && (
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.35rem",
                        fontSize: "0.8rem",
                        background: "#f8fafc",
                        border: "1px solid var(--border)",
                        borderRadius: "8px",
                        padding: "0.3rem 0.6rem",
                        color: "var(--text-main)",
                      }}
                    >
                      <Tag size={13} style={{ color: "var(--text-muted)" }} />
                      <strong style={{ color: "var(--text-muted)" }}>
                        {t("health_alerts.category_label") || "Categoría"}:
                      </strong>{" "}
                      {alert.productCategory}
                    </span>
                  )}

                  {alert.hazard && (
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.35rem",
                        fontSize: "0.8rem",
                        background: "#fff7ed",
                        border: "1px solid #fed7aa",
                        borderRadius: "8px",
                        padding: "0.3rem 0.6rem",
                        color: "#9a3412",
                      }}
                    >
                      <AlertTriangle size={13} />
                      <strong>{t("health_alerts.hazard_label") || "Peligro"}:</strong> {alert.hazard}
                    </span>
                  )}

                  {alert.originCountry && (
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.35rem",
                        fontSize: "0.8rem",
                        background: "#f8fafc",
                        border: "1px solid var(--border)",
                        borderRadius: "8px",
                        padding: "0.3rem 0.6rem",
                        color: "var(--text-main)",
                      }}
                    >
                      <Globe size={13} style={{ color: "var(--text-muted)" }} />
                      <strong style={{ color: "var(--text-muted)" }}>
                        {t("health_alerts.origin_label") || "Origen"}:
                      </strong>{" "}
                      {alert.originCountry}
                    </span>
                  )}
                </div>

                {/* Lot Info if present */}
                {alert.lotInfo && (
                  <div
                    style={{
                      background: "#f8fafc",
                      border: "1px dashed #cbd5e1",
                      borderRadius: "10px",
                      padding: "0.65rem 0.85rem",
                      fontSize: "0.84rem",
                      color: "var(--text-main)",
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "0.5rem",
                    }}
                  >
                    <Package size={15} style={{ color: "var(--corp-green)", marginTop: "2px", flexShrink: 0 }} />
                    <div>
                      <strong>{t("health_alerts.lot_info_label") || "Lotes / fechas afectadas"}: </strong>
                      <span>{alert.lotInfo}</span>
                    </div>
                  </div>
                )}

                {/* Gemini Summary & Severity Reason */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                    gap: "0.75rem",
                  }}
                >
                  <div
                    style={{
                      background: "#f8fafc",
                      border: "1px solid var(--border)",
                      borderRadius: "10px",
                      padding: "0.8rem 0.95rem",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "0.35rem",
                        fontSize: "0.75rem",
                        fontWeight: 800,
                        textTransform: "uppercase",
                        color: "var(--text-muted)",
                        marginBottom: "0.35rem",
                      }}
                    >
                      <Sparkles size={13} style={{ color: "var(--corp-green)" }} />
                      {t("health_alerts.summary_label") || "Resumen"}
                    </div>
                    <p
                      style={{
                        margin: 0,
                        fontSize: "0.88rem",
                        color: "var(--text-main)",
                        lineHeight: 1.5,
                      }}
                    >
                      {alert.summary}
                    </p>
                  </div>

                  <div
                    style={{
                      background: sevStyle.bg,
                      border: `1px solid ${sevStyle.border}`,
                      borderRadius: "10px",
                      padding: "0.8rem 0.95rem",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "0.35rem",
                        fontSize: "0.75rem",
                        fontWeight: 800,
                        textTransform: "uppercase",
                        color: sevStyle.text,
                        marginBottom: "0.35rem",
                      }}
                    >
                      <SevIcon size={13} />
                      {t("health_alerts.severity_reason_label") || "Motivo de la gravedad"}
                    </div>
                    <p
                      style={{
                        margin: 0,
                        fontSize: "0.86rem",
                        color: sevStyle.text,
                        lineHeight: 1.5,
                      }}
                    >
                      {alert.severityReason}
                    </p>
                  </div>
                </div>

                {/* Footer actions */}
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "0.75rem",
                    paddingTop: "0.5rem",
                    borderTop: "1px solid var(--border)",
                  }}
                >
                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.65rem" }}>
                    <button
                      type="button"
                      disabled={togglingId === alert.id}
                      onClick={() => handleToggleReviewed(alert)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.45rem",
                        padding: "0.5rem 0.95rem",
                        borderRadius: "9px",
                        border: alert.isReviewed ? "1px solid #86efac" : "1px solid var(--border)",
                        background: alert.isReviewed ? "#dcfce7" : "#ffffff",
                        color: alert.isReviewed ? "#166534" : "var(--text-main)",
                        fontWeight: 700,
                        fontSize: "0.84rem",
                        cursor: togglingId === alert.id ? "wait" : "pointer",
                        transition: "all 0.15s ease",
                      }}
                    >
                      {togglingId === alert.id ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : alert.isReviewed ? (
                        <CheckCircle2 size={15} />
                      ) : (
                        <Circle size={15} />
                      )}
                      {alert.isReviewed
                        ? t("health_alerts.mark_unreviewed") || "Revisada (desmarcar)"
                        : t("health_alerts.mark_reviewed") || "Marcar como revisada"}
                    </button>

                    {alert.isReviewed && alert.reviewedAt && (
                      <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                        {(t("health_alerts.reviewed_meta") || "Revisada el {date} por {user}")
                          .replace("{date}", formatDate(alert.reviewedAt, true))
                          .replace("{user}", alert.reviewedByName || "—")}
                      </span>
                    )}
                  </div>

                  <a
                    href={alert.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.4rem",
                      padding: "0.5rem 0.95rem",
                      borderRadius: "9px",
                      border: "1px solid var(--border)",
                      background: "#ffffff",
                      color: "var(--corp-green)",
                      fontWeight: 700,
                      fontSize: "0.84rem",
                      textDecoration: "none",
                      transition: "all 0.15s ease",
                    }}
                  >
                    <ExternalLink size={15} />
                    {t("health_alerts.open_source") || "Abrir fuente oficial"}
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "0.85rem 1.15rem",
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: "12px",
            fontSize: "0.86rem",
          }}
        >
          <span style={{ color: "var(--text-muted)" }}>
            {(t("health_alerts.pagination_info") || "Página {page} de {totalPages} ({total} alertas)")
              .replace("{page}", String(pagination.page))
              .replace("{totalPages}", String(pagination.totalPages))
              .replace("{total}", String(pagination.total))}
          </span>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.25rem",
                padding: "0.45rem 0.85rem",
                borderRadius: "8px",
                border: "1px solid var(--border)",
                background: page <= 1 ? "#f1f5f9" : "#ffffff",
                color: page <= 1 ? "#94a3b8" : "var(--text-main)",
                fontWeight: 600,
                cursor: page <= 1 ? "not-allowed" : "pointer",
              }}
            >
              <ChevronLeft size={15} />
              {t("health_alerts.prev_page") || "Anterior"}
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.25rem",
                padding: "0.45rem 0.85rem",
                borderRadius: "8px",
                border: "1px solid var(--border)",
                background: page >= pagination.totalPages ? "#f1f5f9" : "#ffffff",
                color: page >= pagination.totalPages ? "#94a3b8" : "var(--text-main)",
                fontWeight: 600,
                cursor: page >= pagination.totalPages ? "not-allowed" : "pointer",
              }}
            >
              {t("health_alerts.next_page") || "Siguiente"}
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
