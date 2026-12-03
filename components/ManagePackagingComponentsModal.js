"use client";

import React, { useState, useEffect } from "react";
import {
  X, Layers, Plus, Edit, Trash2, Loader2, AlertCircle, Check, Hash, Scale
} from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nContext";

export default function ManagePackagingComponentsModal({
  isOpen,
  onClose,
  initialComponents = [],
  onComponentsUpdated
}) {
  const { t } = useI18n();

  const [components, setComponents] = useState(initialComponents);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState("");
  const [requiresLot, setRequiresLot] = useState(false);
  const [requiresQuantity, setRequiresQuantity] = useState(false);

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
    if (isOpen) {
      setErrorMsg("");
      setEditingId(null);
      setName("");
      setRequiresLot(false);
      setRequiresQuantity(false);
      fetchComponents();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleStartEdit = (comp) => {
    setErrorMsg("");
    setEditingId(comp.id);
    setName(comp.name || "");
    setRequiresLot(Boolean(comp.requiresLot));
    setRequiresQuantity(Boolean(comp.requiresQuantity));
  };

  const handleCancelEdit = () => {
    setErrorMsg("");
    setEditingId(null);
    setName("");
    setRequiresLot(false);
    setRequiresQuantity(false);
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
        if (onComponentsUpdated) onComponentsUpdated(data.data);
      }
      handleCancelEdit();
    } catch (err) {
      setErrorMsg(err.message || t("alerts.connection_error") || "Error de conexión");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (comp) => {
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
        throw new Error(data.error || t("alerts.request_error") || "Error al eliminar el componente");
      }

      if (Array.isArray(data.data)) {
        setComponents(data.data);
        if (onComponentsUpdated) onComponentsUpdated(data.data);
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
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(15, 23, 42, 0.7)",
        backdropFilter: "blur(4px)",
        zIndex: 1080,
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
          maxWidth: "580px",
          width: "100%",
          maxHeight: "88vh",
          display: "flex",
          flexDirection: "column",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.3)",
          border: "1px solid #e2e8f0",
          overflow: "hidden"
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: "1.2rem 1.5rem",
            borderBottom: "1px solid #f1f5f9",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            background: "#ffffff"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.7rem" }}>
            <div
              style={{
                padding: "0.45rem",
                borderRadius: "0.6rem",
                background: "rgba(37, 99, 235, 0.1)",
                color: "#2563eb",
                display: "flex",
                alignItems: "center",
                justifyContent: "center"
              }}
            >
              <Layers size={20} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: "800", color: "var(--text-main)" }}>
                {t("elaboration_packaging.manage_components_title") || "Gestionar componentes de envasado"}
              </h3>
              <p style={{ margin: "0.15rem 0 0 0", fontSize: "0.8rem", color: "#64748b" }}>
                {t("elaboration_packaging.manage_components_desc") ||
                  "Crea, modifica o elimina los componentes disponibles para utilizar en tus envasados."}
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
              width: "34px",
              height: "34px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              color: "#64748b"
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div
          style={{
            padding: "1.35rem 1.5rem",
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: "1.25rem"
          }}
        >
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
              padding: "1.1rem",
              display: "flex",
              flexDirection: "column",
              gap: "0.9rem"
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span
                style={{
                  fontSize: "0.9rem",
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
            <h4 style={{ margin: "0 0 0.65rem 0", fontSize: "0.9rem", fontWeight: "800", color: "var(--text-main)" }}>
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
                {components.map((comp) => (
                  <div
                    key={comp.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "0.75rem",
                      padding: "0.75rem 0.95rem",
                      background: editingId === comp.id ? "#eff6ff" : "#ffffff",
                      border: editingId === comp.id ? "1px solid #93c5fd" : "1px solid #e2e8f0",
                      borderRadius: "0.75rem",
                      flexWrap: "wrap"
                    }}
                  >
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                      <span style={{ fontWeight: "700", fontSize: "0.92rem", color: "var(--text-main)" }}>
                        {comp.name}
                      </span>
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
                          padding: "0.38rem 0.55rem",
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
                        disabled={deletingId === comp.id}
                        title={t("common.delete") || "Eliminar"}
                        style={{
                          background: "#fef2f2",
                          border: "1px solid #fecaca",
                          color: "#dc2626",
                          padding: "0.38rem 0.55rem",
                          borderRadius: "0.5rem",
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center"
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
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: "0.9rem 1.5rem",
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
            style={{ padding: "0.5rem 1.25rem", fontSize: "0.86rem", fontWeight: "700" }}
          >
            {t("common.close") || "Cerrar"}
          </button>
        </div>
      </div>
    </div>
  );
}
