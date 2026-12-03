"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  X, Package, Plus, Edit, Trash2, Loader2, AlertCircle, CheckCircle2, Info, Calendar, Layers, Settings
} from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nContext";
import ManagePackagingComponentsModal from "@/components/ManagePackagingComponentsModal";

function roundQty(val) {
  return Math.round(val * 10000) / 10000;
}

function formatNum(val, locale = "es") {
  if (val === null || val === undefined || isNaN(Number(val))) return "-";
  const num = roundQty(Number(val));
  try {
    return num.toLocaleString(locale === "en" ? "en-US" : `${locale}-${locale.toUpperCase()}`, {
      maximumFractionDigits: 4
    });
  } catch {
    return num.toString();
  }
}

export default function ElaborationPackagingModal({
  elaboration,
  onClose,
  onUpdated
}) {
  const { t, locale } = useI18n();

  const [packagings, setPackagings] = useState(
    Array.isArray(elaboration?.packagings) ? elaboration.packagings : []
  );
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [weightPerUnit, setWeightPerUnit] = useState("");
  const [units, setUnits] = useState("");
  const [selectedComponents, setSelectedComponents] = useState([]); // [{ rowId, existingUsageId?, componentId, name, requiresLot, requiresQuantity, lot, quantity }]
  const [componentToAddId, setComponentToAddId] = useState("");

  const [availableComponents, setAvailableComponents] = useState([]);
  const [loadingComponents, setLoadingComponents] = useState(false);
  const [isManageComponentsOpen, setIsManageComponentsOpen] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  const quantityUnit = (elaboration?.quantityUnit || "").trim();
  const displayUnit = quantityUnit || (t("elaboration_packaging.default_unit") || "ud");

  const totalProduced = useMemo(() => {
    const raw = elaboration?.quantityProduced?.toString().trim().replace(",", ".");
    const parsed = raw ? parseFloat(raw) : NaN;
    return !isNaN(parsed) && parsed > 0 ? parsed : null;
  }, [elaboration?.quantityProduced]);

  const totalPackaged = useMemo(() => {
    return roundQty(
      (packagings || []).reduce((sum, p) => sum + (Number(p.totalQuantity) || 0), 0)
    );
  }, [packagings]);

  const totalUnitsPackaged = useMemo(() => {
    return (packagings || []).reduce((sum, p) => sum + (Number(p.units) || 0), 0);
  }, [packagings]);

  const remainingToPackage = useMemo(() => {
    if (totalProduced === null) return null;
    return roundQty(totalProduced - totalPackaged);
  }, [totalProduced, totalPackaged]);

  const previewTotal = useMemo(() => {
    const w = parseFloat(weightPerUnit.toString().replace(",", "."));
    const u = parseInt(units.toString(), 10);
    if (!isNaN(w) && w > 0 && !isNaN(u) && u > 0) {
      return roundQty(w * u);
    }
    return null;
  }, [weightPerUnit, units]);

  const fetchPackagings = async () => {
    if (!elaboration?.id) return;
    try {
      setLoading(true);
      const res = await fetch(`/api/client/elaborations/${elaboration.id}/packaging?t=${Date.now()}`);
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.data)) {
        setPackagings(data.data);
      }
    } catch (err) {
      console.error("Error fetching packagings:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchAvailableComponents = async () => {
    try {
      setLoadingComponents(true);
      const res = await fetch(`/api/client/packaging-components?t=${Date.now()}`);
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.data)) {
        setAvailableComponents(data.data);
      }
    } catch (err) {
      console.error("Error fetching packaging components:", err);
    } finally {
      setLoadingComponents(false);
    }
  };

  useEffect(() => {
    fetchPackagings();
    fetchAvailableComponents();
  }, [elaboration?.id]);

  // Keep selectedComponents synced if the user edits/deletes a component in ManagePackagingComponentsModal
  const handleGlobalComponentsUpdated = (newList, meta = {}) => {
    setAvailableComponents(newList);
    const compMap = new Map(newList.map((c) => [c.id, c]));
    setSelectedComponents((prev) =>
      prev
        .map((row) => {
          if (row.componentId) {
            const updated = compMap.get(row.componentId);
            if (updated) {
              return {
                ...row,
                name: updated.name,
                requiresLot: Boolean(updated.requiresLot),
                requiresQuantity: Boolean(updated.requiresQuantity)
              };
            }
            // If deleted globally and wasn't already saved on an existing packaging, drop it
            if (!row.existingUsageId) return null;
            return { ...row, componentId: null };
          }
          return row;
        })
        .filter(Boolean)
    );
    if (componentToAddId && !compMap.has(parseInt(componentToAddId, 10))) {
      setComponentToAddId("");
    }
    if (meta?.edited) {
      fetchPackagings();
      if (onUpdated) onUpdated();
    }
  };

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setWeightPerUnit("");
    setUnits("");
    setSelectedComponents([]);
    setComponentToAddId("");
    setErrorMsg("");
  };

  const handleOpenNewForm = () => {
    setEditingId(null);
    setWeightPerUnit("");
    setUnits("");
    setSelectedComponents([]);
    setComponentToAddId("");
    setErrorMsg("");
    setShowForm(true);
  };

  const handleStartEdit = (pkg) => {
    setErrorMsg("");
    setEditingId(pkg.id);
    setWeightPerUnit(pkg.weightPerUnit != null ? pkg.weightPerUnit.toString() : "");
    setUnits(pkg.units != null ? pkg.units.toString() : "");

    const compMap = new Map(availableComponents.map((c) => [c.id, c]));
    const mapped = (pkg.components || []).map((u, idx) => {
      const master = u.componentId ? compMap.get(u.componentId) || u.component : null;
      return {
        rowId: `existing-${u.id}-${idx}`,
        existingUsageId: u.id,
        componentId: master ? master.id : u.componentId || null,
        name: master ? master.name : u.name,
        requiresLot: master ? Boolean(master.requiresLot) : Boolean(u.lot),
        requiresQuantity: master ? Boolean(master.requiresQuantity) : Boolean(u.quantity),
        lot: u.lot || "",
        quantity: u.quantity || ""
      };
    });
    setSelectedComponents(mapped);
    setComponentToAddId("");
    setShowForm(true);
  };

  const handleAddComponentRow = () => {
    if (!componentToAddId) return;
    const compId = parseInt(componentToAddId, 10);
    const master = availableComponents.find((c) => c.id === compId);
    if (!master) return;

    setSelectedComponents((prev) => [
      ...prev,
      {
        rowId: `new-${Date.now()}-${Math.random()}`,
        componentId: master.id,
        name: master.name,
        requiresLot: Boolean(master.requiresLot),
        requiresQuantity: Boolean(master.requiresQuantity),
        lot: "",
        quantity: ""
      }
    ]);
    setComponentToAddId("");
  };

  const handleUpdateComponentRow = (rowId, field, value) => {
    setSelectedComponents((prev) =>
      prev.map((row) => (row.rowId === rowId ? { ...row, [field]: value } : row))
    );
  };

  const handleRemoveComponentRow = (rowId) => {
    setSelectedComponents((prev) => prev.filter((row) => row.rowId !== rowId));
  };

  const handleSavePackaging = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    const parsedWeight = parseFloat(weightPerUnit.toString().replace(",", "."));
    const parsedUnits = parseInt(units.toString(), 10);

    if (isNaN(parsedWeight) || parsedWeight <= 0) {
      setErrorMsg(
        t("elaboration_packaging.invalid_weight") ||
          "El peso por unidad debe ser un número mayor que 0."
      );
      return;
    }

    if (isNaN(parsedUnits) || parsedUnits <= 0 || !Number.isInteger(Number(units))) {
      setErrorMsg(
        t("elaboration_packaging.invalid_units") ||
          "Las unidades envasadas deben ser un número entero mayor que 0."
      );
      return;
    }

    setSubmitting(true);
    try {
      const url = editingId
        ? `/api/client/elaborations/${elaboration.id}/packaging/${editingId}`
        : `/api/client/elaborations/${elaboration.id}/packaging`;
      const method = editingId ? "PUT" : "POST";

      const componentsPayload = selectedComponents.map((row) => ({
        componentId: row.componentId,
        existingUsageId: row.existingUsageId || undefined,
        lot: row.requiresLot ? row.lot.trim() : null,
        quantity: row.requiresQuantity ? row.quantity.trim() : null
      }));

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          weightPerUnit: parsedWeight,
          units: parsedUnits,
          components: componentsPayload
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || t("alerts.request_error") || "Error al guardar el envasado");
      }

      if (Array.isArray(data.data)) {
        setPackagings(data.data);
      }
      resetForm();
      if (onUpdated) onUpdated(data.data);
    } catch (err) {
      setErrorMsg(err.message || t("alerts.connection_error") || "Error de conexión");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeletePackaging = async (pkg) => {
    const confirmMsg =
      t("elaboration_packaging.confirm_delete") ||
      "¿Estás seguro de que deseas eliminar este registro de envasado?";
    if (!window.confirm(confirmMsg)) return;

    setDeletingId(pkg.id);
    setErrorMsg("");
    try {
      const res = await fetch(`/api/client/elaborations/${elaboration.id}/packaging/${pkg.id}`, {
        method: "DELETE"
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || t("alerts.request_error") || "Error al eliminar el envasado");
      }

      if (Array.isArray(data.data)) {
        setPackagings(data.data);
      }
      if (editingId === pkg.id) {
        resetForm();
      }
      if (onUpdated) onUpdated(data.data);
    } catch (err) {
      setErrorMsg(err.message || t("alerts.connection_error") || "Error de conexión");
    } finally {
      setDeletingId(null);
    }
  };

  const formatDateTime = (dateVal) => {
    if (!dateVal) return "-";
    try {
      const d = new Date(dateVal);
      return d.toLocaleString(locale === "en" ? "en-US" : `${locale}-${locale.toUpperCase()}`, {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch {
      return String(dateVal);
    }
  };

  return (
    <>
      <div
        style={{
          position: "fixed",
          inset: 0,
          backgroundColor: "rgba(15, 23, 42, 0.65)",
          backdropFilter: "blur(4px)",
          zIndex: 1060,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "1rem"
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          style={{
            background: "white",
            borderRadius: "1.25rem",
            maxWidth: "700px",
            width: "100%",
            maxHeight: "90vh",
            display: "flex",
            flexDirection: "column",
            boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
            border: "1px solid #e2e8f0",
            overflow: "hidden"
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: "1.25rem 1.75rem",
              borderBottom: "1px solid #f1f5f9",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              background: "#ffffff"
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              <div
                style={{
                  padding: "0.5rem",
                  borderRadius: "0.65rem",
                  background: "rgba(66, 98, 22, 0.1)",
                  color: "var(--corp-green)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}
              >
                <Package size={22} />
              </div>
              <div>
                <h3
                  style={{
                    fontSize: "1.15rem",
                    fontWeight: "800",
                    color: "var(--text-main)",
                    margin: 0
                  }}
                >
                  {t("elaboration_packaging.modal_title") || "Envasado de elaboración"}
                </h3>
                <p
                  style={{
                    fontSize: "0.82rem",
                    color: "#64748b",
                    margin: "0.2rem 0 0 0"
                  }}
                >
                  <strong>{t("traceability_form.elaboration_title") || "Lote"}:</strong>{" "}
                  {elaboration?.name}
                  {elaboration?.recipe?.name ? ` • ${elaboration.recipe.name}` : ""}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              style={{
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: "0.6rem",
                width: "36px",
                height: "36px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                color: "#64748b",
                transition: "all 0.15s ease"
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.background = "#f1f5f9";
                e.currentTarget.style.color = "#0f172a";
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.background = "#f8fafc";
                e.currentTarget.style.color = "#64748b";
              }}
            >
              <X size={18} />
            </button>
          </div>

          {/* Body */}
          <div
            style={{
              padding: "1.5rem 1.75rem",
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
              gap: "1.25rem"
            }}
          >
            {/* Summary KPI cards */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                gap: "0.85rem"
              }}
            >
              {/* Total produced */}
              <div
                style={{
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: "0.85rem",
                  padding: "0.9rem 1rem"
                }}
              >
                <div
                  style={{
                    fontSize: "0.75rem",
                    fontWeight: "700",
                    color: "#64748b",
                    textTransform: "uppercase",
                    letterSpacing: "0.03em",
                    marginBottom: "0.35rem"
                  }}
                >
                  {t("elaboration_packaging.total_produced_label") || "Cantidad elaborada"}
                </div>
                <div
                  style={{
                    fontSize: "1.2rem",
                    fontWeight: "800",
                    color: "var(--text-main)"
                  }}
                >
                  {totalProduced !== null
                    ? `${formatNum(totalProduced, locale)} ${displayUnit}`
                    : t("elaboration_packaging.not_specified") || "No especificada"}
                </div>
              </div>

              {/* Total packaged */}
              <div
                style={{
                  background: "#f0fdf4",
                  border: "1px solid #bbf7d0",
                  borderRadius: "0.85rem",
                  padding: "0.9rem 1rem"
                }}
              >
                <div
                  style={{
                    fontSize: "0.75rem",
                    fontWeight: "700",
                    color: "#15803d",
                    textTransform: "uppercase",
                    letterSpacing: "0.03em",
                    marginBottom: "0.35rem"
                  }}
                >
                  {t("elaboration_packaging.total_packaged_label") || "Total envasado"}
                </div>
                <div
                  style={{
                    fontSize: "1.2rem",
                    fontWeight: "800",
                    color: "#166534"
                  }}
                >
                  {formatNum(totalPackaged, locale)} {displayUnit}
                </div>
                {totalUnitsPackaged > 0 && (
                  <div style={{ fontSize: "0.75rem", color: "#15803d", marginTop: "0.15rem", fontWeight: "600" }}>
                    {totalUnitsPackaged} {t("elaboration_packaging.units_short") || "uds"}
                  </div>
                )}
              </div>

              {/* Remaining to package */}
              <div
                style={{
                  background:
                    remainingToPackage === null
                      ? "#f8fafc"
                      : remainingToPackage === 0
                      ? "#ecfdf5"
                      : remainingToPackage < 0
                      ? "#fef2f2"
                      : "#eff6ff",
                  border:
                    remainingToPackage === null
                      ? "1px solid #e2e8f0"
                      : remainingToPackage === 0
                      ? "1px solid #a7f3d0"
                      : remainingToPackage < 0
                      ? "1px solid #fecaca"
                      : "1px solid #bfdbfe",
                  borderRadius: "0.85rem",
                  padding: "0.9rem 1rem"
                }}
              >
                <div
                  style={{
                    fontSize: "0.75rem",
                    fontWeight: "700",
                    color:
                      remainingToPackage === null
                        ? "#64748b"
                        : remainingToPackage === 0
                        ? "#047857"
                        : remainingToPackage < 0
                        ? "#b91c1c"
                        : "#1d4ed8",
                    textTransform: "uppercase",
                    letterSpacing: "0.03em",
                    marginBottom: "0.35rem"
                  }}
                >
                  {t("elaboration_packaging.remaining_label") || "Queda por envasar"}
                </div>
                <div
                  style={{
                    fontSize: "1.2rem",
                    fontWeight: "800",
                    color:
                      remainingToPackage === null
                        ? "#64748b"
                        : remainingToPackage === 0
                        ? "#065f46"
                        : remainingToPackage < 0
                        ? "#991b1b"
                        : "#1e40af",
                    display: "flex",
                    alignItems: "center",
                    gap: "0.35rem"
                  }}
                >
                  {remainingToPackage !== null ? (
                    <>
                      {remainingToPackage === 0 && <CheckCircle2 size={18} color="#059669" />}
                      <span>
                        {formatNum(remainingToPackage, locale)} {displayUnit}
                      </span>
                    </>
                  ) : (
                    <span>—</span>
                  )}
                </div>
                {remainingToPackage !== null && remainingToPackage < 0 && (
                  <div style={{ fontSize: "0.72rem", color: "#b91c1c", marginTop: "0.15rem", fontWeight: "600" }}>
                    {t("elaboration_packaging.exceeded_warning") || "Supera la cantidad elaborada"}
                  </div>
                )}
                {remainingToPackage === 0 && (
                  <div style={{ fontSize: "0.72rem", color: "#047857", marginTop: "0.15rem", fontWeight: "600" }}>
                    {t("elaboration_packaging.completed_badge") || "Todo envasado"}
                  </div>
                )}
              </div>
            </div>

            {errorMsg && (
              <div
                style={{
                  padding: "0.85rem 1rem",
                  borderRadius: "0.75rem",
                  background: "#fef2f2",
                  border: "1px solid #fecaca",
                  color: "#991b1b",
                  fontSize: "0.85rem",
                  display: "flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  fontWeight: "600"
                }}
              >
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Create new packaging button or Create/Edit form */}
            {!showForm ? (
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button
                  type="button"
                  onClick={handleOpenNewForm}
                  className="btn-primary"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.45rem",
                    padding: "0.6rem 1.2rem",
                    fontSize: "0.9rem",
                    fontWeight: "700",
                    borderRadius: "0.65rem"
                  }}
                >
                  <Plus size={18} />
                  <span>{t("elaboration_packaging.new_packaging_btn") || "Crear nuevo envasado"}</span>
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleSavePackaging}
                style={{
                  background: editingId ? "#f0f9ff" : "#f8fafc",
                  border: editingId ? "1.5px solid #7dd3fc" : "1.5px solid rgba(66, 98, 22, 0.25)",
                  borderRadius: "1rem",
                  padding: "1.25rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "1rem"
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center"
                  }}
                >
                  <h4
                    style={{
                      margin: 0,
                      fontSize: "0.98rem",
                      fontWeight: "800",
                      color: editingId ? "#0369a1" : "var(--corp-green)",
                      display: "flex",
                      alignItems: "center",
                      gap: "0.4rem"
                    }}
                  >
                    {editingId ? <Edit size={16} /> : <Plus size={16} />}
                    <span>
                      {editingId
                        ? t("elaboration_packaging.edit_packaging_title") || "Editar envasado"
                        : t("elaboration_packaging.new_packaging_title") || "Nuevo envasado"}
                    </span>
                  </h4>
                  <button
                    type="button"
                    onClick={resetForm}
                    style={{
                      background: "none",
                      border: "none",
                      color: "#64748b",
                      cursor: "pointer",
                      fontSize: "0.8rem",
                      fontWeight: "600",
                      textDecoration: "underline"
                    }}
                  >
                    {t("common.cancel") || "Cancelar"}
                  </button>
                </div>

                {/* Explanatory example callout */}
                <div
                  style={{
                    background: "#eff6ff",
                    border: "1px solid #bfdbfe",
                    borderRadius: "0.75rem",
                    padding: "0.8rem 1rem",
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "0.6rem",
                    fontSize: "0.83rem",
                    color: "#1e3a8a",
                    lineHeight: "1.45"
                  }}
                >
                  <Info size={16} color="#2563eb" style={{ flexShrink: 0, marginTop: "2px" }} />
                  <span>
                    {t("elaboration_packaging.form_help_example") ||
                      "Indica el peso por unidad y el número de unidades envasadas. Por ejemplo, si la unidad de medida es kg y haces 30 unidades de 1 kg, en «Peso por unidad» pondrás 1 y en «Unidades envasadas» pondrás 30."}
                  </span>
                </div>

                {/* Weight & Units fields */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                    gap: "1rem"
                  }}
                >
                  {/* Peso por unidad */}
                  <div>
                    <label
                      className="label"
                      style={{
                        display: "block",
                        fontSize: "0.82rem",
                        fontWeight: "700",
                        color: "var(--text-main)",
                        marginBottom: "0.4rem"
                      }}
                    >
                      {t("elaboration_packaging.weight_per_unit_label") || "Peso por unidad"}{" "}
                      <span style={{ color: "#ef4444" }}>*</span>
                    </label>
                    <div style={{ display: "flex", alignItems: "stretch" }}>
                      <input
                        type="number"
                        step="any"
                        min="0.0001"
                        required
                        className="input-field"
                        value={weightPerUnit}
                        onChange={(e) => setWeightPerUnit(e.target.value)}
                        placeholder={t("elaboration_packaging.weight_per_unit_placeholder") || "Ej: 1"}
                        style={{
                          margin: 0,
                          borderTopRightRadius: 0,
                          borderBottomRightRadius: 0,
                          flex: 1,
                          minWidth: 0
                        }}
                      />
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: "0 0.85rem",
                          background: "#e2e8f0",
                          border: "1px solid var(--border)",
                          borderLeft: "none",
                          borderTopRightRadius: "0.5rem",
                          borderBottomRightRadius: "0.5rem",
                          fontSize: "0.85rem",
                          fontWeight: "700",
                          color: "#334155",
                          whiteSpace: "nowrap"
                        }}
                      >
                        {displayUnit}
                      </span>
                    </div>
                  </div>

                  {/* Unidades envasadas */}
                  <div>
                    <label
                      className="label"
                      style={{
                        display: "block",
                        fontSize: "0.82rem",
                        fontWeight: "700",
                        color: "var(--text-main)",
                        marginBottom: "0.4rem"
                      }}
                    >
                      {t("elaboration_packaging.units_packaged_label") || "Unidades envasadas"}{" "}
                      <span style={{ color: "#ef4444" }}>*</span>
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      required
                      className="input-field"
                      value={units}
                      onChange={(e) => setUnits(e.target.value)}
                      placeholder={t("elaboration_packaging.units_packaged_placeholder") || "Ej: 30"}
                      style={{ margin: 0, width: "100%" }}
                    />
                  </div>
                </div>

                {/* Live calculation preview */}
                {previewTotal !== null && (
                  <div
                    style={{
                      background: "white",
                      border: "1px dashed #94a3b8",
                      borderRadius: "0.65rem",
                      padding: "0.7rem 0.95rem",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "0.5rem",
                      fontSize: "0.85rem"
                    }}
                  >
                    <span style={{ color: "#475569", fontWeight: "600" }}>
                      {t("elaboration_packaging.record_total_preview") || "Total de este envasado"}:
                    </span>
                    <span style={{ fontWeight: "800", color: "var(--corp-green)", fontSize: "0.95rem" }}>
                      {formatNum(previewTotal, locale)} {displayUnit}
                    </span>
                  </div>
                )}

                {/* Components Section inside Form */}
                <div
                  style={{
                    borderTop: "1px solid #e2e8f0",
                    paddingTop: "1rem",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.75rem"
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "0.5rem"
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                      <Layers size={15} color="#2563eb" />
                      <span style={{ fontSize: "0.88rem", fontWeight: "800", color: "var(--text-main)" }}>
                        {t("elaboration_packaging.components_section_title") || "Componentes del envasado"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsManageComponentsOpen(true)}
                      style={{
                        background: "none",
                        border: "none",
                        padding: 0,
                        color: "#2563eb",
                        fontSize: "0.8rem",
                        fontWeight: "700",
                        cursor: "pointer",
                        textDecoration: "underline",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.3rem"
                      }}
                    >
                      <Settings size={13} />
                      <span>
                        {t("elaboration_packaging.manage_components_link") ||
                          "Gestionar componentes disponibles"}
                      </span>
                    </button>
                  </div>

                  {/* Selector to add an existing component */}
                  {loadingComponents ? (
                    <div style={{ fontSize: "0.82rem", color: "#64748b", display: "flex", alignItems: "center", gap: "0.4rem" }}>
                      <Loader2 size={14} className="animate-spin" />
                      <span>{t("common.loading") || "Cargando..."}</span>
                    </div>
                  ) : availableComponents.length === 0 ? (
                    <div
                      style={{
                        background: "white",
                        border: "1px dashed #cbd5e1",
                        borderRadius: "0.65rem",
                        padding: "0.75rem 0.9rem",
                        fontSize: "0.82rem",
                        color: "#475569",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: "0.5rem"
                      }}
                    >
                      <span>
                        {t("elaboration_packaging.no_available_components_hint") ||
                          "No tienes componentes creados todavía. Crea uno antes de poder añadirlo."}
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsManageComponentsOpen(true)}
                        style={{
                          background: "#eff6ff",
                          border: "1px solid #bfdbfe",
                          color: "#1d4ed8",
                          borderRadius: "0.45rem",
                          padding: "0.3rem 0.65rem",
                          fontSize: "0.78rem",
                          fontWeight: "700",
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.3rem"
                        }}
                      >
                        <Plus size={13} />
                        <span>{t("elaboration_packaging.create_first_component_btn") || "Crear componente"}</span>
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: "flex", gap: "0.5rem", alignItems: "stretch", flexWrap: "wrap" }}>
                      <select
                        className="input-field"
                        value={componentToAddId}
                        onChange={(e) => setComponentToAddId(e.target.value)}
                        style={{
                          margin: 0,
                          flex: "1 1 220px",
                          fontSize: "0.86rem",
                          appearance: "auto",
                          background: "white"
                        }}
                      >
                        <option value="">
                          {t("elaboration_packaging.select_component_placeholder") ||
                            "Selecciona un componente existente..."}
                        </option>
                        {availableComponents.map((comp) => (
                          <option key={comp.id} value={comp.id.toString()}>
                            {comp.name}
                            {comp.requiresLot || comp.requiresQuantity
                              ? ` (${[
                                  comp.requiresLot ? (t("elaboration_packaging.lot_short") || "Lote") : null,
                                  comp.requiresQuantity ? (t("elaboration_packaging.quantity_short") || "Cantidad") : null
                                ]
                                  .filter(Boolean)
                                  .join(" + ")})`
                              : ""}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleAddComponentRow}
                        disabled={!componentToAddId}
                        style={{
                          background: componentToAddId ? "#2563eb" : "#cbd5e1",
                          color: "white",
                          border: "none",
                          borderRadius: "0.5rem",
                          padding: "0 0.95rem",
                          minHeight: "38px",
                          fontSize: "0.84rem",
                          fontWeight: "700",
                          cursor: componentToAddId ? "pointer" : "not-allowed",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.35rem"
                        }}
                      >
                        <Plus size={15} />
                        <span>{t("elaboration_packaging.add_component_btn") || "Añadir"}</span>
                      </button>
                    </div>
                  )}

                  {/* Selected components rows */}
                  {selectedComponents.length > 0 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.55rem" }}>
                      {selectedComponents.map((row) => (
                        <div
                          key={row.rowId}
                          style={{
                            background: "white",
                            border: "1px solid #cbd5e1",
                            borderRadius: "0.7rem",
                            padding: "0.75rem 0.9rem",
                            display: "flex",
                            flexDirection: "column",
                            gap: "0.55rem"
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              gap: "0.5rem"
                            }}
                          >
                            <span style={{ fontWeight: "700", fontSize: "0.88rem", color: "var(--text-main)" }}>
                              {row.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveComponentRow(row.rowId)}
                              title={t("common.delete") || "Quitar"}
                              style={{
                                background: "#fef2f2",
                                border: "1px solid #fecaca",
                                color: "#dc2626",
                                borderRadius: "0.4rem",
                                padding: "0.22rem 0.4rem",
                                cursor: "pointer",
                                display: "inline-flex",
                                alignItems: "center"
                              }}
                            >
                              <X size={13} />
                            </button>
                          </div>

                          {(row.requiresLot || row.requiresQuantity) ? (
                            <div
                              style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                                gap: "0.65rem"
                              }}
                            >
                              {row.requiresLot && (
                                <div>
                                  <label
                                    style={{
                                      display: "block",
                                      fontSize: "0.75rem",
                                      fontWeight: "700",
                                      color: "#475569",
                                      marginBottom: "0.25rem"
                                    }}
                                  >
                                    {t("elaboration_packaging.component_lot_label") || "Número de lote"}
                                  </label>
                                  <input
                                    type="text"
                                    className="input-field"
                                    value={row.lot}
                                    onChange={(e) => handleUpdateComponentRow(row.rowId, "lot", e.target.value)}
                                    placeholder={t("elaboration_packaging.component_lot_placeholder") || "Ej: L-2026-01"}
                                    style={{ margin: 0, width: "100%", padding: "0.45rem 0.65rem", fontSize: "0.84rem" }}
                                  />
                                </div>
                              )}
                              {row.requiresQuantity && (
                                <div>
                                  <label
                                    style={{
                                      display: "block",
                                      fontSize: "0.75rem",
                                      fontWeight: "700",
                                      color: "#475569",
                                      marginBottom: "0.25rem"
                                    }}
                                  >
                                    {t("elaboration_packaging.component_quantity_label") || "Cantidad"}
                                  </label>
                                  <input
                                    type="text"
                                    className="input-field"
                                    value={row.quantity}
                                    onChange={(e) => handleUpdateComponentRow(row.rowId, "quantity", e.target.value)}
                                    placeholder={t("elaboration_packaging.component_quantity_placeholder") || "Ej: 30"}
                                    style={{ margin: 0, width: "100%", padding: "0.45rem 0.65rem", fontSize: "0.84rem" }}
                                  />
                                </div>
                              )}
                            </div>
                          ) : (
                            <span style={{ fontSize: "0.75rem", color: "#64748b" }}>
                              {t("elaboration_packaging.component_no_extra_needed") ||
                                "Este componente no requiere lote ni cantidad."}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Form actions */}
                <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.65rem", paddingTop: "0.25rem" }}>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="btn-secondary"
                    style={{ padding: "0.55rem 1.1rem", fontSize: "0.85rem" }}
                    disabled={submitting}
                  >
                    {t("common.cancel") || "Cancelar"}
                  </button>
                  <button
                    type="submit"
                    className="btn-primary"
                    style={{
                      padding: "0.55rem 1.25rem",
                      fontSize: "0.85rem",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.4rem"
                    }}
                    disabled={submitting}
                  >
                    {submitting ? (
                      <>
                        <Loader2 size={15} className="animate-spin" />
                        <span>{t("common.saving") || "Guardando..."}</span>
                      </>
                    ) : (
                      <span>
                        {editingId
                          ? t("elaboration_packaging.save_changes_btn") || "Guardar cambios"
                          : t("elaboration_packaging.save_btn") || "Guardar envasado"}
                      </span>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* Existing packagings list */}
            <div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "0.65rem"
                }}
              >
                <h4
                  style={{
                    margin: 0,
                    fontSize: "0.92rem",
                    fontWeight: "800",
                    color: "var(--text-main)"
                  }}
                >
                  {t("elaboration_packaging.records_list_title") || "Envasados realizados"}{" "}
                  <span style={{ color: "#64748b", fontWeight: "600" }}>
                    ({packagings.length})
                  </span>
                </h4>
              </div>

              {loading ? (
                <div
                  style={{
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                    padding: "2rem",
                    color: "#64748b",
                    gap: "0.5rem"
                  }}
                >
                  <Loader2 size={20} className="animate-spin" />
                  <span>{t("common.loading") || "Cargando..."}</span>
                </div>
              ) : packagings.length === 0 ? (
                <div
                  style={{
                    background: "#f8fafc",
                    border: "1px dashed #cbd5e1",
                    borderRadius: "0.85rem",
                    padding: "2rem 1.25rem",
                    textAlign: "center",
                    color: "#64748b"
                  }}
                >
                  <Package size={28} style={{ margin: "0 auto 0.5rem", opacity: 0.5 }} />
                  <p style={{ margin: 0, fontSize: "0.9rem", fontWeight: "600" }}>
                    {t("elaboration_packaging.empty_state") ||
                      "Todavía no se ha registrado ningún envasado para esta elaboración."}
                  </p>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
                  {packagings.map((pkg) => (
                    <div
                      key={pkg.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        gap: "1rem",
                        padding: "0.9rem 1rem",
                        background: editingId === pkg.id ? "#f0f9ff" : "#ffffff",
                        border: editingId === pkg.id ? "1.5px solid #7dd3fc" : "1px solid #e2e8f0",
                        borderRadius: "0.8rem",
                        flexWrap: "wrap"
                      }}
                    >
                      <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem", flex: 1, minWidth: "200px" }}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "0.5rem",
                            flexWrap: "wrap"
                          }}
                        >
                          <span
                            style={{
                              fontWeight: "800",
                              fontSize: "0.95rem",
                              color: "var(--text-main)"
                            }}
                          >
                            {pkg.units}{" "}
                            {t("elaboration_packaging.units_label_inline") || "uds"} ×{" "}
                            {formatNum(pkg.weightPerUnit, locale)} {displayUnit}
                          </span>
                          <span
                            style={{
                              padding: "0.15rem 0.55rem",
                              borderRadius: "9999px",
                              background: "rgba(66, 98, 22, 0.1)",
                              color: "var(--corp-green)",
                              fontSize: "0.8rem",
                              fontWeight: "800"
                            }}
                          >
                            = {formatNum(pkg.totalQuantity, locale)} {displayUnit}
                          </span>
                        </div>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "0.35rem",
                            fontSize: "0.76rem",
                            color: "#64748b"
                          }}
                        >
                          <Calendar size={12} />
                          <span>{formatDateTime(pkg.date || pkg.createdAt)}</span>
                        </div>

                        {/* Components tags */}
                        {Array.isArray(pkg.components) && pkg.components.length > 0 && (
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginTop: "0.25rem" }}>
                            {pkg.components.map((comp) => (
                              <span
                                key={comp.id}
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "0.3rem",
                                  padding: "0.2rem 0.55rem",
                                  borderRadius: "0.45rem",
                                  background: "#f1f5f9",
                                  border: "1px solid #cbd5e1",
                                  fontSize: "0.74rem",
                                  color: "#334155",
                                  fontWeight: "600"
                                }}
                              >
                                <Layers size={11} color="#2563eb" />
                                <strong style={{ color: "#0f172a" }}>{comp.name}</strong>
                                {comp.lot && (
                                  <span style={{ color: "#1d4ed8" }}>
                                    • {t("elaboration_packaging.lot_short") || "Lote"}: {comp.lot}
                                  </span>
                                )}
                                {comp.quantity && (
                                  <span style={{ color: "#15803d" }}>
                                    • {t("elaboration_packaging.quantity_short") || "Cant."}: {comp.quantity}
                                  </span>
                                )}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                        <button
                          type="button"
                          onClick={() => handleStartEdit(pkg)}
                          title={t("common.edit") || "Modificar"}
                          style={{
                            background: "#f8fafc",
                            border: "1px solid #cbd5e1",
                            color: "#334155",
                            padding: "0.4rem 0.55rem",
                            borderRadius: "0.5rem",
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            transition: "all 0.15s ease"
                          }}
                        >
                          <Edit size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePackaging(pkg)}
                          disabled={deletingId === pkg.id}
                          title={t("common.delete") || "Eliminar"}
                          style={{
                            background: "#fef2f2",
                            border: "1px solid #fecaca",
                            color: "#dc2626",
                            padding: "0.4rem 0.55rem",
                            borderRadius: "0.5rem",
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            transition: "all 0.15s ease"
                          }}
                        >
                          {deletingId === pkg.id ? (
                            <Loader2 size={15} className="animate-spin" />
                          ) : (
                            <Trash2 size={15} />
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div
            style={{
              padding: "1rem 1.75rem",
              borderTop: "1px solid #f1f5f9",
              display: "flex",
              justifyContent: "flex-end",
              background: "#f8fafc"
            }}
          >
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary"
              style={{ padding: "0.55rem 1.35rem", fontSize: "0.88rem", fontWeight: "700" }}
            >
              {t("common.close") || "Cerrar"}
            </button>
          </div>
        </div>
      </div>

      {/* Global Packaging Components Management Modal */}
      <ManagePackagingComponentsModal
        isOpen={isManageComponentsOpen}
        onClose={() => setIsManageComponentsOpen(false)}
        initialComponents={availableComponents}
        onComponentsUpdated={handleGlobalComponentsUpdated}
      />
    </>
  );
}
