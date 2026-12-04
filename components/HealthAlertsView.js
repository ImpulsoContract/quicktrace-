"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  ShieldAlert,
  Search,
  ExternalLink,
  CheckCircle2,
  Circle,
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
  ChevronDown,
  ChevronUp,
  Clock,
  Sparkles,
  Crosshair,
  Truck,
  ChefHat,
  ClipboardList,
  ShoppingBag,
  Building2,
  Scale,
  ShieldCheck,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nContext";
import HealthAlertImpactModal from "@/components/HealthAlertImpactModal";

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

export default function HealthAlertsView() {
  const { t } = useI18n();

  const [alerts, setAlerts] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    reviewed: 0,
    unreviewed: 0,
    highUnreviewed: 0,
    relevantTotal: 0,
    highRelevance: 0,
    mediumRelevance: 0,
    relevantUnreviewed: 0,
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
  const [relevanceFilter, setRelevanceFilter] = useState("all"); // "all" | "relevant" | "high"
  const [page, setPage] = useState(1);

  const [expandedMatches, setExpandedMatches] = useState({});
  const [impactAlertId, setImpactAlertId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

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
      if (relevanceFilter && relevanceFilter !== "all") params.set("relevance", relevanceFilter);
      if (debouncedSearch) params.set("search", debouncedSearch);
      params.set("t", String(Date.now()));

      const res = await fetch(`/api/client/health-alerts?${params.toString()}`);
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.error || "Error al cargar las alertas sanitarias.");
      }

      const loaded = json.data || [];
      setAlerts(loaded);
      // Auto-expand direct-impact matches so critical findings are immediately visible
      setExpandedMatches((prev) => {
        const next = { ...prev };
        for (const a of loaded) {
          if (a.matchInfo?.relevance === "high" && next[a.id] === undefined) {
            next[a.id] = true;
          }
        }
        return next;
      });
      if (json.pagination) setPagination(json.pagination);
      if (json.stats) setStats(json.stats);
      setLastSync(json.lastSync || null);
    } catch (err) {
      console.error("Error fetching health alerts:", err);
      setErrorMsg(err.message || "Error al cargar las alertas sanitarias.");
    } finally {
      setLoading(false);
    }
  }, [page, severityFilter, sourceFilter, reviewedFilter, relevanceFilter, debouncedSearch]);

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
        const relDelta = alert.matchInfo?.relevance && alert.matchInfo.relevance !== "none"
          ? (nextReviewed ? -1 : 1)
          : 0;
        return {
          ...prev,
          reviewed: Math.max(0, prev.reviewed + delta),
          unreviewed: Math.max(0, prev.unreviewed - delta),
          highUnreviewed: Math.max(0, prev.highUnreviewed + highDelta),
          relevantUnreviewed: Math.max(0, prev.relevantUnreviewed + relDelta),
        };
      });
    } catch (err) {
      setErrorMsg(err.message || "Error al actualizar la revisión.");
    } finally {
      setTogglingId(null);
    }
  };

  const handleImpactVerificationSaved = (saved) => {
    if (!saved?.alertId) return;
    setAlerts((prev) =>
      prev.map((item) => {
        if (item.id !== saved.alertId) return item;
        const wasReviewed = item.isReviewed;
        if (!wasReviewed && saved.isReviewed) {
          setStats((s) => ({
            ...s,
            reviewed: s.reviewed + 1,
            unreviewed: Math.max(0, s.unreviewed - 1),
            highUnreviewed: item.severity === "Alta" ? Math.max(0, s.highUnreviewed - 1) : s.highUnreviewed,
            relevantUnreviewed:
              item.matchInfo?.relevance && item.matchInfo.relevance !== "none"
                ? Math.max(0, s.relevantUnreviewed - 1)
                : s.relevantUnreviewed,
          }));
        }
        return {
          ...item,
          isReviewed: saved.isReviewed,
          reviewedAt: saved.reviewedAt,
          reviewedByName: saved.reviewedByName,
          verificationOutcome: saved.verificationOutcome,
          correctiveActions: saved.correctiveActions,
        };
      })
    );
  };

  const getOutcomeBadgeLabel = (outcome) => {
    if (outcome === "NOT_AFFECTED") return t("health_alerts.outcome_not_affected") || "No afectado";
    if (outcome === "PREVENTIVE_CHECK") return t("health_alerts.outcome_preventive") || "Revisión preventiva";
    if (outcome === "QUARANTINED") return t("health_alerts.outcome_quarantined") || "Stock inmovilizado";
    if (outcome === "WITHDRAWAL_INITIATED") return t("health_alerts.outcome_withdrawal") || "Retirada iniciada";
    return null;
  };

  const resetFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setSeverityFilter("");
    setSourceFilter("");
    setReviewedFilter("all");
    setRelevanceFilter("all");
    setPage(1);
  };

  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    Boolean(severityFilter) ||
    Boolean(sourceFilter) ||
    reviewedFilter !== "all" ||
    relevanceFilter !== "all";

  const getSeverityLabel = (sev) => {
    if (sev === "Alta") return t("health_alerts.severity_high") || "Alta";
    if (sev === "Media") return t("health_alerts.severity_medium") || "Media";
    return t("health_alerts.severity_low") || "Baja";
  };

  const getAllergenLabel = (key) => t(`allergens.list.${key}`) || key;

  const toggleMatchPanel = (alertId) => {
    setExpandedMatches((prev) => ({ ...prev, [alertId]: !prev[alertId] }));
  };

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "1.15rem" }}>
      {/* Header */}
      <div
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          borderRadius: "16px",
          padding: "1.4rem 1.5rem",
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
                "Seguimiento diario automatizado de alertas alimentarias oficiales de AESAN y RASFF, resumidas, clasificadas por gravedad con IA y cruzadas con tus recetas, entradas y elaboraciones."}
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
      </div>

      {/* Legal Disclaimer Banner */}
      <div
        role="note"
        style={{
          background: "#f8fafc",
          border: "1px solid #cbd5e1",
          borderLeft: "4px solid #475569",
          borderRadius: "12px",
          padding: "0.85rem 1.1rem",
          display: "flex",
          alignItems: "flex-start",
          gap: "0.75rem",
          fontSize: "0.8rem",
          color: "#334155",
          lineHeight: 1.5,
        }}
      >
        <Scale size={18} style={{ color: "#475569", marginTop: "2px", flexShrink: 0 }} />
        <div>
          <strong style={{ color: "#0f172a" }}>
            {t("health_alerts.disclaimer_title") || "Aviso informativo y limitación de responsabilidad: "}
          </strong>
          <span>
            {t("health_alerts.disclaimer_body") ||
              "Los resúmenes, clasificaciones de gravedad mediante IA y cruces automáticos con tus entradas, recetas y elaboraciones tienen carácter exclusivamente orientativo y de apoyo preventivo. Pueden producirse falsos negativos (por diferencias en la denominación de productos, lotes, marcas u orígenes no registrados) y falsos positivos; la ausencia de coincidencias automáticas NO garantiza que tu negocio no esté afectado. Esta herramienta no sustituye los controles APPCC obligatorios ni la consulta directa en los portales oficiales de AESAN y RASFF. La verificación final de existencias, etiquetado y retirada de productos corresponde exclusivamente al operador de la empresa alimentaria."}
          </span>
        </div>
      </div>

      {/* Error banner */}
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
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "0.85rem",
        }}
      >
        <div
          onClick={() => {
            setRelevanceFilter("relevant");
            setSeverityFilter("");
            setReviewedFilter("all");
            setPage(1);
          }}
          style={{
            background: stats.highRelevance > 0 ? "#fff7ed" : "var(--bg-surface)",
            border:
              relevanceFilter === "relevant" || relevanceFilter === "high"
                ? "2px solid #ea580c"
                : stats.highRelevance > 0
                ? "1px solid #fed7aa"
                : "1px solid var(--border)",
            borderRadius: "14px",
            padding: "1rem 1.15rem",
            cursor: "pointer",
          }}
        >
          <div style={{ fontSize: "0.76rem", fontWeight: 800, color: "#9a3412", textTransform: "uppercase", display: "flex", alignItems: "center", gap: "0.35rem" }}>
            <Crosshair size={14} />
            {t("health_alerts.kpi_relevant") || "Relevantes para tu negocio"}
          </div>
          <div style={{ fontSize: "1.65rem", fontWeight: 800, color: "#c2410c", marginTop: "0.2rem" }}>
            {stats.relevantTotal}
          </div>
          <div style={{ fontSize: "0.76rem", color: "#9a3412", marginTop: "0.15rem" }}>
            {t("health_alerts.kpi_direct_impact") || "Posible impacto directo"}: <strong>{stats.highRelevance}</strong> ·{" "}
            {t("health_alerts.kpi_preventive_short") || "Preventivas"}: {stats.mediumRelevance}
          </div>
        </div>

        <div
          onClick={() => {
            setSeverityFilter("Alta");
            setReviewedFilter("unreviewed");
            setRelevanceFilter("all");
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
          <div style={{ fontSize: "0.76rem", fontWeight: 800, color: "#991b1b", textTransform: "uppercase" }}>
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
            setReviewedFilter("unreviewed");
            setSeverityFilter("");
            setRelevanceFilter("all");
            setPage(1);
          }}
          style={{
            background: "var(--bg-surface)",
            border: reviewedFilter === "unreviewed" && !severityFilter ? "2px solid var(--corp-green)" : "1px solid var(--border)",
            borderRadius: "14px",
            padding: "1rem 1.15rem",
            cursor: "pointer",
          }}
        >
          <div style={{ fontSize: "0.76rem", fontWeight: 800, color: "var(--text-muted)", textTransform: "uppercase" }}>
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
          onClick={resetFilters}
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: "14px",
            padding: "1rem 1.15rem",
            cursor: "pointer",
          }}
        >
          <div style={{ fontSize: "0.76rem", fontWeight: 800, color: "var(--text-muted)", textTransform: "uppercase" }}>
            {t("health_alerts.kpi_total") || "Total alertas"}
          </div>
          <div style={{ fontSize: "1.65rem", fontWeight: 800, color: "var(--text-main)", marginTop: "0.2rem" }}>
            {stats.total}
          </div>
          <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", marginTop: "0.15rem" }}>
            AESAN: {stats.bySource?.AESAN || 0} · RASFF: {stats.bySource?.RASFF || 0}
          </div>
        </div>
      </div>

      {/* Relevance Quick Tabs */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
        {[
          {
            key: "all",
            label: t("health_alerts.tab_all") || "Todas las alertas",
            count: stats.total,
            accentBg: "var(--corp-green)",
          },
          {
            key: "relevant",
            label: t("health_alerts.tab_relevant") || "Relevantes para mi negocio",
            count: stats.relevantTotal,
            accentBg: "#ea580c",
          },
          {
            key: "high",
            label: t("health_alerts.tab_direct_impact") || "Posible impacto directo",
            count: stats.highRelevance,
            accentBg: "#dc2626",
          },
        ].map((tab) => {
          const isActive = relevanceFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setRelevanceFilter(tab.key);
                setPage(1);
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.5rem",
                padding: "0.55rem 1rem",
                borderRadius: "999px",
                border: isActive ? `1px solid ${tab.accentBg}` : "1px solid var(--border)",
                background: isActive ? tab.accentBg : "var(--bg-surface)",
                color: isActive ? "#ffffff" : "var(--text-main)",
                fontWeight: 700,
                fontSize: "0.84rem",
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
            >
              <span>{tab.label}</span>
              <span
                style={{
                  background: isActive ? "rgba(255,255,255,0.22)" : "#f1f5f9",
                  color: isActive ? "#ffffff" : "#334155",
                  padding: "0.1rem 0.5rem",
                  borderRadius: "999px",
                  fontSize: "0.75rem",
                  fontWeight: 800,
                }}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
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
            {relevanceFilter !== "all"
              ? t("health_alerts.empty_relevant") ||
                "No se han detectado coincidencias automáticas con tus recetas, entradas o elaboraciones."
              : hasActiveFilters
              ? t("health_alerts.empty_filtered") || "No se encontraron alertas con los filtros seleccionados."
              : t("health_alerts.empty_all") || "Todavía no hay alertas sanitarias registradas."}
          </div>
          {relevanceFilter !== "all" ? (
            <p style={{ fontSize: "0.84rem", marginTop: "0.45rem", maxWidth: "600px", marginInline: "auto" }}>
              {t("health_alerts.empty_relevant_disclaimer") ||
                "Recuerda que esto no garantiza ausencia de afectación: revisa también «Todas las alertas» si utilizas ingredientes con otras denominaciones o lotes no registrados."}
            </p>
          ) : (
            !hasActiveFilters && (
              <p style={{ fontSize: "0.86rem", marginTop: "0.4rem" }}>
                {t("health_alerts.empty_hint_auto") ||
                  "Las alertas se actualizan automáticamente todos los días a las 06:00 (hora de Madrid) desde AESAN y RASFF."}
              </p>
            )
          )}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.95rem" }}>
          {alerts.map((alert) => {
            const sevStyle = SEVERITY_STYLES[alert.severity] || SEVERITY_STYLES.Baja;
            const srcStyle = SOURCE_STYLES[alert.source] || SOURCE_STYLES.AESAN;
            const SevIcon = sevStyle.Icon;
            const matchInfo = alert.matchInfo;
            const hasMatches = matchInfo && matchInfo.relevance !== "none";
            const isMatchOpen = Boolean(expandedMatches[alert.id]);

            return (
              <article
                key={alert.id}
                style={{
                  background: alert.isReviewed ? "#fafafa" : "var(--bg-surface)",
                  border: `1px solid ${
                    alert.isReviewed
                      ? "var(--border)"
                      : matchInfo?.relevance === "high"
                      ? "#fb923c"
                      : sevStyle.border
                  }`,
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

                    {matchInfo?.relevance === "high" && (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.3rem",
                          padding: "0.24rem 0.65rem",
                          borderRadius: "999px",
                          fontSize: "0.75rem",
                          fontWeight: 800,
                          background: "#ffedd5",
                          color: "#9a3412",
                          border: "1px solid #fdba74",
                        }}
                      >
                        <Crosshair size={13} />
                        {t("health_alerts.badge_direct_impact") || "Posible impacto en tu negocio"}
                      </span>
                    )}

                    {matchInfo?.relevance === "medium" && (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.3rem",
                          padding: "0.24rem 0.65rem",
                          borderRadius: "999px",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          background: "#fef9c3",
                          color: "#854d0e",
                          border: "1px solid #fde047",
                        }}
                      >
                        <Crosshair size={13} />
                        {t("health_alerts.badge_preventive_match") || "Revisión preventiva en tu negocio"}
                      </span>
                    )}

                    {alert.isBorderRejection && (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          padding: "0.22rem 0.55rem",
                          borderRadius: "999px",
                          fontSize: "0.72rem",
                          fontWeight: 700,
                          background: "#f1f5f9",
                          color: "#475569",
                          border: "1px solid #cbd5e1",
                        }}
                      >
                        {t("health_alerts.badge_border_rejection") || "Rechazo en frontera"}
                      </span>
                    )}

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

                {/* Business Match Panel (Phase 1) */}
                {hasMatches ? (
                  <div
                    style={{
                      background: matchInfo.relevance === "high" ? "#fff7ed" : "#fefce8",
                      border: `1px solid ${matchInfo.relevance === "high" ? "#fdba74" : "#fde047"}`,
                      borderRadius: "12px",
                      overflow: "hidden",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => toggleMatchPanel(alert.id)}
                      style={{
                        width: "100%",
                        background: "transparent",
                        border: "none",
                        padding: "0.7rem 0.95rem",
                        display: "flex",
                        flexWrap: "wrap",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "0.5rem",
                        cursor: "pointer",
                        textAlign: "left",
                      }}
                    >
                      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.45rem" }}>
                        <Crosshair
                          size={15}
                          style={{ color: matchInfo.relevance === "high" ? "#c2410c" : "#a16207" }}
                        />
                        <strong
                          style={{
                            fontSize: "0.84rem",
                            color: matchInfo.relevance === "high" ? "#9a3412" : "#854d0e",
                          }}
                        >
                          {t("health_alerts.matches_header") || "Coincidencias detectadas en tu negocio"}:
                        </strong>

                        {matchInfo.counts.goodsReceipts > 0 && (
                          <span
                            style={{
                              fontSize: "0.75rem",
                              fontWeight: 700,
                              background: "#ffffff",
                              border: "1px solid #fed7aa",
                              color: "#9a3412",
                              padding: "0.15rem 0.5rem",
                              borderRadius: "999px",
                            }}
                          >
                            {matchInfo.counts.goodsReceipts} {t("health_alerts.matches_goods_receipts") || "entrada(s)"}
                          </span>
                        )}
                        {matchInfo.counts.recipes > 0 && (
                          <span
                            style={{
                              fontSize: "0.75rem",
                              fontWeight: 700,
                              background: "#ffffff",
                              border: "1px solid #fde68a",
                              color: "#854d0e",
                              padding: "0.15rem 0.5rem",
                              borderRadius: "999px",
                            }}
                          >
                            {matchInfo.counts.recipes} {t("health_alerts.matches_recipes") || "receta(s)"}
                          </span>
                        )}
                        {matchInfo.counts.elaborations > 0 && (
                          <span
                            style={{
                              fontSize: "0.75rem",
                              fontWeight: 700,
                              background: "#ffffff",
                              border: "1px solid #fed7aa",
                              color: "#9a3412",
                              padding: "0.15rem 0.5rem",
                              borderRadius: "999px",
                            }}
                          >
                            {matchInfo.counts.elaborations} {t("health_alerts.matches_elaborations") || "elaboración(es)"}
                          </span>
                        )}
                        {matchInfo.counts.goodsForSale > 0 && (
                          <span
                            style={{
                              fontSize: "0.75rem",
                              fontWeight: 700,
                              background: "#ffffff",
                              border: "1px solid #fed7aa",
                              color: "#9a3412",
                              padding: "0.15rem 0.5rem",
                              borderRadius: "999px",
                            }}
                          >
                            {matchInfo.counts.goodsForSale} {t("health_alerts.matches_goods_for_sale") || "en venta"}
                          </span>
                        )}
                        {matchInfo.counts.allergenWarnings > 0 && (
                          <span
                            style={{
                              fontSize: "0.75rem",
                              fontWeight: 800,
                              background: "#fee2e2",
                              border: "1px solid #fca5a5",
                              color: "#991b1b",
                              padding: "0.15rem 0.55rem",
                              borderRadius: "999px",
                            }}
                          >
                            ⚠ {matchInfo.counts.allergenWarnings}{" "}
                            {t("health_alerts.matches_allergen_warnings") || "aviso(s) alérgenos"}
                          </span>
                        )}
                      </div>

                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.25rem",
                          fontSize: "0.78rem",
                          fontWeight: 700,
                          color: matchInfo.relevance === "high" ? "#9a3412" : "#854d0e",
                        }}
                      >
                        {isMatchOpen
                          ? t("health_alerts.hide_details") || "Ocultar detalle"
                          : t("health_alerts.show_details") || "Ver detalle"}
                        {isMatchOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                      </span>
                    </button>

                    {isMatchOpen && (
                      <div
                        style={{
                          padding: "0.75rem 0.95rem 0.9rem 0.95rem",
                          borderTop: `1px solid ${matchInfo.relevance === "high" ? "#fed7aa" : "#fef08a"}`,
                          background: "rgba(255,255,255,0.7)",
                          display: "flex",
                          flexDirection: "column",
                          gap: "0.7rem",
                          fontSize: "0.82rem",
                        }}
                      >
                        {/* Matched Goods Receipts */}
                        {matchInfo.matches.goodsReceipts?.length > 0 && (
                          <div>
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "0.35rem",
                                fontWeight: 800,
                                color: "#9a3412",
                                marginBottom: "0.35rem",
                              }}
                            >
                              <Truck size={14} />
                              {t("health_alerts.section_goods_receipts") || "Entradas de mercancía recientes (últimos 90 días)"}
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                              {matchInfo.matches.goodsReceipts.map((gr) => (
                                <div
                                  key={gr.id}
                                  style={{
                                    background: "#ffffff",
                                    border: "1px solid #fed7aa",
                                    borderRadius: "8px",
                                    padding: "0.4rem 0.65rem",
                                    display: "flex",
                                    flexWrap: "wrap",
                                    justifyContent: "space-between",
                                    gap: "0.4rem",
                                  }}
                                >
                                  <span>
                                    <strong>{gr.productName}</strong>
                                    {gr.lote ? ` · Lote: ${gr.lote}` : ""}
                                    {gr.providerName ? ` · ${gr.providerName}` : ""}
                                    {gr.warehouseName ? ` · ${gr.warehouseName}` : ""}
                                  </span>
                                  <span style={{ color: "var(--text-muted)", fontSize: "0.77rem" }}>
                                    {formatDate(gr.date)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Matched Elaborations */}
                        {matchInfo.matches.elaborations?.length > 0 && (
                          <div>
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "0.35rem",
                                fontWeight: 800,
                                color: "#9a3412",
                                marginBottom: "0.35rem",
                              }}
                            >
                              <ClipboardList size={14} />
                              {t("health_alerts.section_elaborations") || "Elaboraciones recientes (últimos 90 días)"}
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                              {matchInfo.matches.elaborations.map((el) => (
                                <div
                                  key={el.id}
                                  style={{
                                    background: "#ffffff",
                                    border: "1px solid #fed7aa",
                                    borderRadius: "8px",
                                    padding: "0.4rem 0.65rem",
                                    display: "flex",
                                    flexWrap: "wrap",
                                    justifyContent: "space-between",
                                    gap: "0.4rem",
                                  }}
                                >
                                  <span>
                                    <strong>{el.recipeName || el.name}</strong> ({el.name})
                                    {el.matchedLots?.length > 0
                                      ? ` · ⚠ Lote: ${el.matchedLots.join(", ")}`
                                      : el.matchedIngredients?.length > 0
                                      ? ` · Ing.: ${el.matchedIngredients.join(", ")}`
                                      : ""}
                                    {el.warehouseName ? ` · ${el.warehouseName}` : ""}
                                  </span>
                                  <span style={{ color: "var(--text-muted)", fontSize: "0.77rem" }}>
                                    {formatDate(el.date)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Matched Recipes */}
                        {matchInfo.matches.recipes?.length > 0 && (
                          <div>
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "0.35rem",
                                fontWeight: 800,
                                color: "#854d0e",
                                marginBottom: "0.35rem",
                              }}
                            >
                              <ChefHat size={14} />
                              {t("health_alerts.section_recipes") || "Recetas e ingredientes relacionados"}
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                              {matchInfo.matches.recipes.map((rec) => (
                                <div
                                  key={rec.id}
                                  style={{
                                    background: "#ffffff",
                                    border: "1px solid #fde68a",
                                    borderRadius: "8px",
                                    padding: "0.4rem 0.65rem",
                                    display: "flex",
                                    flexWrap: "wrap",
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    gap: "0.4rem",
                                  }}
                                >
                                  <span>
                                    <strong>{rec.name}</strong>
                                    {rec.matchedIngredients?.length > 0
                                      ? ` · ${rec.matchedIngredients.join(", ")}`
                                      : ""}
                                  </span>
                                  {rec.missingAllergens?.length > 0 && (
                                    <span
                                      style={{
                                        background: "#fee2e2",
                                        color: "#991b1b",
                                        border: "1px solid #fca5a5",
                                        padding: "0.12rem 0.5rem",
                                        borderRadius: "999px",
                                        fontSize: "0.73rem",
                                        fontWeight: 800,
                                      }}
                                    >
                                      {t("health_alerts.missing_allergen_warning") ||
                                        "Alérgeno no declarado en receta"}:{" "}
                                      {rec.missingAllergens.map(getAllergenLabel).join(", ")}
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Matched Goods For Sale */}
                        {matchInfo.matches.goodsForSale?.length > 0 && (
                          <div>
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "0.35rem",
                                fontWeight: 800,
                                color: "#9a3412",
                                marginBottom: "0.35rem",
                              }}
                            >
                              <ShoppingBag size={14} />
                              {t("health_alerts.section_goods_for_sale") || "Productos en venta directa"}
                            </div>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
                              {matchInfo.matches.goodsForSale.map((g) => (
                                <span
                                  key={g.id}
                                  style={{
                                    background: "#ffffff",
                                    border: "1px solid #fed7aa",
                                    borderRadius: "8px",
                                    padding: "0.28rem 0.6rem",
                                    fontWeight: 600,
                                  }}
                                >
                                  {g.name}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Matched Providers */}
                        {matchInfo.matches.providers?.length > 0 && (
                          <div>
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "0.35rem",
                                fontWeight: 800,
                                color: "#9a3412",
                                marginBottom: "0.35rem",
                              }}
                            >
                              <Building2 size={14} />
                              {t("health_alerts.section_providers") || "Proveedores coincidentes"}
                            </div>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
                              {matchInfo.matches.providers.map((p) => (
                                <span
                                  key={p.id}
                                  style={{
                                    background: "#ffffff",
                                    border: "1px solid #fed7aa",
                                    borderRadius: "8px",
                                    padding: "0.28rem 0.6rem",
                                    fontWeight: 600,
                                  }}
                                >
                                  {p.name} ({p.matchedBy})
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Short inline disclaimer inside match box */}
                        <div
                          style={{
                            fontSize: "0.74rem",
                            color: "#64748b",
                            fontStyle: "italic",
                            paddingTop: "0.25rem",
                            borderTop: "1px dashed #e2e8f0",
                          }}
                        >
                          {t("health_alerts.match_inline_disclaimer") ||
                            "Cruce automático orientativo: verifica siempre físicamente marcas, lotes, caducidades y la ficha oficial antes de tomar decisiones."}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div
                    style={{
                      fontSize: "0.77rem",
                      color: "#64748b",
                      background: "#f8fafc",
                      border: "1px dashed #e2e8f0",
                      borderRadius: "9px",
                      padding: "0.45rem 0.75rem",
                      display: "flex",
                      alignItems: "center",
                      gap: "0.4rem",
                    }}
                  >
                    <Info size={13} style={{ flexShrink: 0 }} />
                    <span>
                      {t("health_alerts.no_auto_match_disclaimer") ||
                        "Sin coincidencias automáticas en tus registros recientes (comprueba igualmente si trabajas productos o ingredientes similares bajo otro nombre)."}
                    </span>
                  </div>
                )}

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
                        {alert.verificationOutcome
                          ? ` · ${getOutcomeBadgeLabel(alert.verificationOutcome)}`
                          : ""}
                      </span>
                    )}
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.55rem" }}>
                    <button
                      type="button"
                      onClick={() => setImpactAlertId(alert.id)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.4rem",
                        padding: "0.5rem 0.95rem",
                        borderRadius: "9px",
                        border:
                          matchInfo?.relevance === "high"
                            ? "1px solid #ea580c"
                            : "1px solid var(--corp-green)",
                        background:
                          matchInfo?.relevance === "high" ? "#ea580c" : "var(--corp-green)",
                        color: "#ffffff",
                        fontWeight: 700,
                        fontSize: "0.84rem",
                        cursor: "pointer",
                        transition: "all 0.15s ease",
                      }}
                    >
                      <ShieldCheck size={15} />
                      {t("health_alerts.check_impact_btn") || "Comprobar lotes y clientes"}
                    </button>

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
      {impactAlertId && (
        <HealthAlertImpactModal
          alertId={impactAlertId}
          onClose={() => setImpactAlertId(null)}
          onSaved={handleImpactVerificationSaved}
        />
      )}
    </div>
  );
}
