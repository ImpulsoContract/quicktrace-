"use client";

import React, { useState, useEffect } from "react";
import { X, Printer, Store, Languages, Loader2, AlertCircle, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nContext";

export default function PrintLabelModal({
  isOpen,
  elaboration,
  labelType = "product",
  onClose,
  onConfirmPrint
}) {
  const { t } = useI18n();
  const [targetLanguage, setTargetLanguage] = useState("none");
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (isOpen) {
      setTargetLanguage("none");
      setProcessing(false);
      setErrorMsg("");
    }
  }, [isOpen, elaboration?.id, labelType]);

  if (!isOpen || !elaboration) return null;

  const isVitrina = labelType === "vitrina";

  const handlePrint = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setProcessing(true);
    try {
      await onConfirmPrint(targetLanguage);
      onClose();
    } catch (err) {
      console.error("Error printing/translating label:", err);
      setErrorMsg(
        err?.message ||
          t("label_print.translation_error") ||
          "No se pudo traducir la etiqueta. Por favor, inténtalo de nuevo."
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(15, 23, 42, 0.65)",
        backdropFilter: "blur(4px)",
        zIndex: 1080,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem"
      }}
      onClick={(e) => {
        if (!processing && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          background: "white",
          borderRadius: "1.25rem",
          maxWidth: "480px",
          width: "100%",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
          border: "1px solid #e2e8f0",
          overflow: "hidden"
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: "1.25rem 1.5rem",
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
                padding: "0.5rem",
                borderRadius: "0.65rem",
                background: "rgba(66, 98, 22, 0.1)",
                color: "var(--corp-green)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center"
              }}
            >
              {isVitrina ? <Store size={20} /> : <Printer size={20} />}
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: "1.08rem", fontWeight: "800", color: "var(--text-main)" }}>
                {isVitrina
                  ? t("traceability_form.vitrina_label_btn") || "Imprimir etiqueta de vitrina"
                  : t("traceability_form.product_label_btn") || "Imprimir etiqueta de producto"}
              </h3>
              <p style={{ margin: "0.18rem 0 0 0", fontSize: "0.8rem", color: "#64748b" }}>
                <strong>{t("dashboard.lote") || "Lote"}:</strong> {elaboration.name}
                {elaboration.recipe?.name ? ` • ${elaboration.recipe.name}` : ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={processing}
            style={{
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: "0.6rem",
              width: "34px",
              height: "34px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: processing ? "not-allowed" : "pointer",
              color: "#64748b",
              opacity: processing ? 0.5 : 1
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handlePrint} style={{ padding: "1.4rem 1.5rem", display: "flex", flexDirection: "column", gap: "1.1rem" }}>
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

          <div>
            <label
              className="label"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.45rem",
                fontSize: "0.86rem",
                fontWeight: "800",
                color: "var(--text-main)",
                marginBottom: "0.5rem"
              }}
            >
              <Languages size={16} color="var(--corp-green)" />
              <span>{t("label_print.translate_label") || "Traducir etiqueta"}</span>
            </label>
            <select
              className="input-field"
              value={targetLanguage}
              onChange={(e) => setTargetLanguage(e.target.value)}
              disabled={processing}
              style={{
                margin: 0,
                width: "100%",
                padding: "0.75rem 0.9rem",
                fontSize: "0.92rem",
                fontWeight: "600",
                appearance: "auto",
                cursor: processing ? "not-allowed" : "pointer"
              }}
            >
              <option value="none">{t("label_print.no_translate") || "No traducir"}</option>
              <option value="ca">{t("label_print.lang_ca") || "Catalán"}</option>
              <option value="en">{t("label_print.lang_en") || "Inglés"}</option>
              <option value="fr">{t("label_print.lang_fr") || "Francés"}</option>
              <option value="it">{t("label_print.lang_it") || "Italiano"}</option>
              <option value="pt">{t("label_print.lang_pt") || "Portugués"}</option>
            </select>
          </div>

          {targetLanguage !== "none" && (
            <div
              style={{
                background: "#f0fdf4",
                border: "1px solid #bbf7d0",
                borderRadius: "0.75rem",
                padding: "0.8rem 1rem",
                display: "flex",
                alignItems: "flex-start",
                gap: "0.55rem",
                fontSize: "0.82rem",
                color: "#166534",
                lineHeight: "1.4"
              }}
            >
              <Sparkles size={16} color="#16a34a" style={{ flexShrink: 0, marginTop: "2px" }} />
              <span>
                {t("label_print.ai_translate_hint") ||
                  "El contenido de la etiqueta se traducirá automáticamente al idioma seleccionado antes de generar el PDF."}
              </span>
            </div>
          )}

          {/* Actions */}
          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: "0.65rem",
              marginTop: "0.35rem",
              paddingTop: "1rem",
              borderTop: "1px solid #f1f5f9"
            }}
          >
            <button
              type="button"
              onClick={onClose}
              disabled={processing}
              className="btn-secondary"
              style={{ padding: "0.6rem 1.15rem", fontSize: "0.86rem" }}
            >
              {t("common.cancel") || "Cancelar"}
            </button>
            <button
              type="submit"
              disabled={processing}
              className="btn-primary"
              style={{
                padding: "0.6rem 1.35rem",
                fontSize: "0.88rem",
                fontWeight: "700",
                display: "inline-flex",
                alignItems: "center",
                gap: "0.45rem"
              }}
            >
              {processing ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>
                    {targetLanguage !== "none"
                      ? t("label_print.translating_btn") || "Traduciendo y generando PDF..."
                      : t("label_print.generating_btn") || "Generando PDF..."}
                  </span>
                </>
              ) : (
                <>
                  {isVitrina ? <Store size={16} /> : <Printer size={16} />}
                  <span>
                    {targetLanguage !== "none"
                      ? t("label_print.translate_and_print_btn") || "Traducir e imprimir"
                      : t("label_print.print_btn") || "Imprimir etiqueta"}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
