"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { Search, ChevronDown, ChefHat, X, Check } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nContext";

function normalizeText(str) {
  return (str || "")
    .toString()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export default function SearchableRecipeSelect({
  recipes = [],
  value,
  onChange,
  excludeRecipeId = null,
  placeholder
}) {
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  const selectableRecipes = useMemo(() => {
    return (recipes || [])
      .filter((r) => !excludeRecipeId || Number(r.id) !== Number(excludeRecipeId))
      .sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  }, [recipes, excludeRecipeId]);

  const filteredRecipes = useMemo(() => {
    const q = normalizeText(search.trim());
    if (!q) return selectableRecipes;
    return selectableRecipes.filter((r) => normalizeText(r.name).includes(q));
  }, [selectableRecipes, search]);

  const selectedRecipe = useMemo(() => {
    if (!value) return null;
    return selectableRecipes.find((r) => Number(r.id) === Number(value)) || null;
  }, [selectableRecipes, value]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
      setTimeout(() => searchInputRef.current?.focus(), 30);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} style={{ position: "relative", width: "100%" }}>
      <button
        type="button"
        onClick={() => {
          setIsOpen((prev) => !prev);
          setSearch("");
        }}
        className="input-field"
        style={{
          margin: 0,
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "0.5rem",
          textAlign: "left",
          cursor: "pointer",
          background: "white",
          padding: "0.6rem 0.8rem",
          border: isOpen ? "1.5px solid var(--corp-green)" : "1px solid #cbd5e1"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", minWidth: 0, flex: 1 }}>
          <ChefHat size={15} color={selectedRecipe ? "var(--corp-green)" : "#94a3b8"} style={{ flexShrink: 0 }} />
          <span
            style={{
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              fontSize: "0.86rem",
              fontWeight: selectedRecipe ? "700" : "500",
              color: selectedRecipe ? "var(--text-main)" : "#94a3b8"
            }}
          >
            {selectedRecipe
              ? selectedRecipe.name
              : placeholder ||
                t("recipes.select_linked_recipe_placeholder") ||
                "Seleccionar receta de elaboración propia..."}
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "0.25rem", flexShrink: 0 }}>
          {selectedRecipe && (
            <span
              role="button"
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation();
                onChange(null, null);
              }}
              title={t("common.clear") || "Limpiar"}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "0.15rem",
                borderRadius: "50%",
                color: "#64748b",
                cursor: "pointer"
              }}
            >
              <X size={14} />
            </span>
          )}
          <ChevronDown
            size={16}
            color="#64748b"
            style={{
              transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
              transition: "transform 0.15s ease"
            }}
          />
        </div>
      </button>

      {isOpen && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            right: 0,
            zIndex: 1200,
            background: "white",
            border: "1px solid #cbd5e1",
            borderRadius: "0.75rem",
            boxShadow: "0 12px 28px rgba(15, 23, 42, 0.15)",
            overflow: "hidden"
          }}
        >
          {/* Search box */}
          <div
            style={{
              padding: "0.55rem",
              borderBottom: "1px solid #f1f5f9",
              background: "#f8fafc",
              display: "flex",
              alignItems: "center",
              gap: "0.45rem"
            }}
          >
            <Search size={14} color="#64748b" style={{ flexShrink: 0 }} />
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("recipes.search_linked_recipe_placeholder") || "Buscar receta..."}
              style={{
                border: "none",
                outline: "none",
                background: "transparent",
                fontSize: "0.84rem",
                width: "100%",
                color: "var(--text-main)"
              }}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                style={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  color: "#94a3b8",
                  cursor: "pointer",
                  display: "flex"
                }}
              >
                <X size={13} />
              </button>
            )}
          </div>

          {/* Options list */}
          <div style={{ maxHeight: "220px", overflowY: "auto" }}>
            {filteredRecipes.length === 0 ? (
              <div
                style={{
                  padding: "1rem",
                  textAlign: "center",
                  fontSize: "0.82rem",
                  color: "#64748b"
                }}
              >
                {selectableRecipes.length === 0
                  ? t("recipes.no_other_recipes_available") || "No hay otras recetas creadas todavía."
                  : t("common.no_results") || "No hay resultados"}
              </div>
            ) : (
              filteredRecipes.map((r) => {
                const isSelected = selectedRecipe && Number(selectedRecipe.id) === Number(r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      onChange(r.id, r);
                      setIsOpen(false);
                      setSearch("");
                    }}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      padding: "0.6rem 0.85rem",
                      border: "none",
                      borderBottom: "1px solid #f8fafc",
                      background: isSelected ? "rgba(66, 98, 22, 0.08)" : "white",
                      color: isSelected ? "var(--corp-green)" : "var(--text-main)",
                      fontWeight: isSelected ? "700" : "500",
                      fontSize: "0.85rem",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "0.5rem"
                    }}
                    onMouseOver={(e) => {
                      if (!isSelected) e.currentTarget.style.background = "#f8fafc";
                    }}
                    onMouseOut={(e) => {
                      if (!isSelected) e.currentTarget.style.background = "white";
                    }}
                  >
                    <span style={{ display: "flex", alignItems: "center", gap: "0.45rem", minWidth: 0 }}>
                      <ChefHat size={14} color={isSelected ? "var(--corp-green)" : "#94a3b8"} style={{ flexShrink: 0 }} />
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {r.name}
                      </span>
                    </span>
                    {isSelected && <Check size={14} color="var(--corp-green)" style={{ flexShrink: 0 }} />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
