"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Plus, Edit, Trash2, Loader2, AlertCircle, AlertTriangle, Check, Hash, Scale, Lock
} from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nContext";

export default function PackagingComponentsManager({
  initialComponents = [],
  onComponentsUpdated,
  refreshTrigger = 0
}) {
  const { t } = useI18n();
  const nameInputRef = useRef(null);

  const [components, setComponents] = useState(initialComponents);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [editingUsageCount, setEditingUsageCount] = useState(0);
  const [name, setName] = useState("");
  const [requiresLot, setRequiresLot] = useState(false);
  const [requiresQuantity, setRequiresQuantity] = useState(false);

  const getUsageCount = (comp) => {
    if (!comp) return 0;
    if (typeof comp.usageCount === "number") return comp.usageCount;
    if (typeof comp._count?.usages === "number") return comp._count.usages;
    return 0;
  };

  const fetchComponents = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/client/packaging-components?t=${Date.now()}`);
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.data)) {
        setComponents(data.data);
        if (onComponentsUpdated) onComponentsUpdated(data.data);
      }
    } catch (err) {
      console.error("Error fetching packaging components:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComponents();
  }, [refreshTrigger]);

  const handleStartEdit = (comp) => {
    setErrorMsg("");
    setEditingId(comp.id);
    setEditingUsageCount(getUsageCount(comp));
    setName(comp.name || "");
    setRequiresLot(Boolean(comp.requiresLot));
    setRequiresQuantity(Boolean(comp.requiresQuantity));
    setTimeout(() => nameInputRef.current?.focus(), 50);
  };

  const handleCancelEdit = () => {
    setErrorMsg("");
    setEditingId(null);
    setEditingUsageCount(0);
    setName("");
    setRequiresLot(false);
    setRequiresQuantity(false);
  };

  const handleSwitchToCreateInstead = () => {
    setErrorMsg("");
    setEditingId(null);
    setEditingUsageCount(0);
    setName("");
    setTimeout(() => nameInputRef.current?.focus(), 50);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMsg(
        t("elaboration_packaging.component_name_required") ||
          "El nombre del componente es obligatorio."
      );
      return;
    }

    if (editingId && editingUsageCount > 0) {
      const confirmEditMsg = (
        t("elaboration_packaging.confirm_edit_in_use_component") ||
        "Este componente ya se ha utilizado en {count} envasado(s). Modificarlo afectará a los envasados anteriores que tengan este componente. Quizás sea mejor crear un nuevo componente en lugar de modificar este. ¿Deseas continuar con la modificación?"
      ).replace("{count}", String(editingUsageCount));
      if (!window.confirm(confirmEditMsg)) {
        return;
      }
    }

    setSubmitting(true);
    try {
      const url = editingId
        ? `/api/client/packaging-components/${editingId}`
        : `/api/client/packaging-components`;
      const method = editingId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          requiresLot,
          requiresQuantity
        })
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || t("alerts.request_error") || "Error al guardar el componente");
      }

      if (Array.isArray(data.data)) {
        setComponents(data.data);
        if (onComponentsUpdated) onComponentsUpdated(data.data, { edited: Boolean(editingId) });
      }
      handleCancelEdit();
    } catch (err) {
      setErrorMsg(err.message || t("alerts.connection_error") || "Error de conexión");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (comp) => {
    const usageCount = getUsageCount(comp);
    if (usageCount > 0) {
      setErrorMsg(
        t("elaboration_packaging.cannot_delete_in_use") ||
          "No se puede eliminar este componente porque ya se ha utilizado en uno o más envasados."
      );
      return;
    }

    const confirmMsg =
      t("elaboration_packaging.confirm_delete_component") ||
      "¿Estás seguro de que deseas eliminar este componente?";
    if (!window.confirm(confirmMsg)) return;

    setDeletingId(comp.id);
    setErrorMsg("");
    try {
      const res = await fetch(`/api/client/packaging-components/${comp.id}`, {
        method: "DELETE"
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        if (data.code === "COMPONENT_IN_USE") {
          setErrorMsg(
            t("elaboration_packaging.cannot_delete_in_use") ||
              "No se puede eliminar este componente porque ya se ha utilizado en uno o más envasados."
          );
          fetchComponents();
          return;
        }
        throw new Error(data.error || t("alerts.request_error") || "Error al eliminar el componente");
      }

      if (Array.isArray(data.data)) {
        setComponents(data.data);
        if (onComponentsUpdated) onComponentsUpdated(data.data, { deleted: true });
      }
      if (editingId === comp.id) {
        handleCancelEdit();
      }
    } catch (err) {
      setErrorMsg(err.message || t("alerts.connection_error") || "Error de conexión");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      {errorMsg && (
        <div
          style={{
            padding: "0.8rem 1rem",
            borderRadius: "0.75rem",
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#991b1b",
            fontSize: "0.84rem",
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

      {/* Create / Edit form */}
      <form
        onSubmit={handleSubmit}
        style={{
          background: editingId ? "#eff6ff" : "#f8fafc",
          border: editingId ? "1.5px solid #93c5fd" : "1px solid #e2e8f0",
          borderRadius: "0.95rem",
          padding: "1.15rem",
          display: "flex",
          flexDirection: "column",
          gap: "0.9rem"
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span
            style={{
              fontSize: "0.92rem",
              fontWeight: "800",
              color: editingId ? "#1d4ed8" : "var(--text-main)",
              display: "flex",
              alignItems: "center",
              gap: "0.35rem"
            }}
          >
            {editingId ? <Edit size={15} /> : <Plus size={15} />}
            <span>
              {editingId
                ? t("elaboration_packaging.edit_component_title") || "Modificar componente"
                : t("elaboration_packaging.new_component_title") || "Nuevo componente"}
            </span>
          </span>
          {editingId && (
            <button
              type="button"
              onClick={handleCancelEdit}
              style={{
                background: "none",
                border: "none",
                color: "#2563eb",
                fontSize: "0.78rem",
                fontWeight: "700",
                cursor: "pointer",
                textDecoration: "underline"
              }}
            >
              {t("common.cancel") || "Cancelar"}
            </button>
          )}
        </div>

        {/* Warning when editing a component already used in previous packagings */}
        {editingId && editingUsageCount > 0 && (
          <div
            style={{
              background: "#fffbeb",
              border: "1.5px solid #f59e0b",
              borderRadius: "0.75rem",
              padding: "0.85rem 1rem",
              display: "flex",
              flexDirection: "column",
              gap: "0.55rem",
              color: "#92400e"
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start", gap: "0.55rem" }}>
              <AlertTriangle size={18} color="#d97706" style={{ flexShrink: 0, marginTop: "2px" }} />
              <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                <span style={{ fontWeight: "800", fontSize: "0.85rem", color: "#92400e" }}>
                  {t("elaboration_packaging.edit_in_use_warning_title") ||
                    "Atención: componente en uso"}
                </span>
                <span style={{ fontSize: "0.82rem", lineHeight: "1.45" }}>
                  {(
                    t("elaboration_packaging.edit_in_use_warning_body") ||
                    "Este componente ya se ha utilizado en {count} envasado(s). Los cambios que realices afectarán a los envasados anteriores que tengan este componente. Quizás sea mejor crear un nuevo componente en lugar de modificar este componente en uso."
                  ).replace("{count}", String(editingUsageCount))}
                </span>
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                type="button"
                onClick={handleSwitchToCreateInstead}
                style={{
                  background: "white",
                  border: "1px solid #d97706",
                  color: "#b45309",
                  borderRadius: "0.45rem",
                  padding: "0.32rem 0.7rem",
                  fontSize: "0.78rem",
                  fontWeight: "700",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.3rem"
                }}
              >
                <Plus size={13} />
                <span>
                  {t("elaboration_packaging.create_new_instead_btn") ||
                    "Crear un nuevo componente en su lugar"}
                </span>
              </button>
            </div>
          </div>
        )}

        <div>
          <label
            className="label"
            style={{
              display: "block",
              fontSize: "0.8rem",
              fontWeight: "700",
              marginBottom: "0.35rem",
              color: "var(--text-main)"
            }}
          >
            {t("elaboration_packaging.component_name_label") || "Nombre del componente"}{" "}
            <span style={{ color: "#ef4444" }}>*</span>
          </label>
          <input
            ref={nameInputRef}
            type="text"
            className="input-field"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={
              t("elaboration_packaging.component_name_placeholder") ||
              "Ej: Bandeja PET, Film termosellado, Etiqueta..."
            }
            required
            style={{ margin: 0, width: "100%", fontSize: "0.9rem" }}
          />
        </div>

        {/* Boolean switches */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
            gap: "0.75rem"
          }}
        >
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.6rem",
              padding: "0.65rem 0.85rem",
              background: "white",
              border: requiresLot ? "1.5px solid var(--corp-green)" : "1px solid #cbd5e1",
              borderRadius: "0.65rem",
              cursor: "pointer",
              fontSize: "0.84rem",
              fontWeight: "700",
              color: "var(--text-main)"
            }}
          >
            <input
              type="checkbox"
              checked={requiresLot}
              onChange={(e) => setRequiresLot(e.target.checked)}
              style={{ accentColor: "var(--corp-green)", width: "16px", height: "16px", cursor: "pointer" }}
            />
            <Hash size={14} color={requiresLot ? "var(--corp-green)" : "#64748b"} />
            <span>{t("elaboration_packaging.requires_lot_label") || "Requiere lote"}</span>
          </label>

          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.6rem",
              padding: "0.65rem 0.85rem",
              background: "white",
              border: requiresQuantity ? "1.5px solid var(--corp-green)" : "1px solid #cbd5e1",
              borderRadius: "0.65rem",
              cursor: "pointer",
              fontSize: "0.84rem",
              fontWeight: "700",
              color: "var(--text-main)"
            }}
          >
            <input
              type="checkbox"
              checked={requiresQuantity}
              onChange={(e) => setRequiresQuantity(e.target.checked)}
              style={{ accentColor: "var(--corp-green)", width: "16px", height: "16px", cursor: "pointer" }}
            />
            <Scale size={14} color={requiresQuantity ? "var(--corp-green)" : "#64748b"} />
            <span>{t("elaboration_packaging.requires_quantity_label") || "Requiere cantidad"}</span>
          </label>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem" }}>
          {editingId && (
            <button
              type="button"
              onClick={handleCancelEdit}
              className="btn-secondary"
              style={{ padding: "0.5rem 1rem", fontSize: "0.84rem" }}
              disabled={submitting}
            >
              {t("common.cancel") || "Cancelar"}
            </button>
          )}
          <button
            type="submit"
            className="btn-primary"
            disabled={submitting}
            style={{
              padding: "0.5rem 1.15rem",
              fontSize: "0.85rem",
              display: "inline-flex",
              alignItems: "center",
              gap: "0.4rem"
            }}
          >
            {submitting ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                <span>{t("common.saving") || "Guardando..."}</span>
              </>
            ) : (
              <>
                <Check size={15} />
                <span>
                  {editingId
                    ? t("elaboration_packaging.update_component_btn") || "Guardar cambios"
                    : t("elaboration_packaging.create_component_btn") || "Añadir componente"}
                </span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* List of available components */}
      <div>
        <h4 style={{ margin: "0 0 0.65rem 0", fontSize: "0.92rem", fontWeight: "800", color: "var(--text-main)" }}>
          {t("elaboration_packaging.available_components_title") || "Componentes disponibles"}{" "}
          <span style={{ color: "#64748b", fontWeight: "600" }}>({components.length})</span>
        </h4>

        {loading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: "1.5rem", color: "#64748b", gap: "0.5rem" }}>
            <Loader2 size={18} className="animate-spin" />
            <span>{t("common.loading") || "Cargando..."}</span>
          </div>
        ) : components.length === 0 ? (
          <div
            style={{
              background: "#f8fafc",
              border: "1px dashed #cbd5e1",
              borderRadius: "0.8rem",
              padding: "1.5rem",
              textAlign: "center",
              color: "#64748b",
              fontSize: "0.86rem"
            }}
          >
            {t("elaboration_packaging.no_components_yet") ||
              "Todavía no hay componentes creados. Añade el primero usando el formulario superior."}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.55rem" }}>
            {components.map((comp) => {
              const usageCount = getUsageCount(comp);
              const isInUse = usageCount > 0;
              return (
                <div
                  key={comp.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "0.75rem",
                    padding: "0.8rem 1rem",
                    background: editingId === comp.id ? "#eff6ff" : "#ffffff",
                    border: editingId === comp.id ? "1.5px solid #93c5fd" : "1px solid #e2e8f0",
                    borderRadius: "0.75rem",
                    flexWrap: "wrap"
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                      <span style={{ fontWeight: "700", fontSize: "0.94rem", color: "var(--text-main)" }}>
                        {comp.name}
                      </span>
                      {isInUse && (
                        <span
                          style={{
                            fontSize: "0.7rem",
                            fontWeight: "700",
                            padding: "0.12rem 0.5rem",
                            borderRadius: "9999px",
                            background: "#fef3c7",
                            color: "#b45309",
                            border: "1px solid #fde68a",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "0.25rem"
                          }}
                        >
                          <Lock size={10} />
                          {(t("elaboration_packaging.badge_in_use_count") || "En uso ({count})").replace(
                            "{count}",
                            String(usageCount)
                          )}
                        </span>
                      )}
                    </div>
                    <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                      {comp.requiresLot && (
                        <span
                          style={{
                            fontSize: "0.72rem",
                            fontWeight: "700",
                            padding: "0.12rem 0.5rem",
                            borderRadius: "9999px",
                            background: "#eff6ff",
                            color: "#1d4ed8",
                            border: "1px solid #bfdbfe"
                          }}
                        >
                          {t("elaboration_packaging.badge_requires_lot") || "Requiere lote"}
                        </span>
                      )}
                      {comp.requiresQuantity && (
                        <span
                          style={{
                            fontSize: "0.72rem",
                            fontWeight: "700",
                            padding: "0.12rem 0.5rem",
                            borderRadius: "9999px",
                            background: "#f0fdf4",
                            color: "#15803d",
                            border: "1px solid #bbf7d0"
                          }}
                        >
                          {t("elaboration_packaging.badge_requires_quantity") || "Requiere cantidad"}
                        </span>
                      )}
                      {!comp.requiresLot && !comp.requiresQuantity && (
                        <span style={{ fontSize: "0.72rem", color: "#94a3b8", fontWeight: "600" }}>
                          {t("elaboration_packaging.badge_no_extra_fields") || "Solo nombre"}
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                    <button
                      type="button"
                      onClick={() => handleStartEdit(comp)}
                      title={t("common.edit") || "Modificar"}
                      style={{
                        background: "#f8fafc",
                        border: "1px solid #cbd5e1",
                        color: "#334155",
                        padding: "0.4rem 0.58rem",
                        borderRadius: "0.5rem",
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center"
                      }}
                    >
                      <Edit size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(comp)}
                      disabled={isInUse || deletingId === comp.id}
                      title={
                        isInUse
                          ? t("elaboration_packaging.cannot_delete_in_use") ||
                            "No se puede eliminar este componente porque ya se ha utilizado en uno o más envasados."
                          : t("common.delete") || "Eliminar"
                      }
                      style={{
                        background: isInUse ? "#f1f5f9" : "#fef2f2",
                        border: isInUse ? "1px solid #e2e8f0" : "1px solid #fecaca",
                        color: isInUse ? "#94a3b8" : "#dc2626",
                        padding: "0.4rem 0.58rem",
                        borderRadius: "0.5rem",
                        cursor: isInUse ? "not-allowed" : "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        opacity: isInUse ? 0.65 : 1
                      }}
                    >
                      {deletingId === comp.id ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Trash2 size={14} />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
