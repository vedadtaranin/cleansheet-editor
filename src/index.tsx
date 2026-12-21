"use client";
import { useEffect, useState, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Editor } from "@tiptap/core";
import type {} from "@tiptap/starter-kit";
import { useSelection } from "./position.js";
import { icons, ColorIcon, BlockIcon, type Quick } from "./icons.js";
import { Format, currentKind } from "./Format.js";
import { Colors } from "./Colors.js";
export { cleanSheetExtensions } from "./extensions.js";
type Feature =
  | "headings"
  | "lists"
  | "quotes"
  | "colors"
  | "effects"
  | "links"
  | "emojis"
  | "fonts"
  | "alignment"
  | "code";
type Action = { label: string; icon: ReactNode; run: (editor: Editor) => void };
export type CleanSheetToolbarProps = {
  editor: Editor | null;
  actions?: Action[];
  onComment?: (editor: Editor) => void;
  onPage?: (editor: Editor) => void;
  onWrite?: (editor: Editor) => void;
} & Partial<Record<Feature, boolean>>;
type Panel = "Format" | "Appearance" | "Alignment" | "Link" | "More";

export function CleanSheetToolbar({
  editor,
  ...props
}: CleanSheetToolbarProps) {
  return editor && !editor.isDestroyed ? (
    <Tools key={editor.instanceId} editor={editor} {...props} />
  ) : null;
}
function Tools({
  editor: e,
  actions = [],
  onComment,
  onPage,
  onWrite,
  headings = true,
  lists = true,
  quotes = true,
  colors = true,
  effects = true,
  links = true,
  emojis = true,
  fonts = true,
  alignment = true,
  code = true,
}: CleanSheetToolbarProps & { editor: Editor }) {
  const root = useRef<HTMLDivElement | null>(null);
  const [panel, set] = useState<Panel | null>(null);
  const [tip, hint] = useState<{
    x: number;
    text: string;
    below: boolean;
  } | null>(null);
  const [href, url] = useState("");
  const [quickFormat, setQuickFormat] = useState<Quick | null>(null);
  const timer = useRef<number>(undefined);
  const cancel = () => window.clearTimeout(timer.current);
  const close = () => {
    cancel();
    set(null);
    hint(null);
  };
  const { shown, bar, attach } = useSelection(e, root, close);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  if (!shown || e.isDestroyed) return null;
  const chain = () => e.chain().focus(undefined, { scrollIntoView: false });
  const rect = bar.refs.floating.current?.getBoundingClientRect();
  const opensUp = (p: Panel | null) =>
    window.innerHeight - bar.y - (rect?.height ?? 34) <
    (p === "Alignment" ? 110 : 290);
  const up = opensUp(panel);
  const align = e.isActive({ textAlign: "center" })
    ? "center"
    : e.isActive({ textAlign: "right" })
      ? "right"
      : "left";
  const kind = currentKind(e);
  function showTip(el: HTMLElement, text: string, below = false) {
    const r = el.getBoundingClientRect();
    hint({
      text,
      x:
        Math.max(46, Math.min(window.innerWidth - 46, r.left + r.width / 2)) -
        bar.x,
      below,
    });
  }
  function open(p: Panel) {
    cancel();
    set(p);
  }
  function leave() {
    hint(null);
    cancel();
    timer.current = window.setTimeout(() => set(null), 140);
  }
  function action(
    label: string,
    icon: ReactNode,
    run: () => void,
    active?: boolean,
  ) {
    return (
      <button
        type="button"
        aria-label={label}
        aria-pressed={active}
        onMouseEnter={(ev) => {
          cancel();
          set(null);
          showTip(ev.currentTarget, label);
        }}
        onMouseLeave={() => hint(null)}
        onClick={() => {
          close();
          run();
        }}
      >
        {icon}
      </button>
    );
  }
  function trigger(p: Panel, icon: ReactNode, label: string) {
    const expanded = panel === p;
    function toggle() {
      if (expanded) close();
      else open(p);
    }
    return (
      <div
        data-trigger={p}
        className="cs-trigger"
        onMouseEnter={(ev) => {
          if (window.matchMedia?.("(hover: none)").matches) return;
          open(p);
          showTip(ev.currentTarget, label, opensUp(p));
        }}
        onMouseLeave={leave}
      >
        <button
          type="button"
          aria-label={p}
          aria-expanded={expanded}
          onClick={() => {
            if (p !== "Appearance" || !quickFormat) return toggle();
            const c = chain();
            if (quickFormat.color) c.setColor(quickFormat.color);
            if (quickFormat.bg) c.setHighlight({ color: quickFormat.bg });
            if (quickFormat.effect)
              c.setMark("cleanEffect", { kind: quickFormat.effect });
            c.run();
          }}
        >
          {icon}
        </button>
        <button
          type="button"
          aria-label={label + " menu"}
          aria-expanded={expanded}
          onClick={toggle}
          tabIndex={-1}
          className="cs-arrow"
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            style={{
              transform:
                expanded && !opensUp(p) ? "rotate(0deg)" : "rotate(180deg)",
            }}
          >
            <path
              d="M6 9l6 6 6-6"
              stroke="#888"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
    );
  }
  function remember(value: Quick) {
    setQuickFormat((prev) => {
      const next = { ...prev, ...value };
      if (!next.color || next.color === "#2C2F2E") delete next.color;
      if (!next.bg || next.bg === "transparent") delete next.bg;
      if (!next.effect) delete next.effect;
      return Object.keys(next).length ? next : null;
    });
  }
  const start =
    panel === "Format" || panel === "More"
      ? 0
      : (root.current?.querySelector<HTMLElement>(
          '[data-trigger="' + panel + '"]',
        )?.offsetLeft ?? 0) - (panel === "Alignment" ? 3 : 1);
  const width =
    panel === "Appearance"
      ? Math.max(190, (rect?.width ?? 0) - start - 4)
      : panel === "Alignment"
        ? 150
        : 200;
  const left = Math.max(
    8 - bar.x,
    Math.min(start, window.innerWidth - width - 8 - bar.x),
  );
  function extra(label: string, run: () => void, icon?: ReactNode) {
    return (
      <button
        key={label}
        type="button"
        aria-label={label}
        onClick={() => {
          close();
          run();
        }}
      >
        {icon}
        {label}
      </button>
    );
  }
  const link = cleanUrl(href);
  return createPortal(
    <div
      className="cs-root"
      ref={attach}
      style={{
        ...bar.floatingStyles,
        visibility:
          !bar.isPositioned || bar.middlewareData.hide?.referenceHidden
            ? "hidden"
            : "visible",
      }}
      onMouseDown={(ev) => {
        if (!(ev.target instanceof HTMLInputElement)) ev.preventDefault();
      }}
    >
      {panel === "Link" ? (
        <form
          className="cs-glass cs-link"
          onSubmit={(ev) => {
            ev.preventDefault();
            if (link) {
              chain().setLink({ href: link }).run();
              close();
            }
          }}
        >
          {icons.link}
          <input
            autoFocus
            aria-label="URL"
            value={href}
            onChange={(ev) => url(ev.target.value)}
            placeholder="Enter URL..."
          />
          <i />
          <button aria-label="Apply link" disabled={!link}>
            OK
          </button>
          {e.isActive("link") && (
            <button
              type="button"
              aria-label="Remove link"
              onClick={() => {
                chain().unsetLink().run();
                close();
              }}
            >
              Unlink
            </button>
          )}
          <button
            type="button"
            aria-label="Close"
            onClick={() => {
              e.view.focus();
              close();
            }}
          >
            ×
          </button>
        </form>
      ) : (
        <div
          role="toolbar"
          aria-label="Format selection"
          className="cs-glass cs-bar"
          onMouseMove={(ev) => {
            const el = ev.currentTarget,
              r = el.getBoundingClientRect();
            const x = (ev.clientX - r.left) / r.width,
              y = (ev.clientY - r.top) / r.height;
            el.style.setProperty("--glass-x", x * 100 + "%");
            el.style.setProperty("--glass-y", y * 100 + "%");
            el.style.setProperty("--glass-tx", (x - 0.5) * 8 + "px");
            el.style.setProperty("--glass-ty", (y - 0.5) * 6 + "px");
          }}
          onMouseLeave={(ev) => {
            for (const key of ["x", "y", "tx", "ty"])
              ev.currentTarget.style.removeProperty("--glass-" + key);
            hint(null);
          }}
        >
          {action(onWrite ? "Writing tools" : "More", icons.write, () =>
            onWrite ? onWrite(e) : open("More"),
          )}
          <i />
          {trigger("Format", <BlockIcon kind={kind} />, "Text format")}
          <i />
          {action(
            "Bold",
            icons.bold,
            () => chain().toggleBold().run(),
            e.isActive("bold"),
          )}
          {action(
            "Italic",
            icons.italic,
            () => chain().toggleItalic().run(),
            e.isActive("italic"),
          )}
          {action(
            "Underline",
            icons.underline,
            () => chain().toggleUnderline().run(),
            e.isActive("underline"),
          )}
          {action(
            "Strikethrough",
            <s>S</s>,
            () => chain().toggleStrike().run(),
            e.isActive("strike"),
          )}
          {(colors || effects) && (
            <>
              <i />
              {trigger(
                "Appearance",
                <ColorIcon quickFormat={quickFormat} />,
                "Colors",
              )}
            </>
          )}
          {alignment && (
            <>
              <i />
              {trigger("Alignment", icons[align], "Alignment")}
            </>
          )}
          {links && (
            <>
              <i />
              {action("Link", icons.link, () => {
                url(e.getAttributes("link").href || "");
                open("Link");
              })}
            </>
          )}
          {onPage && (
            <>
              <i />
              {action("Create subpage", icons.page, () => onPage(e))}
            </>
          )}
          {onComment && (
            <>
              <i />
              {action("Comment", icons.comment, () => onComment(e))}
            </>
          )}
        </div>
      )}
      {tip && (
        <span
          className="cs-tip"
          role="tooltip"
          style={{
            left: tip.x,
            ...(tip.below
              ? { top: "calc(100% + 3px)", transform: "translateX(-50%)" }
              : { top: -3 }),
          }}
        >
          {tip.text}
        </span>
      )}
      {panel && panel !== "Link" && (
        <div
          key={panel}
          className={"cs-glass cs-menu cs-" + panel}
          role="group"
          aria-label={panel + " options"}
          data-up={up}
          style={{
            left,
            width,
            ...(up
              ? { bottom: "calc(100% + 3px)" }
              : { top: "calc(100% + 3px)" }),
          }}
          onMouseEnter={() => {
            cancel();
            hint(null);
          }}
          onMouseLeave={leave}
        >
          {panel === "Format" && (
            <Format
              {...{ e, quotes, headings, lists, code, close, up }}
              extra={onWrite ? extra("More", () => open("More")) : null}
            />
          )}
          {panel === "Alignment" &&
            (["left", "center", "right"] as const).map((a) => (
              <button
                type="button"
                aria-label={"Align " + a}
                key={a}
                aria-pressed={a === align}
                onClick={() => {
                  chain().setTextAlign(a).run();
                  close();
                }}
              >
                <b>{icons[a]}</b>
                {a === "center" ? "Center" : "Align " + a}
              </button>
            ))}
          {panel === "Appearance" && (
            <Colors {...{ editor: e, colors, effects, remember }} />
          )}
          {panel === "More" && (
            <>
              {extra("Clear formatting", () => chain().unsetAllMarks().run())}
              {code &&
                extra("Code block", () => chain().toggleCodeBlock().run())}
              {fonts && (
                <>
                  <div className="cs-row">
                    {["Serif", "Sans-serif", "Monospace"].map((f) =>
                      extra(f, () => chain().setFontFamily(f).run()),
                    )}
                  </div>
                  <div className="cs-row">
                    {[14, 16, 18, 22, 28, 36].map((n) =>
                      extra(n + "", () =>
                        chain()
                          .setFontSize(n + "px")
                          .run(),
                      ),
                    )}
                  </div>
                </>
              )}
              {emojis && (
                <div className="cs-row">
                  {["✨", "❤️", "👍", "✅", "💡", "🎉"].map((x) =>
                    extra(x, () =>
                      chain().insertContentAt(e.state.selection.to, x).run(),
                    ),
                  )}
                </div>
              )}
              {actions.map((a) => extra(a.label, () => a.run(e), a.icon))}
            </>
          )}
        </div>
      )}
    </div>,
    document.body,
  );
}
function cleanUrl(input: string) {
  const raw = input.trim();
  if (!raw || /\s/.test(raw)) return;
  try {
    const u = new URL(/^[a-z][\w+.-]*:/i.test(raw) ? raw : "https://" + raw);
    if (u.protocol === "mailto:" && u.pathname.includes("@")) return u.href;
    if (["http:", "https:"].includes(u.protocol) && u.hostname.includes("."))
      return u.href;
  } catch {
    return;
  }
}
