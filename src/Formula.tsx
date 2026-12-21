"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Node, mergeAttributes } from "@tiptap/core";
import {
  NodeViewWrapper,
  ReactNodeViewRenderer,
  NodeViewProps,
} from "@tiptap/react";
import { createPortal } from "react-dom";
import katex from "katex";
import { NodeSelection, Plugin, TextSelection } from "@tiptap/pm/state";

const TRAILING_FORMEL_GAP = "\u200A";

// === TYPES ===
interface FormelFeldAttrs {
  formula: string;
}

// === HELPERS ===
function renderFormulaInline(formula: string): {
  html: string;
  error: string | null;
} {
  const input = formula?.trim() || "";
  if (!input) return { html: "", error: null };
  try {
    let html = katex.renderToString(input, {
      throwOnError: false,
      trust: false,
      maxSize: 10,
      displayMode: false,
      strict: "ignore",
    });
    // Insert <wbr> between .base spans so long formulas can wrap at operator boundaries
    html = html.replace(
      /<\/span><span class="base">/g,
      '</span><wbr><span class="base">',
    );
    return { html, error: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid formula";
    return { html: "", error: message };
  }
}

// === SYMBOL GROUPS ===
const FORMELFELD_SYMBOLS = [
  {
    label: "Arithmetic",
    symbols: [
      { label: "+", latex: "+" },
      { label: "−", latex: "-" },
      { label: "×", latex: "\\times" },
      { label: "÷", latex: "\\div" },
      { label: "·", latex: "\\cdot" },
      { label: "±", latex: "\\pm" },
      { label: "=", latex: "=" },
      { label: "≠", latex: "\\neq" },
    ],
  },
  {
    label: "Comparison",
    symbols: [
      { label: "<", latex: "<" },
      { label: ">", latex: ">" },
      { label: "≤", latex: "\\leq" },
      { label: "≥", latex: "\\geq" },
      { label: "≈", latex: "\\approx" },
      { label: "≪", latex: "\\ll" },
      { label: "≫", latex: "\\gg" },
      { label: "∝", latex: "\\propto" },
    ],
  },
  {
    label: "Powers and roots",
    symbols: [
      { label: "x²", latex: "^{2}" },
      { label: "x³", latex: "^{3}" },
      { label: "xⁿ", latex: "^{}" },
      { label: "x₂", latex: "_{}" },
      { label: "√", latex: "\\sqrt{}" },
      { label: "∛", latex: "\\sqrt[3]{}" },
      { label: "ⁿ√", latex: "\\sqrt[]{}" },
      { label: "⅟", latex: "\\frac{}{}" },
    ],
  },
  {
    label: "Greek",
    symbols: [
      { label: "α", latex: "\\alpha" },
      { label: "β", latex: "\\beta" },
      { label: "γ", latex: "\\gamma" },
      { label: "δ", latex: "\\delta" },
      { label: "ε", latex: "\\epsilon" },
      { label: "ζ", latex: "\\zeta" },
      { label: "η", latex: "\\eta" },
      { label: "θ", latex: "\\theta" },
      { label: "κ", latex: "\\kappa" },
      { label: "λ", latex: "\\lambda" },
      { label: "μ", latex: "\\mu" },
      { label: "ν", latex: "\\nu" },
      { label: "ξ", latex: "\\xi" },
      { label: "π", latex: "\\pi" },
      { label: "ρ", latex: "\\rho" },
      { label: "σ", latex: "\\sigma" },
      { label: "τ", latex: "\\tau" },
      { label: "φ", latex: "\\phi" },
      { label: "χ", latex: "\\chi" },
      { label: "ψ", latex: "\\psi" },
      { label: "ω", latex: "\\omega" },
      { label: "Γ", latex: "\\Gamma" },
      { label: "Δ", latex: "\\Delta" },
      { label: "Θ", latex: "\\Theta" },
      { label: "Λ", latex: "\\Lambda" },
      { label: "Π", latex: "\\Pi" },
      { label: "Σ", latex: "\\Sigma" },
      { label: "Φ", latex: "\\Phi" },
      { label: "Ψ", latex: "\\Psi" },
      { label: "Ω", latex: "\\Omega" },
    ],
  },
  {
    label: "Analysis",
    symbols: [
      { label: "∑", latex: "\\sum_{}^{}" },
      { label: "∏", latex: "\\prod_{}^{}" },
      { label: "∫", latex: "\\int_{}^{}" },
      { label: "∮", latex: "\\oint" },
      { label: "lim", latex: "\\lim_{}" },
      { label: "∂", latex: "\\partial" },
      { label: "∇", latex: "\\nabla" },
      { label: "∞", latex: "\\infty" },
    ],
  },
  {
    label: "Functions",
    symbols: [
      { label: "sin", latex: "\\sin" },
      { label: "cos", latex: "\\cos" },
      { label: "tan", latex: "\\tan" },
      { label: "cot", latex: "\\cot" },
      { label: "sec", latex: "\\sec" },
      { label: "csc", latex: "\\csc" },
      { label: "arcsin", latex: "\\arcsin" },
      { label: "arccos", latex: "\\arccos" },
      { label: "arctan", latex: "\\arctan" },
      { label: "sinh", latex: "\\sinh" },
      { label: "cosh", latex: "\\cosh" },
      { label: "tanh", latex: "\\tanh" },
      { label: "log", latex: "\\log" },
      { label: "ln", latex: "\\ln" },
      { label: "exp", latex: "\\exp" },
      { label: "max", latex: "\\max" },
      { label: "min", latex: "\\min" },
      { label: "det", latex: "\\det" },
      { label: "e", latex: "e" },
      { label: "i", latex: "i" },
      { label: "%", latex: "\\%" },
      { label: "…", latex: "\\ldots" },
    ],
  },
  {
    label: "Number sets",
    symbols: [
      { label: "ℕ", latex: "\\mathbb{N}" },
      { label: "ℤ", latex: "\\mathbb{Z}" },
      { label: "ℚ", latex: "\\mathbb{Q}" },
      { label: "ℝ", latex: "\\mathbb{R}" },
      { label: "ℂ", latex: "\\mathbb{C}" },
    ],
  },
  {
    label: "Sets and logic",
    symbols: [
      { label: "∈", latex: "\\in" },
      { label: "∉", latex: "\\notin" },
      { label: "⊂", latex: "\\subset" },
      { label: "⊆", latex: "\\subseteq" },
      { label: "⊃", latex: "\\supset" },
      { label: "⊇", latex: "\\supseteq" },
      { label: "∪", latex: "\\cup" },
      { label: "∩", latex: "\\cap" },
      { label: "∖", latex: "\\setminus" },
      { label: "∅", latex: "\\emptyset" },
      { label: "∀", latex: "\\forall" },
      { label: "∃", latex: "\\exists" },
      { label: "¬", latex: "\\neg" },
      { label: "∧", latex: "\\land" },
      { label: "∨", latex: "\\lor" },
      { label: "≡", latex: "\\equiv" },
      { label: "∴", latex: "\\therefore" },
      { label: "⊕", latex: "\\oplus" },
      { label: "⊗", latex: "\\otimes" },
    ],
  },
  {
    label: "Geometry",
    symbols: [
      { label: "⊥", latex: "\\perp" },
      { label: "∥", latex: "\\parallel" },
      { label: "∠", latex: "\\angle" },
      { label: "△", latex: "\\triangle" },
      { label: "□", latex: "\\square" },
      { label: "○", latex: "\\circ" },
      { label: "≅", latex: "\\cong" },
      { label: "∼", latex: "\\sim" },
    ],
  },
  {
    label: "Arrows and brackets",
    symbols: [
      { label: "→", latex: "\\rightarrow" },
      { label: "←", latex: "\\leftarrow" },
      { label: "↔", latex: "\\leftrightarrow" },
      { label: "⇒", latex: "\\Rightarrow" },
      { label: "⇔", latex: "\\Leftrightarrow" },
      { label: "↦", latex: "\\mapsto" },
      { label: "()", latex: "\\left(  \\right)" },
      { label: "[]", latex: "\\left[  \\right]" },
      { label: "{}", latex: "\\left\\{  \\right\\}" },
      { label: "||", latex: "\\left|  \\right|" },
      { label: "⟨⟩", latex: "\\langle  \\rangle" },
      { label: "°", latex: "^{\\circ}" },
      { label: "†", latex: "^{\\dagger}" },
      { label: "ℏ", latex: "\\hbar" },
    ],
  },
];

// === INLINE COMPONENT ===
function FormelFeldComponent({
  attrs,
  updateAttributes,
  editor,
  getPos,
  selected,
}: {
  attrs: FormelFeldAttrs;
  updateAttributes: (attrs: Record<string, unknown>) => void;
  editor: NodeViewProps["editor"];
  getPos: NodeViewProps["getPos"];
  selected: boolean;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(attrs.formula);
  const [dropdownPos, setDropdownPos] = useState<{
    top: number;
    left: number;
  } | null>(null);
  const [showSymbols, setShowSymbols] = useState(false);
  const [symbolsRightOffset, setSymbolsRightOffset] = useState(0);
  const [hoveredSymbolHint, setHoveredSymbolHint] = useState<string | null>(
    null,
  );
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const inlineRef = useRef<HTMLSpanElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const symbolsToggleRef = useRef<HTMLDivElement>(null);
  const saveButtonRef = useRef<HTMLButtonElement>(null);
  const justClosedRef = useRef(false);

  const formula = attrs.formula;
  const { html, error } = useMemo(
    () => renderFormulaInline(formula),
    [formula],
  );
  const editStatus = useMemo(() => renderFormulaInline(editValue), [editValue]);

  // Render outside clipping editor containers.
  const portalTarget = typeof document === "undefined" ? null : document.body;

  // === POSITION DROPDOWN ===
  const updateDropdownPos = useCallback(() => {
    if (!inlineRef.current || !portalTarget) return;
    const rect = inlineRef.current.getBoundingClientRect();

    setDropdownPos({
      top: Math.min(rect.bottom + 4, window.innerHeight - 80),
      left: Math.max(6, Math.min(rect.left, window.innerWidth - 326)),
    });
  }, [portalTarget]);

  // === OPEN EDITOR ===
  const openEditor = useCallback(() => {
    if (justClosedRef.current) return;
    setEditValue(formula);
    setIsEditing(true);
    updateDropdownPos();
    try {
      const pos = typeof getPos === "function" ? getPos() : null;
      if (typeof pos === "number" && editor) {
        const nodeAtPos = editor.state.doc.nodeAt(pos);
        const nextPos = pos + (nodeAtPos?.nodeSize ?? 1);
        editor.view.dispatch(
          editor.state.tr.setSelection(
            TextSelection.create(editor.state.doc, nextPos),
          ),
        );
      }
    } catch {
      // ignore
    }
    setTimeout(() => {
      inputRef.current?.focus();
      const len = inputRef.current?.value.length ?? 0;
      inputRef.current?.setSelectionRange(len, len);
    }, 0);
  }, [formula, updateDropdownPos, editor, getPos]);

  // Ensure cursor is at end when editor opens
  useEffect(() => {
    if (!isEditing) return;
    const raf = requestAnimationFrame(() => {
      const input = inputRef.current;
      if (!input) return;
      const len = input.value.length;
      input.setSelectionRange(len, len);
      input.focus();
    });
    return () => cancelAnimationFrame(raf);
  }, [isEditing]);

  // === SAVE ===
  const saveChanges = useCallback(() => {
    updateAttributes({ formula: editValue });
    setIsEditing(false);
    setShowSymbols(false);
    justClosedRef.current = true;

    setTimeout(() => {
      justClosedRef.current = false;
    }, 250);
  }, [editValue, updateAttributes]);

  // === CANCEL ===
  const cancelEditing = useCallback(() => {
    setEditValue(formula);
    setIsEditing(false);
    setShowSymbols(false);
    justClosedRef.current = true;

    setTimeout(() => {
      justClosedRef.current = false;
    }, 250);
  }, [formula]);

  // === UPDATE POS ON SCROLL/RESIZE/EDIT ===
  useEffect(() => {
    if (!isEditing) return;
    updateDropdownPos();
    const handleUpdate = () => updateDropdownPos();
    window.addEventListener("scroll", handleUpdate, { passive: true });
    window.addEventListener("resize", handleUpdate, { passive: true });
    // Also watch editor scroll (sticky scroll container)
    const scrollParent = editor.view.dom.parentElement;
    if (scrollParent) {
      scrollParent.addEventListener("scroll", handleUpdate, { passive: true });
    }
    return () => {
      window.removeEventListener("scroll", handleUpdate);
      window.removeEventListener("resize", handleUpdate);
      scrollParent?.removeEventListener("scroll", handleUpdate);
    };
  }, [editor, isEditing, updateDropdownPos, portalTarget]);

  // Reposition dropdown when live preview changes size
  useEffect(() => {
    if (isEditing) {
      requestAnimationFrame(updateDropdownPos);
    }
  }, [editValue, isEditing, updateDropdownPos]);

  useEffect(() => {
    if (!showSymbols) return;
    const toggleRect =
      symbolsToggleRef.current?.getBoundingClientRect() ?? null;
    const saveRect = saveButtonRef.current?.getBoundingClientRect() ?? null;
    if (!toggleRect || !saveRect) return;
    const delta = Math.max(0, saveRect.right - toggleRect.right);
    setSymbolsRightOffset(delta);
  }, [showSymbols]);

  // === CLICK OUTSIDE TO CLOSE ===
  useEffect(() => {
    if (!isEditing) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (dropdownRef.current?.contains(target)) return;
      if (inlineRef.current?.contains(target)) return;
      e.stopPropagation();
      e.preventDefault();
      saveChanges();
    };
    document.addEventListener("mousedown", handleClickOutside, true);
    return () =>
      document.removeEventListener("mousedown", handleClickOutside, true);
  }, [isEditing, saveChanges]);

  // === INSERT SYMBOL ===
  const insertSymbol = useCallback(
    (symbol: string) => {
      if (!inputRef.current) return;
      const input = inputRef.current;
      const start = input.selectionStart ?? editValue.length;
      const end = input.selectionEnd ?? editValue.length;
      const before = editValue.slice(0, start);
      const after = editValue.slice(end);
      const newValue = before + symbol + after;
      setEditValue(newValue);
      setTimeout(() => {
        const cursorPos = start + symbol.length;
        input.setSelectionRange(cursorPos, cursorPos);
        input.focus();
      }, 0);
    },
    [editValue],
  );

  // === RENDER ===
  const isEmpty = !formula.trim();

  return (
    <NodeViewWrapper
      as="span"
      className="formelfeld-wrapper"
      style={{ display: "inline" }}
      contentEditable={false}
    >
      {/* Inline display */}
      <span
        ref={inlineRef}
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          if (!isEditing) openEditor();
        }}
        onMouseDown={(e) => {
          // Prevent ProseMirror from creating a NodeSelection
          if (!isEditing) {
            e.stopPropagation();
          }
        }}
        style={{
          display: "inline",
          padding: "1px 4px",
          borderRadius: 4,
          background: isEditing
            ? "rgba(44, 47, 46, 0.10)"
            : selected
              ? "rgba(44, 47, 46, 0.12)"
              : "rgba(44, 47, 46, 0.06)",
          border: `1px solid ${isEditing ? "#2C2F2E" : selected ? "rgba(44, 47, 46, 0.25)" : "transparent"}`,
          cursor: "pointer",
          transition: "background 0.15s ease, border-color 0.15s ease",
          verticalAlign: "baseline",
          fontSize: "0.95em",
          lineHeight: "inherit",
          color: "#2C2F2E",
          boxDecorationBreak: "clone" as any,
          WebkitBoxDecorationBreak: "clone" as any,
        }}
        onMouseEnter={(e) => {
          if (!isEditing && !selected) {
            (e.currentTarget as HTMLElement).style.background =
              "rgba(44, 47, 46, 0.10)";
          }
        }}
        onMouseLeave={(e) => {
          if (!isEditing && !selected) {
            (e.currentTarget as HTMLElement).style.background =
              "rgba(44, 47, 46, 0.06)";
          }
        }}
      >
        {(() => {
          // While editing: show live KaTeX preview of editValue
          if (isEditing) {
            if (!editValue.trim()) {
              return (
                <span
                  style={{
                    color: "#888",
                    fontStyle: "italic",
                    fontSize: 12,
                    fontFamily: 'Satoshi, Inter, "Inter Variable", system-ui',
                  }}
                >
                  f(x)
                </span>
              );
            }
            if (editStatus.error) {
              // Show raw text when KaTeX can't parse (yet)
              return (
                <span style={{ fontFamily: "monospace", fontSize: 12 }}>
                  {editValue}
                </span>
              );
            }
            return (
              <span
                className="formelfeld-rendered"
                dangerouslySetInnerHTML={{ __html: editStatus.html }}
              />
            );
          }
          // View mode: show saved formula
          if (isEmpty) {
            return (
              <span
                style={{
                  color: "#888",
                  fontStyle: "italic",
                  fontSize: 12,
                  fontFamily: 'Satoshi, Inter, "Inter Variable", system-ui',
                }}
              >
                f(x)
              </span>
            );
          }
          if (error) {
            return (
              <span style={{ color: "#ef4444", fontSize: 11 }} title={error}>
                ⚠
              </span>
            );
          }
          return (
            <span
              className="formelfeld-rendered"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        })()}
      </span>

      {/* Edit dropdown (portaled) */}
      {isEditing &&
        dropdownPos &&
        portalTarget &&
        createPortal(
          <div
            ref={dropdownRef}
            onMouseDown={(e) => {
              e.stopPropagation();
            }}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              maxWidth: "calc(100vw - 12px)",
              boxSizing: "border-box",
              top: dropdownPos.top,
              left: dropdownPos.left,
              width: 320,
              background: "#fff",
              border: "1px solid #e0e0e0",
              borderRadius: 10,
              padding: 10,
              boxShadow: "0 4px 16px rgba(0,0,0,0.08)",
              zIndex: 10001,

              animation: "cs-scale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards",
            }}
          >
            {/* Input row */}
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <input
                aria-label="LaTeX formula"
                ref={inputRef}
                type="text"
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                placeholder="e.g. E = mc^{2}"
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: "6px 8px",
                  border: "1px solid #e0e0e0",
                  borderRadius: 6,
                  fontFamily: "monospace",
                  fontSize: 12,
                  color: "#2C2F2E",
                  outline: "none",
                  transition: "border-color 0.15s ease",
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = "#2C2F2E";
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = "#e0e0e0";
                }}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "Enter") {
                    e.preventDefault();
                    saveChanges();
                  }
                  if (e.key === "Escape") cancelEditing();
                }}
              />

              {/* Symbols toggle */}
              <div
                ref={symbolsToggleRef}
                style={{ position: "relative" }}
                onMouseEnter={() => setShowSymbols(true)}
                onMouseLeave={() => setShowSymbols(false)}
              >
                <button
                  type="button"
                  aria-label="Symbols"
                  aria-expanded={showSymbols}
                  onClick={() => setShowSymbols(true)}
                  style={{
                    padding: "5px 8px",
                    fontSize: 11,
                    fontWeight: 500,
                    fontFamily: 'Satoshi, Inter, "Inter Variable", system-ui',
                    background: showSymbols ? "#f0f0f0" : "transparent",
                    border: "1px solid #e0e0e0",
                    borderRadius: 5,
                    color: "#666",
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                    display: "flex",
                    alignItems: "center",
                    gap: 3,
                  }}
                >
                  <span style={{ fontSize: 12 }}>∑</span>
                  <svg
                    width="8"
                    height="8"
                    viewBox="0 0 10 10"
                    style={{
                      transform: showSymbols ? "rotate(0)" : "rotate(180deg)",
                      transition: "transform 0.15s ease",
                    }}
                  >
                    <path
                      d="M2 3.5L5 6.5L8 3.5"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      fill="none"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>

                {/* Symbols dropdown */}
                {showSymbols && (
                  <>
                    {/* Hover bridge */}
                    <div
                      style={{
                        position: "absolute",
                        top: "100%",
                        left: -40,
                        right: -40,
                        height: 6,
                        background: "transparent",
                      }}
                    />
                    <div
                      style={{
                        position: "absolute",
                        top: "calc(100% + 4px)",
                        right: -symbolsRightOffset,
                        width: 220,
                        background: "#fff",
                        border: "1px solid #e0e0e0",
                        borderRadius: 8,
                        padding: 8,
                        boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                        zIndex: 10002,

                        animation:
                          "cs-scale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards",
                      }}
                    >
                      <div
                        className="formelbox-symbols-scroll"
                        style={{
                          maxHeight: 200,
                          overflowY: "auto",
                          overflowX: "hidden",
                          position: "relative",
                          width: "calc(100% + 6px)",
                          marginRight: -6,
                          paddingRight: 6,
                        }}
                      >
                        {FORMELFELD_SYMBOLS.map((group) => (
                          <div key={group.label} style={{ marginBottom: 8 }}>
                            <div
                              style={{
                                fontSize: 9,
                                fontWeight: 500,
                                color: "#888",
                                marginBottom: 4,
                                textTransform: "uppercase",
                                letterSpacing: "0.05em",
                              }}
                            >
                              {group.label}
                            </div>
                            <div
                              style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(8, 1fr)",
                                gap: 2,
                              }}
                            >
                              {group.symbols.map((sym) => {
                                return (
                                  <button
                                    type="button"
                                    key={sym.latex + sym.label}
                                    onClick={() => insertSymbol(sym.latex)}
                                    style={{
                                      padding: "3px 0",
                                      fontSize: 10,
                                      fontFamily: "system-ui",
                                      background: "#fafafa",
                                      border: "1px solid #f0f0f0",
                                      borderRadius: 3,
                                      width: "100%",
                                      color: "#2C2F2E",
                                      cursor: "pointer",
                                      transition: "all 0.1s ease",
                                    }}
                                    onMouseEnter={(e) => {
                                      setHoveredSymbolHint(sym.latex);
                                      const rect =
                                        e.currentTarget.getBoundingClientRect();
                                      setTooltipPos({
                                        x: rect.left + rect.width / 2,
                                        y: rect.top,
                                      });
                                      e.currentTarget.style.background =
                                        "#f0f0f0";
                                      e.currentTarget.style.borderColor =
                                        "#e0e0e0";
                                    }}
                                    onMouseLeave={(e) => {
                                      setHoveredSymbolHint(null);
                                      e.currentTarget.style.background =
                                        "#fafafa";
                                      e.currentTarget.style.borderColor =
                                        "#f0f0f0";
                                    }}
                                  >
                                    {sym.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Save button */}
              <button
                type="button"
                ref={saveButtonRef}
                onClick={(e) => {
                  e.stopPropagation();
                  saveChanges();
                }}
                onMouseDown={(e) => e.stopPropagation()}
                style={{
                  padding: "5px 10px",
                  fontSize: 11,
                  fontWeight: 500,
                  fontFamily: 'Satoshi, Inter, "Inter Variable", system-ui',
                  background: "#2C2F2E",
                  border: "none",
                  borderRadius: 5,
                  color: "#fff",
                  cursor: "pointer",
                  transition: "background 0.15s ease",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "#1a1c1b";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "#2C2F2E";
                }}
              >
                Done
              </button>
            </div>
          </div>,
          portalTarget,
        )}

      {hoveredSymbolHint &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            style={{
              position: "fixed",
              top: tooltipPos.y - 3,
              left: tooltipPos.x,
              transform: "translate(-50%, -100%)",
              background: "#2C2F2E",
              color: "#fff",
              fontSize: 10,
              fontWeight: 500,
              padding: "4px 8px",
              borderRadius: 4,
              whiteSpace: "nowrap",
              zIndex: 100001,
              boxShadow: "0 2px 6px rgba(0,0,0,0.12)",
              pointerEvents: "none",
            }}
          >
            {hoveredSymbolHint}
          </div>,
          document.body,
        )}
    </NodeViewWrapper>
  );
}

// === NODEVIEW BRIDGE ===
function FormelFeldNodeView(props: NodeViewProps) {
  const attrs = props.node.attrs as FormelFeldAttrs;
  return (
    <FormelFeldComponent
      attrs={attrs}
      updateAttributes={props.updateAttributes}
      editor={props.editor}
      getPos={props.getPos}
      selected={props.selected}
    />
  );
}

// === TIPTAP NODE EXTENSION ===

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    formelFeld: {
      insertFormelFeld: (attrs?: { formula?: string }) => ReturnType;
    };
  }
}

