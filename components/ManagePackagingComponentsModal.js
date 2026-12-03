"use client";

import React from "react";
import { X, Layers } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nContext";
import PackagingComponentsManager from "@/components/PackagingComponentsManager";

export default function ManagePackagingComponentsModal({
  isOpen,
  onClose,
  initialComponents = [],
  onComponentsUpdated
}) {
  const { t } = useI18n();

  if (!isOpen) return null;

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
          maxWidth: "600px",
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
            overflowY: "auto"
          }}
        >
          <PackagingComponentsManager
            initialComponents={initialComponents}
            onComponentsUpdated={onComponentsUpdated}
          />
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
