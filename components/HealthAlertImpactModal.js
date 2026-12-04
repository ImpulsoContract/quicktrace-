"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  X,
  Loader2,
  Truck,
  ClipboardList,
  GitBranch,
  Users,
  ChefHat,
  FileDown,
  Save,
  Search,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Phone,
  Mail,
  Scale,
  ShieldCheck,
  Store,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nContext";
import { generateHealthAlertVerificationPDF } from "@/lib/health-alerts/verificationReportPdf";

function formatDate(iso, withTime = false) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(
    "es-ES",
    withTime
      ? { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }
      : { day: "2-digit", month: "2-digit", year: "numeric" }
  );
}

const PRIORITY_STYLE = {
  HIGH: { bg: "#fef2f2", border: "#fecaca", text: "#991b1b", label: "Prioridad alta" },
  MEDIUM: { bg: "#fffbeb", border: "#fde68a", text: "#92400e", label: "Prioridad media" },
  LOW: { bg: "#f8fafc", border: "#cbd5e1", text: "#334155", label: "Control APPCC" },
};

export default function HealthAlertImpactModal({ alertId, onClose, onSaved }) {
  const { t } = useI18n();

  const [impactData, setImpactData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [lotSearchInput, setLotSearchInput] = useState("");
  const [appliedLotQuery, setAppliedLotQuery] = useState("");

  const [verificationOutcome, setVerificationOutcome] = useState("PREVENTIVE_CHECK");
  const [correctiveActions, setCorrectiveActions] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState("");

  const fetchImpact = useCallback(
    async (lotQuery = "") => {
      setLoading(true);
      setErrorMsg("");
      try {
        const params = new URLSearchParams();
        if (lotQuery) params.set("lot", lotQuery);
        params.set("t", String(Date.now()));

        const res = await fetch(`/api/client/health-alerts/${alertId}/impact?${params.toString()}`);
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || "No se pudo analizar el impacto de la alerta.");
        }

        setImpactData(json.data);
        if (json.data.review?.verificationOutcome) {
          setVerificationOutcome(json.data.review.verificationOutcome);
        } else {
          const hasAnyImpact =
            (json.data.traceability?.goodsReceipts?.length || 0) > 0 ||
            (json.data.traceability?.directElaborations?.length || 0) > 0 ||
            (json.data.traceability?.affectedCustomers?.length || 0) > 0;
          setVerificationOutcome(hasAnyImpact ? "PREVENTIVE_CHECK" : "NOT_AFFECTED");
        }
        setCorrectiveActions(json.data.review?.correctiveActions || "");
      } catch (err) {
        console.error("Error loading impact:", err);
        setErrorMsg(err.message || "Error al cargar el análisis de trazabilidad.");
      } finally {
        setLoading(false);
      }
    },
    [alertId]
  );

  useEffect(() => {
    if (alertId) fetchImpact("");
  }, [alertId, fetchImpact]);

  const handleLotSearchSubmit = (e) => {
    e.preventDefault();
    const cleaned = lotSearchInput.trim();
    setAppliedLotQuery(cleaned);
    fetchImpact(cleaned);
  };

  const handleSaveVerification = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg("");
    setSavedBanner("");

    try {
      const res = await fetch(`/api/client/health-alerts/${alertId}/review`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reviewed: true,
          verificationOutcome,
          correctiveActions,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "No se pudo guardar la verificación.");
      }

      setImpactData((prev) =>
        prev
          ? {
              ...prev,
              review: {
                ...prev.review,
                isReviewed: true,
                reviewedAt: json.data.reviewedAt,
                reviewedByName: json.data.reviewedByName,
                verificationOutcome: json.data.verificationOutcome,
                correctiveActions: json.data.correctiveActions,
              },
            }
          : prev
      );

      setSavedBanner(
        t("health_alerts.impact_saved_ok") ||
          "Verificación APPCC registrada correctamente. Ya puedes descargar el informe PDF para auditoría."
      );
      if (onSaved) onSaved(json.data);
    } catch (err) {
      setErrorMsg(err.message || "Error al guardar la verificación.");
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPdf = () => {
    if (!impactData) return;
    generateHealthAlertVerificationPDF({
      impactData,
      verificationOutcome,
      correctiveActions,
      t,
    });
  };

  const tr = impactData?.traceability;
  const alert = impactData?.alert;
  const getAllergenLabel = (key) => t(`allergens.list.${key}`) || key;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        background: "rgba(15, 23, 42, 0.6)",
        backdropFilter: "blur(3px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          background: "var(--bg-surface, #ffffff)",
          borderRadius: "18px",
          width: "100%",
          maxWidth: "960px",
          maxHeight: "92vh",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          boxShadow: "0 25px 50px -12px rgba(0,0,0,0.25)",
          border: "1px solid var(--border)",
        }}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: "1.15rem 1.4rem",
            borderBottom: "1px solid var(--border)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: "1rem",
            background: "#f8fafc",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
              <ShieldCheck size={20} style={{ color: "var(--corp-green)" }} />
              <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800, color: "var(--text-main)" }}>
                {t("health_alerts.impact_modal_title") || "Comprobación de trazabilidad, lotes y clientes"}
              </h3>
              {alert && (
                <span
                  style={{
                    fontSize: "0.75rem",
                    fontWeight: 700,
                    fontFamily: "monospace",
                    background: "#e2e8f0",
                    color: "#334155",
                    padding: "0.18rem 0.5rem",
                    borderRadius: "6px",
                  }}
                >
                  {alert.source} · {alert.reference}
                </span>
              )}
            </div>
            {alert && (
              <p style={{ margin: "0.3rem 0 0 0", fontSize: "0.84rem", color: "var(--text-muted)" }}>
                {alert.title}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            style={{
              background: "#ffffff",
              border: "1px solid var(--border)",
              borderRadius: "8px",
              padding: "0.4rem",
              cursor: "pointer",
              color: "var(--text-muted)",
              flexShrink: 0,
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div
          style={{
            padding: "1.25rem 1.4rem",
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: "1.15rem",
          }}
        >
          {/* Manual Lot Lookup Form */}
          <form
            onSubmit={handleLotSearchSubmit}
            style={{
              background: "#f8fafc",
              border: "1px solid var(--border)",
              borderRadius: "12px",
              padding: "0.85rem 1rem",
              display: "flex",
              flexWrap: "wrap",
              gap: "0.6rem",
              alignItems: "center",
            }}
          >
            <div style={{ flex: "1 1 260px", position: "relative" }}>
              <Search
                size={15}
                style={{
                  position: "absolute",
                  left: "0.7rem",
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "var(--text-muted)",
                }}
              />
              <input
                type="text"
                className="input-field"
                value={lotSearchInput}
                onChange={(e) => setLotSearchInput(e.target.value)}
                placeholder={
                  t("health_alerts.impact_lot_search_placeholder") ||
                  "Opcional: comprobar un lote físico concreto (ej. 0233F) en tus entradas y elaboraciones..."
                }
                style={{ paddingLeft: "2.15rem", width: "100%", fontSize: "0.84rem" }}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              style={{
                padding: "0.52rem 0.95rem",
                borderRadius: "9px",
                border: "1px solid var(--corp-green)",
                background: "var(--corp-green)",
                color: "#ffffff",
                fontWeight: 700,
                fontSize: "0.83rem",
                cursor: loading ? "wait" : "pointer",
              }}
            >
              {t("health_alerts.impact_lot_search_btn") || "Rastrear lote"}
            </button>
            {appliedLotQuery && (
              <button
                type="button"
                onClick={() => {
                  setLotSearchInput("");
                  setAppliedLotQuery("");
                  fetchImpact("");
                }}
                style={{
                  padding: "0.52rem 0.75rem",
                  borderRadius: "9px",
                  border: "1px solid var(--border)",
                  background: "#ffffff",
                  color: "var(--text-muted)",
                  fontWeight: 600,
                  fontSize: "0.82rem",
                  cursor: "pointer",
                }}
              >
                {t("health_alerts.clear_filters") || "Limpiar"}
              </button>
            )}
          </form>

          {errorMsg && (
            <div
              style={{
                padding: "0.8rem 1rem",
                borderRadius: "10px",
                background: "#fef2f2",
                border: "1px solid #fecaca",
                color: "#991b1b",
                fontSize: "0.85rem",
                fontWeight: 600,
              }}
            >
              {errorMsg}
            </div>
          )}

          {savedBanner && (
            <div
              style={{
                padding: "0.8rem 1rem",
                borderRadius: "10px",
                background: "#f0fdf4",
                border: "1px solid #bbf7d0",
                color: "#166534",
                fontSize: "0.85rem",
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                gap: "0.45rem",
              }}
            >
              <CheckCircle2 size={16} />
              <span>{savedBanner}</span>
            </div>
          )}

          {loading ? (
            <div style={{ padding: "2.5rem", textAlign: "center", color: "var(--text-muted)" }}>
              <Loader2 size={26} className="animate-spin" style={{ margin: "0 auto 0.6rem auto", color: "var(--corp-green)" }} />
              <div>{t("health_alerts.impact_loading") || "Analizando cadena de trazabilidad hacia delante..."}</div>
            </div>
          ) : impactData ? (
            <>
              {/* Summary Chain Counters */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                  gap: "0.65rem",
                }}
              >
                <div style={{ background: "#fff7ed", border: "1px solid #fed7aa", borderRadius: "11px", padding: "0.7rem 0.85rem" }}>
                  <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "#9a3412", textTransform: "uppercase" }}>
                    {t("health_alerts.impact_kpi_receipts") || "Entradas"}
                  </div>
                  <div style={{ fontSize: "1.35rem", fontWeight: 800, color: "#c2410c" }}>
                    {tr.goodsReceipts.length}
                  </div>
                </div>
                <div style={{ background: "#fff7ed", border: "1px solid #fed7aa", borderRadius: "11px", padding: "0.7rem 0.85rem" }}>
                  <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "#9a3412", textTransform: "uppercase" }}>
                    {t("health_alerts.impact_kpi_direct_elabs") || "Elaboraciones"}
                  </div>
                  <div style={{ fontSize: "1.35rem", fontWeight: 800, color: "#c2410c" }}>
                    {tr.directElaborations.length}
                  </div>
                </div>
                <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "11px", padding: "0.7rem 0.85rem" }}>
                  <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "#991b1b", textTransform: "uppercase" }}>
                    {t("health_alerts.impact_kpi_child_elabs") || "Subelaboraciones"}
                  </div>
                  <div style={{ fontSize: "1.35rem", fontWeight: 800, color: "#dc2626" }}>
                    {tr.childElaborations.length}
                  </div>
                </div>
                <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "11px", padding: "0.7rem 0.85rem" }}>
                  <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "#991b1b", textTransform: "uppercase" }}>
                    {t("health_alerts.impact_kpi_customers") || "Clientes / Ventas"}
                  </div>
                  <div style={{ fontSize: "1.35rem", fontWeight: 800, color: "#dc2626" }}>
                    {tr.affectedCustomers.length}{" "}
                    <span style={{ fontSize: "0.82rem", fontWeight: 600, color: "#991b1b" }}>
                      ({tr.salesRecords.length} {t("health_alerts.impact_sales_short") || "ventas"})
                    </span>
                  </div>
                </div>
              </div>

              {/* 1. Goods Receipts */}
              <section style={{ border: "1px solid var(--border)", borderRadius: "12px", padding: "0.9rem 1rem" }}>
                <h4 style={{ margin: "0 0 0.6rem 0", fontSize: "0.9rem", fontWeight: 800, display: "flex", alignItems: "center", gap: "0.45rem", color: "var(--text-main)" }}>
                  <Truck size={16} style={{ color: "#c2410c" }} />
                  1. {t("health_alerts.impact_sec_receipts") || "Entradas de mercancía relacionadas (últimos 120 días)"}
                </h4>
                {tr.goodsReceipts.length === 0 ? (
                  <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--text-muted)" }}>
                    {t("health_alerts.impact_none_receipts") || "Sin coincidencias automáticas en entradas de mercancía."}
                  </p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                    {tr.goodsReceipts.map((gr) => (
                      <div
                        key={gr.id}
                        style={{
                          background: "#f8fafc",
                          border: "1px solid var(--border)",
                          borderRadius: "8px",
                          padding: "0.5rem 0.75rem",
                          fontSize: "0.82rem",
                          display: "flex",
                          flexWrap: "wrap",
                          justifyContent: "space-between",
                          gap: "0.5rem",
                        }}
                      >
                        <div>
                          <strong>{gr.productName}</strong>
                          {gr.lote && <span style={{ marginLeft: "0.45rem", fontFamily: "monospace", background: "#ffedd5", color: "#9a3412", padding: "0.1rem 0.4rem", borderRadius: "4px" }}>Lote: {gr.lote}</span>}
                          {gr.providerName && <span style={{ color: "var(--text-muted)" }}> · {gr.providerName}</span>}
                          {gr.warehouseName && <span style={{ color: "var(--text-muted)" }}> · Almacén: {gr.warehouseName}</span>}
                        </div>
                        <span style={{ color: "var(--text-muted)", fontWeight: 600 }}>{formatDate(gr.date)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* 2. Direct & Child Elaborations */}
              <section style={{ border: "1px solid var(--border)", borderRadius: "12px", padding: "0.9rem 1rem" }}>
                <h4 style={{ margin: "0 0 0.6rem 0", fontSize: "0.9rem", fontWeight: 800, display: "flex", alignItems: "center", gap: "0.45rem", color: "var(--text-main)" }}>
                  <ClipboardList size={16} style={{ color: "#c2410c" }} />
                  2. {t("health_alerts.impact_sec_elabs") || "Elaboraciones propias y subelaboraciones hijas"}
                </h4>
                {tr.directElaborations.length === 0 && tr.childElaborations.length === 0 ? (
                  <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--text-muted)" }}>
                    {t("health_alerts.impact_none_elabs") || "Sin elaboraciones ni subelaboraciones coincidentes."}
                  </p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
                    {tr.directElaborations.map((el) => (
                      <div
                        key={`d-${el.id}`}
                        style={{
                          background: "#f8fafc",
                          border: "1px solid var(--border)",
                          borderRadius: "8px",
                          padding: "0.5rem 0.75rem",
                          fontSize: "0.82rem",
                          display: "flex",
                          flexWrap: "wrap",
                          justifyContent: "space-between",
                          gap: "0.5rem",
                        }}
                      >
                        <div>
                          <strong>{el.recipeName || el.name}</strong>{" "}
                          <span style={{ fontFamily: "monospace", color: "#334155" }}>({el.name})</span>
                          {el.matchedLots?.length > 0 && (
                            <span style={{ marginLeft: "0.4rem", background: "#fee2e2", color: "#991b1b", padding: "0.1rem 0.4rem", borderRadius: "4px", fontWeight: 700 }}>
                              Lote: {el.matchedLots.join(", ")}
                            </span>
                          )}
                          {el.warehouseName && <span style={{ color: "var(--text-muted)" }}> · {el.warehouseName}</span>}
                          {el.packagingsCount > 0 && (
                            <span style={{ color: "var(--text-muted)" }}> · {el.packagingsCount} envasado(s)</span>
                          )}
                        </div>
                        <span style={{ color: "var(--text-muted)", fontWeight: 600 }}>
                          {formatDate(el.date)} · {el.salesCount} venta(s)
                        </span>
                      </div>
                    ))}

                    {tr.childElaborations.map((ch) => (
                      <div
                        key={`c-${ch.id}`}
                        style={{
                          background: "#fef2f2",
                          border: "1px solid #fecaca",
                          borderRadius: "8px",
                          padding: "0.55rem 0.75rem",
                          fontSize: "0.82rem",
                          display: "flex",
                          flexWrap: "wrap",
                          justifyContent: "space-between",
                          gap: "0.5rem",
                        }}
                      >
                        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.35rem" }}>
                          <GitBranch size={14} style={{ color: "#dc2626" }} />
                          <span style={{ background: "#fee2e2", color: "#991b1b", fontWeight: 800, fontSize: "0.72rem", padding: "0.1rem 0.45rem", borderRadius: "999px" }}>
                            {t("health_alerts.impact_child_badge") || "Subelaboración"} N{ch.depth}
                          </span>
                          <strong>{ch.recipeName || ch.name}</strong>
                          <span style={{ fontFamily: "monospace" }}>({ch.name})</span>
                          <span style={{ color: "#991b1b", fontSize: "0.78rem" }}>
                            ← {ch.parentRecipeName || ch.parentElaborationName} ({ch.parentElaborationName})
                          </span>
                          {ch.warehouseName && <span style={{ color: "var(--text-muted)" }}> · {ch.warehouseName}</span>}
                        </div>
                        <span style={{ color: "#991b1b", fontWeight: 600 }}>
                          {formatDate(ch.date)} · {ch.salesCount} venta(s)
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* 3. Affected Customers & Sales */}
              <section style={{ border: "1px solid var(--border)", borderRadius: "12px", padding: "0.9rem 1rem" }}>
                <h4 style={{ margin: "0 0 0.6rem 0", fontSize: "0.9rem", fontWeight: 800, display: "flex", alignItems: "center", gap: "0.45rem", color: "var(--text-main)" }}>
                  <Users size={16} style={{ color: "#dc2626" }} />
                  3. {t("health_alerts.impact_sec_customers") || "Clientes y ventas potencialmente afectadas"}
                </h4>

                {tr.affectedCustomers.length === 0 && tr.anonymousSalesCount === 0 ? (
                  <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--text-muted)" }}>
                    {t("health_alerts.impact_none_customers") || "No constan ventas registradas de los lotes o productos coincidentes."}
                  </p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.55rem" }}>
                    {tr.affectedCustomers.map((cust) => (
                      <div
                        key={cust.id}
                        style={{
                          background: "#fef2f2",
                          border: "1px solid #fecaca",
                          borderRadius: "10px",
                          padding: "0.65rem 0.85rem",
                          fontSize: "0.82rem",
                        }}
                      >
                        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "0.5rem", marginBottom: "0.35rem" }}>
                          <div>
                            <strong style={{ fontSize: "0.88rem", color: "#0f172a" }}>{cust.commercialName}</strong>
                            {cust.nif && <span style={{ color: "var(--text-muted)" }}> · NIF: {cust.nif}</span>}
                            {cust.city && <span style={{ color: "var(--text-muted)" }}> · {cust.city}</span>}
                          </div>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.65rem", fontSize: "0.78rem" }}>
                            {cust.phone && (
                              <a href={`tel:${cust.phone}`} style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem", color: "#991b1b", fontWeight: 700, textDecoration: "none" }}>
                                <Phone size={13} /> {cust.phone}
                              </a>
                            )}
                            {cust.email && (
                              <a href={`mailto:${cust.email}`} style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem", color: "#1d4ed8", fontWeight: 600, textDecoration: "none" }}>
                                <Mail size={13} /> {cust.email}
                              </a>
                            )}
                          </div>
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: "0.2rem", paddingLeft: "0.3rem" }}>
                          {cust.items.slice(0, 6).map((it, idx) => (
                            <div key={idx} style={{ fontSize: "0.78rem", color: "#334155" }}>
                              • <strong>{it.itemName}</strong>
                              {it.itemLot ? ` (Lote: ${it.itemLot})` : ""}
                              {it.quantityLabel ? ` · ${it.quantityLabel}` : ""}
                              {it.deliveryNoteNumber ? ` · Alb.: ${it.deliveryNoteNumber}` : ""}
                              {` · ${formatDate(it.date)}`}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}

                    {tr.anonymousSalesCount > 0 && (
                      <div
                        style={{
                          background: "#fffbeb",
                          border: "1px solid #fde68a",
                          borderRadius: "9px",
                          padding: "0.55rem 0.8rem",
                          fontSize: "0.8rem",
                          color: "#92400e",
                          display: "flex",
                          alignItems: "center",
                          gap: "0.45rem",
                        }}
                      >
                        <Store size={15} />
                        <span>
                          {(
                            t("health_alerts.impact_anonymous_sales") ||
                            "Existen además {count} venta(s) de mostrador / TPV sin cliente asignado asociadas a estas elaboraciones o productos."
                          ).replace("{count}", String(tr.anonymousSalesCount))}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Allergen Risk Recipes if any */}
              {tr.allergenRiskRecipes?.length > 0 && (
                <section style={{ background: "#fef2f2", border: "1px solid #fca5a5", borderRadius: "12px", padding: "0.9rem 1rem" }}>
                  <h4 style={{ margin: "0 0 0.5rem 0", fontSize: "0.88rem", fontWeight: 800, display: "flex", alignItems: "center", gap: "0.45rem", color: "#991b1b" }}>
                    <ChefHat size={16} />
                    {t("health_alerts.impact_sec_allergens") || "Recetas con revisión de alérgenos en etiqueta"}
                  </h4>
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem", fontSize: "0.82rem" }}>
                    {tr.allergenRiskRecipes.map((r) => (
                      <div key={r.id}>
                        • <strong>{r.name}</strong> — {t("health_alerts.missing_allergen_warning") || "Alérgeno no declarado en receta"}:{" "}
                        <strong style={{ color: "#991b1b" }}>{r.missingAllergens.map(getAllergenLabel).join(", ")}</strong>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* 4. APPCC Action Plan */}
              <section style={{ border: "1px solid var(--border)", borderRadius: "12px", padding: "0.9rem 1rem" }}>
                <h4 style={{ margin: "0 0 0.65rem 0", fontSize: "0.9rem", fontWeight: 800, display: "flex", alignItems: "center", gap: "0.45rem", color: "var(--text-main)" }}>
                  <AlertTriangle size={16} style={{ color: "var(--corp-green)" }} />
                  4. {t("health_alerts.impact_sec_plan") || "Plan de actuación APPCC recomendado"}
                </h4>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                  {(impactData.actionPlan || []).map((step, i) => {
                    const st = PRIORITY_STYLE[step.priority] || PRIORITY_STYLE.LOW;
                    return (
                      <div
                        key={step.code || i}
                        style={{
                          background: st.bg,
                          border: `1px solid ${st.border}`,
                          borderRadius: "10px",
                          padding: "0.65rem 0.85rem",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", marginBottom: "0.2rem" }}>
                          <strong style={{ fontSize: "0.84rem", color: st.text }}>{step.title}</strong>
                          <span style={{ fontSize: "0.7rem", fontWeight: 800, textTransform: "uppercase", color: st.text }}>
                            {st.label}
                          </span>
                        </div>
                        <p style={{ margin: 0, fontSize: "0.81rem", color: "#334155", lineHeight: 1.45 }}>
                          {step.description}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* 5. Audit Verification Form + PDF Download */}
              <form
                onSubmit={handleSaveVerification}
                style={{
                  background: "#f8fafc",
                  border: "1px solid #cbd5e1",
                  borderRadius: "12px",
                  padding: "1rem 1.1rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.75rem",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
                  <h4 style={{ margin: 0, fontSize: "0.92rem", fontWeight: 800, color: "var(--text-main)" }}>
                    5. {t("health_alerts.impact_sec_audit") || "Registro de verificación para auditoría de Sanidad"}
                  </h4>
                  {alert?.sourceUrl && (
                    <a
                      href={alert.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.3rem",
                        fontSize: "0.8rem",
                        fontWeight: 700,
                        color: "var(--corp-green)",
                        textDecoration: "none",
                      }}
                    >
                      <ExternalLink size={14} />
                      {t("health_alerts.open_source") || "Abrir fuente oficial"}
                    </a>
                  )}
                </div>

                <div>
                  <label className="input-label" style={{ fontWeight: 700, fontSize: "0.82rem" }}>
                    {t("health_alerts.outcome_label") || "Resultado tras comprobación física"}
                  </label>
                  <select
                    className="input-field"
                    value={verificationOutcome}
                    onChange={(e) => setVerificationOutcome(e.target.value)}
                    style={{ width: "100%" }}
                  >
                    <option value="NOT_AFFECTED">
                      {t("health_alerts.outcome_not_affected") || "No afectado tras comprobación física"}
                    </option>
                    <option value="PREVENTIVE_CHECK">
                      {t("health_alerts.outcome_preventive") || "Revisión preventiva completada"}
                    </option>
                    <option value="QUARANTINED">
                      {t("health_alerts.outcome_quarantined") || "Producto inmovilizado en almacén"}
                    </option>
                    <option value="WITHDRAWAL_INITIATED">
                      {t("health_alerts.outcome_withdrawal") || "Retirada y aviso a clientes iniciados"}
                    </option>
                  </select>
                </div>

                <div>
                  <label className="input-label" style={{ fontWeight: 700, fontSize: "0.82rem" }}>
                    {t("health_alerts.corrective_actions_label") || "Acciones correctoras / observaciones de verificación"}
                  </label>
                  <textarea
                    className="input-field"
                    rows={3}
                    value={correctiveActions}
                    onChange={(e) => setCorrectiveActions(e.target.value)}
                    placeholder={
                      t("health_alerts.corrective_actions_placeholder") ||
                      "Ej.: Comprobados físicamente todos los lotes en cámara 1 y almacén seco; ninguno coincide con los lotes afectados por la alerta..."
                    }
                    style={{ width: "100%", resize: "vertical" }}
                  />
                </div>

                <div
                  style={{
                    fontSize: "0.74rem",
                    color: "#475569",
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "0.4rem",
                    lineHeight: 1.4,
                  }}
                >
                  <Scale size={14} style={{ flexShrink: 0, marginTop: "2px" }} />
                  <span>
                    {t("health_alerts.impact_disclaimer_short") ||
                      "Este informe recoge el rastreo automático orientativo y las comprobaciones declaradas por el operador, quien asume la responsabilidad de la verificación física y del cumplimiento APPCC."}
                  </span>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.65rem", paddingTop: "0.25rem" }}>
                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.45rem",
                      padding: "0.58rem 1rem",
                      borderRadius: "9px",
                      border: "1px solid var(--border)",
                      background: "#ffffff",
                      color: "var(--text-main)",
                      fontWeight: 700,
                      fontSize: "0.84rem",
                      cursor: "pointer",
                    }}
                  >
                    <FileDown size={16} style={{ color: "var(--corp-green)" }} />
                    {t("health_alerts.download_audit_pdf") || "Descargar informe PDF (Sanidad)"}
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.45rem",
                      padding: "0.58rem 1.15rem",
                      borderRadius: "9px",
                      border: "1px solid var(--corp-green)",
                      background: "var(--corp-green)",
                      color: "#ffffff",
                      fontWeight: 700,
                      fontSize: "0.84rem",
                      cursor: saving ? "wait" : "pointer",
                    }}
                  >
                    {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                    {saving
                      ? t("health_alerts.saving_verification") || "Guardando..."
                      : t("health_alerts.save_verification") || "Guardar verificación y marcar revisada"}
                  </button>
                </div>
              </form>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