export const FormelFeldNode = Node.create({
  name: "formelFeld",

  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return {
      formula: { default: "" },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-formel-feld]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(HTMLAttributes, { "data-formel-feld": "true" }),
    ];
  },

  addCommands() {
    return {
      insertFormelFeld:
        (attrs?: { formula?: string }) =>
        ({ state, tr, dispatch }) => {
          const formelNode = state.schema.nodes[this.name]?.create({
            formula: attrs?.formula ?? "",
          });
          if (!formelNode) return false;

          const insertPos = state.selection.from;
          const shouldAppendGap =
            state.selection.$from.parentOffset ===
            state.selection.$from.parent.content.size;

          tr.replaceSelectionWith(formelNode, false);

          const afterNodePos = Math.min(
            insertPos + formelNode.nodeSize,
            tr.doc.content.size,
          );
          const $afterNode = tr.doc.resolve(afterNodePos);
          let cursorPos = afterNodePos;

          if (
            shouldAppendGap ||
            ($afterNode.parent.isTextblock &&
              $afterNode.parentOffset === $afterNode.parent.content.size)
          ) {
            tr.insert(afterNodePos, state.schema.text(TRAILING_FORMEL_GAP));
            cursorPos = Math.min(tr.doc.content.size, afterNodePos + 1);
          }

          const safePos = Math.min(Math.max(1, cursorPos), tr.doc.content.size);
          tr.setSelection(TextSelection.create(tr.doc, safePos));
          tr.setStoredMarks([]);
          tr.scrollIntoView();

          return true;
        },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(FormelFeldNodeView, {
      // Render as inline span, not div
      as: "span",
    });
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          handleKeyDown: (view, event) => {
            if (event.key === "ArrowRight") {
              const { state } = view;
              const { selection } = state;
              if (selection.empty) {
                const $from = selection.$from;
                const nodeAfter = $from.nodeAfter;
                if (nodeAfter?.type?.name === "formelFeld") {
                  const afterFormulaPos = Math.min(
                    state.doc.content.size,
                    selection.from + nodeAfter.nodeSize,
                  );
                  const $afterFormula = state.doc.resolve(afterFormulaPos);
                  const gapAfter = $afterFormula.nodeAfter?.isText
                    ? $afterFormula.nodeAfter.text?.[0]
                    : null;
                  const targetPos =
                    gapAfter === TRAILING_FORMEL_GAP
                      ? Math.min(state.doc.content.size, afterFormulaPos + 1)
                      : afterFormulaPos;

                  view.dispatch(
                    state.tr
                      .setSelection(TextSelection.create(state.doc, targetPos))
                      .setStoredMarks([])
                      .scrollIntoView(),
                  );
                  return true;
                }

                const gapAfter = $from.nodeAfter?.isText
                  ? $from.nodeAfter.text?.[0]
                  : null;
                if (
                  $from.nodeBefore?.type?.name === "formelFeld" &&
                  gapAfter === TRAILING_FORMEL_GAP
                ) {
                  const targetPos = Math.min(
                    state.doc.content.size,
                    selection.from + 1,
                  );
                  view.dispatch(
                    state.tr
                      .setSelection(TextSelection.create(state.doc, targetPos))
                      .setStoredMarks([])
                      .scrollIntoView(),
                  );
                  return true;
                }
              }
              return false;
            }

            if (event.key === "ArrowLeft") {
              const { state } = view;
              const { selection } = state;
              if (selection.empty) {
                const $from = selection.$from;
                const nodeBefore = $from.nodeBefore;

                if (
                  nodeBefore?.isText &&
                  nodeBefore.text === TRAILING_FORMEL_GAP
                ) {
                  const beforeGapPos = selection.from - nodeBefore.nodeSize;
                  if (beforeGapPos > 0) {
                    const $beforeGap = state.doc.resolve(beforeGapPos);
                    const formulaBeforeGap = $beforeGap.nodeBefore;

                    if (formulaBeforeGap?.type?.name === "formelFeld") {
                      const targetPos = Math.max(
                        1,
                        beforeGapPos - formulaBeforeGap.nodeSize,
                      );
                      view.dispatch(
                        state.tr
                          .setSelection(
                            TextSelection.create(state.doc, targetPos),
                          )
                          .setStoredMarks([])
                          .scrollIntoView(),
                      );
                      return true;
                    }
                  }
                }
              }
              return false;
            }

            if (event.key !== "Backspace") return false;

            const { state } = view;
            const { selection } = state;

            // If the node is already selected, delete it
            if (
              selection instanceof NodeSelection &&
              selection.node.type.name === "formelFeld"
            ) {
              view.dispatch(state.tr.deleteSelection());
              return true;
            }

            // If cursor is right after a formelFeld node, select it first
            if (!selection.empty) return false;

            const pos = selection.from;
            if (pos <= 0) return false;

            const $pos = state.doc.resolve(pos);
            const nodeBefore = $pos.nodeBefore;

            if (nodeBefore && nodeBefore.type.name === "formelFeld") {
              const nodePos = pos - nodeBefore.nodeSize;
              const nodeSelection = NodeSelection.create(state.doc, nodePos);
              view.dispatch(state.tr.setSelection(nodeSelection));
              return true;
            }

            if (nodeBefore?.isText && nodeBefore.text === TRAILING_FORMEL_GAP) {
              const beforeGapPos = pos - nodeBefore.nodeSize;
              if (beforeGapPos > 0) {
                const $beforeGap = state.doc.resolve(beforeGapPos);
                const formulaBeforeGap = $beforeGap.nodeBefore;

                if (formulaBeforeGap?.type?.name === "formelFeld") {
                  const nodePos = beforeGapPos - formulaBeforeGap.nodeSize;
                  const nodeSelection = NodeSelection.create(
                    state.doc,
                    nodePos,
                  );
                  view.dispatch(state.tr.setSelection(nodeSelection));
                  return true;
                }
              }
            }

            return false;
          },
        },
        appendTransaction: (transactions, _oldState, newState) => {
          if (!transactions.some((tx) => tx.docChanged || tx.selectionSet))
            return null;

          const trailingGapInsertions: number[] = [];
          const selection = newState.selection;
          const shouldNormalizeGapSelection = (() => {
            if (!selection.empty) return false;
            const $from = selection.$from;
            const gapAfter = $from.nodeAfter?.isText
              ? $from.nodeAfter.text?.[0]
              : null;
            return (
              $from.nodeBefore?.type?.name === "formelFeld" &&
              gapAfter === TRAILING_FORMEL_GAP
            );
          })();

          newState.doc.descendants((node: any, pos: number) => {
            if (!node.isTextblock || node.childCount === 0) return;

            const lastChild = node.lastChild;
            if (lastChild?.type?.name !== "formelFeld") return;

            trailingGapInsertions.push(pos + 1 + node.content.size);
          });

          if (!trailingGapInsertions.length && !shouldNormalizeGapSelection)
            return null;

          let tr = newState.tr;

          for (let i = trailingGapInsertions.length - 1; i >= 0; i--) {
            const insertPos = tr.mapping.map(trailingGapInsertions[i]);
            tr = tr.insertText(TRAILING_FORMEL_GAP, insertPos);
          }

          if (shouldNormalizeGapSelection) {
            const targetPos = Math.min(
              tr.doc.content.size,
              tr.mapping.map(selection.from) + 1,
            );
            tr = tr
              .setSelection(TextSelection.create(tr.doc, targetPos))
              .setStoredMarks([]);
          }

          return tr;
        },
      }),
    ];
  },
});
