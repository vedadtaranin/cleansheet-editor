import { useState } from "react";
import type { Editor } from "@tiptap/core";
import type { Quick } from "./icons.js";
export const PASTEL_COLORS = [
  "transparent",
  "#FFD9D9",
  "#FFE4C4",
  "#FFF0B3",
  "#D4F0CD",
  "#C9EFEF",
  "#D9D9FF",
  "#F5D9FF",
  "#E8E8E8",
] as const;

export const NUMBER_COLORS = [
  "#2C2F2E",
  "#6f84fc",
  "#85F274",
  "#f78585",
  "#cb91f7",
  "#f779dc",
  "#f94d4d",
  "#ff9500",
  "#00a86b",
] as const;
const EFFECT_TOOLTIP_LABELS: Record<string, string> = {
  none: "No effect",
  pulse: "Pulse",
  rainbow: "Rainbow",
  shake: "Shake",
};

const BG_COLOR_TOOLTIP_LABELS: Record<string, string> = {
  transparent: "No highlight",
  "#ffd9d9": "Pastel red",
  "#ffe4c4": "Peach",
  "#fff0b3": "Vanilla",
  "#d4f0cd": "Pastel green",
  "#c9efef": "Mint",
  "#d9d9ff": "Lavender",
  "#f5d9ff": "Lilac",
  "#e8e8e8": "Gray",
};

const TEXT_COLOR_TOOLTIP_LABELS: Record<string, string> = {
  "#2c2f2e": "Default",
  "#6f84fc": "Blue",
  "#85f274": "Green",
  "#f78585": "Coral",
  "#cb91f7": "Purple",
  "#f779dc": "Pink",
  "#f94d4d": "Red",
  "#ff9500": "Orange",
  "#00a86b": "Emerald",
};

function normalizeColor(color: string) {
  return color
    .toLowerCase()
    .replace(
      /^rgb\((\d+), *(\d+), *(\d+)\)$/,
      (_, r, g, b) =>
        "#" +
        [r, g, b].map((n) => Number(n).toString(16).padStart(2, "0")).join(""),
    );
}
export function Colors({
  editor,
  colors,
  effects,
  remember,
}: {
  editor: Editor;
  colors: boolean;
  effects: boolean;
  remember: (value: Quick) => void;
}) {
  const [tip, tooltip] = useState<{
    x: number;
    y: number;
    text: string;
  } | null>(null);
  const currentTextEffect = editor.getAttributes("cleanEffect").kind;
  const currentTextColor = editor.getAttributes("textStyle").color;
  const currentTextBg = editor.getAttributes("highlight").color;
  function showColorEffectTooltip(el: HTMLElement, text: string) {
    const box = el.getBoundingClientRect(),
      parent = el.closest(".cs-menu")!.getBoundingClientRect();
    tooltip({
      x: box.left - parent.left + box.width / 2,
      y: box.top - parent.top - 6,
      text,
    });
  }
  function hideColorEffectTooltip() {
    tooltip(null);
  }
  const chain = () =>
    editor.chain().focus(undefined, { scrollIntoView: false });
  function toggleTextEffect(value: string) {
    const effect = value === currentTextEffect ? "" : value;
    if (effect) chain().setMark("cleanEffect", { kind: effect }).run();
    else chain().unsetMark("cleanEffect").run();
    remember({ effect });
  }
  function applyTextColor(color: string) {
    if (color === "#2C2F2E") chain().unsetColor().run();
    else chain().setColor(color).run();
    remember({ color });
  }
  function applyTextBackground(bg: string) {
    if (bg === "transparent") chain().unsetHighlight().run();
    else chain().setHighlight({ color: bg }).run();
    remember({ bg });
  }
  return (
    <>
      {effects && (
        <>
          {" "}
          {/* Effects Section */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div
              style={{
                fontSize: 11,
                color: "#666",
                fontWeight: 500,
                fontFamily: "var(--cs-font)",
                padding: "0 2px",
              }}
            >
              Effects
            </div>
            <div style={{ display: "flex", gap: 4 }}>
              {/* No effect button */}
              {(() => {
                const active = !currentTextEffect || currentTextEffect === "";
                return (
                  <button
                    onClick={() => toggleTextEffect("")}
                    style={{
                      width: 16,
                      height: 16,
                      minWidth: 16,
                      minHeight: 16,
                      flex: "0 0 16px",
                      padding: 0,
                      margin: 0,
                      boxSizing: "content-box",
                      border: "1px solid #e0e0e0",
                      outline: active ? "2px solid #2C2F2E" : "none",
                      outlineOffset: -1,
                      background: "#fff",
                      borderRadius: active ? "2px" : "50%",
                      cursor: "pointer",
                      transition:
                        "border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1)",
                      position: "relative",
                      overflow: "hidden",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderRadius = "2px";
                      showColorEffectTooltip(
                        e.currentTarget,
                        EFFECT_TOOLTIP_LABELS.none,
                      );
                    }}
                    onMouseLeave={(e) => {
                      if (!active) e.currentTarget.style.borderRadius = "50%";
                      hideColorEffectTooltip();
                    }}
                    aria-label="No effect"
                  >
                    {/* Static "A" text icon */}
                    <span
                      style={{
                        position: "absolute",
                        top: "50%",
                        left: "50%",
                        transform: "translate(-50%, -50%)",
                        fontSize: 11,
                        fontWeight: 600,
                        color: "#666",
                        fontFamily: "var(--cs-font)",
                        lineHeight: 1,
                      }}
                    >
                      A
                    </span>
                  </button>
                );
              })()}
              {(() => {
                const active = currentTextEffect === "pulse";
                return (
                  <button
                    onClick={() => toggleTextEffect("pulse")}
                    style={{
                      width: 16,
                      height: 16,
                      minWidth: 16,
                      minHeight: 16,
                      flex: "0 0 16px",
                      border: "1px solid #e0e0e0",
                      outline: active ? "2px solid #2C2F2E" : "none",
                      outlineOffset: -1,
                      background: "#fff",
                      borderRadius: active ? "2px" : "50%",
                      cursor: "pointer",
                      transition:
                        "border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1)",
                      position: "relative",
                      overflow: "hidden",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderRadius = "2px";
                      showColorEffectTooltip(
                        e.currentTarget,
                        EFFECT_TOOLTIP_LABELS.pulse,
                      );
                    }}
                    onMouseLeave={(e) => {
                      if (!active) e.currentTarget.style.borderRadius = "50%";
                      hideColorEffectTooltip();
                    }}
                    aria-label="Pulse"
                  >
                    {/* A with pulse effect */}
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        color: "#2C2F2E",
                        fontFamily: "var(--cs-font)",
                        animation: "cs-pulsePreview 2s ease-in-out infinite",
                      }}
                    >
                      A
                    </span>
                    {/* Play indicator - slightly cut off */}
                    <div
                      style={{
                        position: "absolute",
                        bottom: -1,
                        right: -1,
                        width: 10,
                        height: 10,
                        background: "rgba(0,0,0,0.5)",
                        borderRadius: "50%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <svg
                        width="5"
                        height="5"
                        viewBox="0 0 10 10"
                        fill="white"
                      >
                        <polygon points="2,1 2,9 9,5" />
                      </svg>
                    </div>
                  </button>
                );
              })()}
              {(() => {
                const active = currentTextEffect === "rainbow";
                return (
                  <button
                    onClick={() => toggleTextEffect("rainbow")}
                    style={{
                      width: 16,
                      height: 16,
                      minWidth: 16,
                      minHeight: 16,
                      flex: "0 0 16px",
                      border: "1px solid #e0e0e0",
                      outline: active ? "2px solid #2C2F2E" : "none",
                      outlineOffset: -1,
                      background: "#fff",
                      borderRadius: active ? "2px" : "50%",
                      cursor: "pointer",
                      transition:
                        "border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1)",
                      position: "relative",
                      overflow: "hidden",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderRadius = "2px";
                      showColorEffectTooltip(
                        e.currentTarget,
                        EFFECT_TOOLTIP_LABELS.rainbow,
                      );
                    }}
                    onMouseLeave={(e) => {
                      if (!active) e.currentTarget.style.borderRadius = "50%";
                      hideColorEffectTooltip();
                    }}
                    aria-label="Rainbow"
                  >
                    {/* A with rainbow effect */}
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        fontFamily: "var(--cs-font)",
                        background:
                          "linear-gradient(90deg, #ff6b6b, #feca57, #48dbfb, #ff9ff3, #54a0ff, #5f27cd, #ff6b6b, #feca57, #48dbfb)",
                        backgroundSize: "200% 100%",
                        backgroundClip: "text",
                        WebkitBackgroundClip: "text",
                        WebkitTextFillColor: "transparent",
                        animation: "cs-rainbowPreview 3s linear infinite",
                      }}
                    >
                      A
                    </span>
                    {/* Play indicator - slightly cut off */}
                    <div
                      style={{
                        position: "absolute",
                        bottom: -1,
                        right: -1,
                        width: 10,
                        height: 10,
                        background: "rgba(0,0,0,0.5)",
                        borderRadius: "50%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <svg
                        width="5"
                        height="5"
                        viewBox="0 0 10 10"
                        fill="white"
                      >
                        <polygon points="2,1 2,9 9,5" />
                      </svg>
                    </div>
                  </button>
                );
              })()}
              {(() => {
                const active = currentTextEffect === "shake";
                return (
                  <button
                    onClick={() => toggleTextEffect("shake")}
                    style={{
                      width: 16,
                      height: 16,
                      minWidth: 16,
                      minHeight: 16,
                      flex: "0 0 16px",
                      border: "1px solid #e0e0e0",
                      outline: active ? "2px solid #2C2F2E" : "none",
                      outlineOffset: -1,
                      background: "#fff",
                      borderRadius: active ? "2px" : "50%",
                      cursor: "pointer",
                      transition:
                        "border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1)",
                      position: "relative",
                      overflow: "hidden",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderRadius = "2px";
                      showColorEffectTooltip(
                        e.currentTarget,
                        EFFECT_TOOLTIP_LABELS.shake,
                      );
                    }}
                    onMouseLeave={(e) => {
                      if (!active) e.currentTarget.style.borderRadius = "50%";
                      hideColorEffectTooltip();
                    }}
                    aria-label="Shake"
                  >
                    {/* A with shake effect */}
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        color: "#2C2F2E",
                        fontFamily: "var(--cs-font)",
                        animation: "cs-shakePreview 2s ease-in-out infinite",
                        position: "relative",
                      }}
                    >
                      A
                    </span>
                    {/* Play indicator - slightly cut off */}
                    <div
                      style={{
                        position: "absolute",
                        bottom: -1,
                        right: -1,
                        width: 10,
                        height: 10,
                        background: "rgba(0,0,0,0.5)",
                        borderRadius: "50%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <svg
                        width="5"
                        height="5"
                        viewBox="0 0 10 10"
                        fill="white"
                      >
                        <polygon points="2,1 2,9 9,5" />
                      </svg>
                    </div>
                  </button>
                );
              })()}
            </div>
          </div>
        </>
      )}
      {effects && colors && <hr />}
      {colors && (
        <>
          {" "}
          {/* Highlight Section */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div
              style={{
                fontSize: 11,
                color: "#666",
                fontWeight: 500,
                fontFamily: "var(--cs-font)",
                padding: "0 2px",
              }}
            >
              Highlight
            </div>
            <div style={{ display: "flex", gap: 4 }}>
              {PASTEL_COLORS.map((c) => {
                // Default background is transparent (none) - show as selected if no bg set
                const isSelected =
                  c === "transparent"
                    ? !currentTextBg || currentTextBg === ""
                    : currentTextBg &&
                      normalizeColor(currentTextBg) === normalizeColor(c);
                return (
                  <button
                    key={`bg-${c}`}
                    onClick={() => applyTextBackground(c)}
                    style={{
                      width: 16,
                      height: 16,
                      minWidth: 16,
                      minHeight: 16,
                      flex: "0 0 16px",
                      border: "1px solid #e0e0e0",
                      outline: isSelected ? "2px solid #2C2F2E" : "none",
                      outlineOffset: -1,
                      background: c === "transparent" ? "#fff" : c,
                      borderRadius: isSelected ? "2px" : "50%",
                      cursor: "pointer",
                      transition:
                        "border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1)",
                      position: "relative",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderRadius = "2px";
                      const normalizedColor =
                        c === "transparent" ? "transparent" : normalizeColor(c);
                      const label =
                        BG_COLOR_TOOLTIP_LABELS[normalizedColor] ||
                        c.toUpperCase();
                      showColorEffectTooltip(
                        e.currentTarget,
                        c === "transparent" ? label : `Highlight: ${label}`,
                      );
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected)
                        e.currentTarget.style.borderRadius = "50%";
                      hideColorEffectTooltip();
                    }}
                    aria-label={
                      c === "transparent" ? "No highlight" : `Highlight ${c}`
                    }
                  >
                    {c === "transparent" && (
                      <div
                        style={{
                          position: "absolute",
                          top: "50%",
                          left: "50%",
                          width: "80%",
                          height: 1.5,
                          background: "#b7b7b7",
                          transform: "translate(-50%, -50%) rotate(-45deg)",
                        }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          <hr /> {/* Text Section */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div
              style={{
                fontSize: 11,
                color: currentTextEffect === "rainbow" ? "#b7b7b7" : "#666",
                fontWeight: 500,
                fontFamily: "var(--cs-font)",
                padding: "0 2px",
              }}
            >
              Text{" "}
              {currentTextEffect === "rainbow" && (
                <span style={{ fontSize: 10, fontWeight: 400 }}>
                  (Rainbow active)
                </span>
              )}
            </div>
            <div
              style={{ display: "flex", gap: 4 }}
              title={
                currentTextEffect === "rainbow"
                  ? "Remove Rainbow to change the text color"
                  : undefined
              }
            >
              {NUMBER_COLORS.map((c) => {
                // Default text color is black (#2C2F2E), so if no color is set, black should be selected
                const isSelected = currentTextColor
                  ? normalizeColor(currentTextColor) === normalizeColor(c)
                  : c === "#2C2F2E";
                const isDisabled = currentTextEffect === "rainbow";
                return (
                  <button
                    key={`tc-${c}`}
                    onClick={() => !isDisabled && applyTextColor(c)}
                    disabled={isDisabled}
                    style={{
                      width: 16,
                      height: 16,
                      minWidth: 16,
                      minHeight: 16,
                      flex: "0 0 16px",
                      border: "1px solid #e0e0e0",
                      outline:
                        isSelected && !isDisabled
                          ? "2px solid #2C2F2E"
                          : "none",
                      outlineOffset: -1,
                      background: c,
                      borderRadius: isSelected && !isDisabled ? "2px" : "50%",
                      cursor: isDisabled ? "not-allowed" : "pointer",
                      transition:
                        "border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1)",
                      opacity: isDisabled ? 0.4 : 1,
                    }}
                    onMouseEnter={(e) => {
                      if (!isDisabled) {
                        e.currentTarget.style.borderRadius = "2px";
                        const normalizedColor = normalizeColor(c);
                        const label =
                          TEXT_COLOR_TOOLTIP_LABELS[normalizedColor] ||
                          c.toUpperCase();
                        showColorEffectTooltip(e.currentTarget, label);
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected && !isDisabled)
                        e.currentTarget.style.borderRadius = "50%";
                      hideColorEffectTooltip();
                    }}
                    aria-label={`Text ${c}`}
                  />
                );
              })}
            </div>
          </div>
        </>
      )}
      {tip && (
        <span
          role="tooltip"
          className="cs-tip"
          style={{ left: tip.x, top: tip.y }}
        >
          {tip.text}
        </span>
      )}
    </>
  );
}
