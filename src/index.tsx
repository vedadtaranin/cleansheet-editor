"use client";
import { useEffect, useState, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { posToDOMRect, type Editor } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import type {} from "@tiptap/starter-kit";
import {
  useFloating,
  offset,
  flip,
  shift,
  autoUpdate,
  hide,
} from "@floating-ui/react-dom";
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  ChevronDown,
  AlignLeft,
  AlignRight,
  AlignCenter,
  AlignJustify,
  List,
  ListOrdered,
  ListTodo,
  Quote,
  Code,
  SquareCode,
  Link2,
  Unlink,
  Check,
  Smile,
  Ellipsis,
  RemoveFormatting,
  Type,
  Pilcrow,
} from "lucide-react";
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
} & Partial<Record<Feature, boolean>>;
type Panel = "Format" | "Appearance" | "Alignment" | "Link" | "More";
const middleware = [
  offset(10),
  flip({ padding: 8 }),
  shift({ padding: 8 }),
  hide(),
];
const floating = {
  strategy: "fixed" as const,
  middleware,
  whileElementsMounted: autoUpdate,
};
const inks = [
  "#222936",
  "#617182",
  "#a13b50",
  "#c26311",
  "#157451",
  "#2958c5",
  "#7443b5",
];
const washes = [
  "#e3e7ed",
  "#ffdfdf",
  "#ffe9c9",
  "#fff2ab",
  "#cdf3dc",
  "#cfe4ff",
  "#e7d8ff",
];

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
  const [shown, show] = useState(false),
    [panel, set] = useState<Panel | null>(null),
    [href, url] = useState(""),
    [error, invalid] = useState(false);
  const [, refresh] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const [below, placeBelow] = useState(false);
  const bar = useFloating({ ...floating, placement: below ? "bottom" : "top" });
  const pop = useFloating({
    ...floating,
    placement: bar.placement === "top" ? "top" : "bottom",
    middleware: [
      offset(({ placement }) => {
        // If the menu flips toward the text, clear both the bar and the selection.
        const sameSide = placement === bar.placement;
        const rect = bar.refs.reference.current?.getBoundingClientRect();
        return sameSide || !rect
          ? 10
          : Math.min(rect.height + 24, window.innerHeight / 3);
      }),
      flip({ padding: 8 }),
      shift({ padding: 8, crossAxis: true }),
    ],
  });
  const anchor = bar.refs.setReference;
  useEffect(() => {
    const dom = e.view.dom;
    function close() {
      show(false);
      set(null);
    }
    function newSelection() {
      set(null);
      sync();
    }
    function sync() {
      if (e.isDestroyed || !e.isEditable) return close();
      const s = e.state.selection;
      if (
        s.empty ||
        !(s instanceof TextSelection) ||
        !e.state.doc.textBetween(s.from, s.to).trim()
      )
        return close();
      if (!e.isFocused && !root.current?.contains(document.activeElement))
        return;
      const rect = () =>
        e.isDestroyed
          ? new DOMRect()
          : posToDOMRect(e.view, e.state.selection.from, e.state.selection.to);
      anchor({ contextElement: dom, getBoundingClientRect: rect });
      const start = e.view.coordsAtPos(s.from),
        end = e.view.coordsAtPos(s.to, -1);
      placeBelow(s.head > s.anchor && end.top >= start.bottom - 1);
      show(true);
      refresh((n) => n + 1);
    }
    function outside(ev: Event) {
      if (
        !root.current?.contains(ev.target as Node) &&
        !dom.contains(ev.target as Node)
      )
        close();
    }
    function keys(ev: KeyboardEvent) {
      if (
        !root.current?.contains(ev.target as Node) &&
        !dom.contains(ev.target as Node)
      )
        return;
      if (ev.key === "Escape") {
        ev.preventDefault();
        e.view.focus();
        close();
      }
      if (ev.altKey && ev.key === "F10") {
        ev.preventDefault();
        root.current?.querySelector("button")?.focus();
      }
    }
    e.on("selectionUpdate", newSelection)
      .on("transaction", sync)
      .on("focus", sync)
      .on("destroy", close);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", keys);
    sync();
    return () => {
      e.off("selectionUpdate", newSelection)
        .off("transaction", sync)
        .off("focus", sync)
        .off("destroy", close);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", keys);
    };
  }, [e, anchor]);
  if (!shown || e.isDestroyed) return null;
  const chain = () => e.chain().focus(undefined, { scrollIntoView: false });
  function button(
    label: string,
    icon: ReactNode,
    run: () => void,
    active?: boolean,
  ) {
    return (
      <button
        key={label}
        type="button"
        aria-label={label}
        title={label}
        aria-pressed={active}
        onClick={() => {
          set(null);
          run();
        }}
      >
        {icon}
      </button>
    );
  }
  function toggle(name: Panel, icon: ReactNode) {
    return (
      <button
        type="button"
        aria-label={name}
        title={name}
        aria-expanded={panel === name}
        onClick={(ev) => {
          pop.refs.setReference(ev.currentTarget);
          if (name === "Link") {
            url(e.getAttributes("link").href || "");
            invalid(false);
          }
          set(panel === name ? null : name);
        }}
      >
        {icon}
      </button>
    );
  }
  const level = e.getAttributes("heading").level;
  const swatches = (bg: boolean) => (
    <>
      <small>{bg ? "Highlight" : "Text color"}</small>
      <div className="cs-row">
        {(bg ? washes : inks).map((c) =>
          button(
            (bg ? "Highlight " : "Text ") + c,
            <span className="cs-dot" style={{ background: c }} />,
            () =>
              bg
                ? chain().setHighlight({ color: c }).run()
                : chain().setColor(c).run(),
          ),
        )}
        {button(bg ? "Remove highlight" : "Default color", "×", () =>
          bg ? chain().unsetHighlight().run() : chain().unsetColor().run(),
        )}
      </div>
    </>
  );
  return createPortal(
    <div
      ref={root}
      className="cs-root"
      style={{
        visibility:
          !bar.isPositioned || bar.middlewareData.hide?.referenceHidden
            ? "hidden"
            : "visible",
      }}
      onMouseDown={(ev) => {
        if (!(ev.target instanceof HTMLInputElement)) ev.preventDefault();
      }}
    >
      <div
        ref={bar.refs.setFloating}
        style={bar.floatingStyles}
        className="cs-box cs-bar"
        role="toolbar"
        aria-label="Format selection"
      >
        {toggle(
          "Format",
          <>
            {level ? "H" + level : "Text"}
            <ChevronDown size={13} />
          </>,
        )}
        <i />
        {button(
          "Bold",
          <Bold />,
          () => chain().toggleBold().run(),
          e.isActive("bold"),
        )}
        {button(
          "Italic",
          <Italic />,
          () => chain().toggleItalic().run(),
          e.isActive("italic"),
        )}
        {button(
          "Underline",
          <Underline />,
          () => chain().toggleUnderline().run(),
          e.isActive("underline"),
        )}
        {button(
          "Strikethrough",
          <Strikethrough />,
          () => chain().toggleStrike().run(),
          e.isActive("strike"),
        )}
        <i />
        {(colors || effects || fonts) &&
          toggle("Appearance", <span className="cs-a">A</span>)}
        {alignment && toggle("Alignment", <AlignLeft />)}
        {links && toggle("Link", <Link2 />)}
        {toggle("More", <Ellipsis />)}
      </div>
      {panel && (
        <div
          key={panel}
          ref={pop.refs.setFloating}
          style={{
            ...pop.floatingStyles,
            visibility: pop.isPositioned ? undefined : "hidden",
          }}
          className="cs-box cs-pop"
          role="group"
          aria-label={panel + " options"}
        >
          {panel === "Format" && (
            <>
              {button(
                "Paragraph",
                <>
                  <Pilcrow />
                  Paragraph
                </>,
                () => chain().clearNodes().run(),
              )}
              {headings && (
                <div className="cs-row">
                  {([1, 2, 3, 4, 5, 6] as const).map((l) =>
                    button(
                      "Heading " + l,
                      "H" + l,
                      () => chain().toggleHeading({ level: l }).run(),
                      level === l,
                    ),
                  )}
                </div>
              )}
              {lists && (
                <>
                  {button(
                    "Bullet list",
                    <>
                      <List />
                      Bullet list
                    </>,
                    () => chain().toggleBulletList().run(),
                    e.isActive("bulletList"),
                  )}
                  {button(
                    "Numbered list",
                    <>
                      <ListOrdered />
                      Numbered list
                    </>,
                    () => chain().toggleOrderedList().run(),
                    e.isActive("orderedList"),
                  )}
                  {button(
                    "Task list",
                    <>
                      <ListTodo />
                      Task list
                    </>,
                    () => chain().toggleTaskList().run(),
                    e.isActive("taskList"),
                  )}
                </>
              )}
              {quotes &&
                button(
                  "Quote",
                  <>
                    <Quote />
                    Quote
                  </>,
                  () => chain().toggleBlockquote().run(),
                  e.isActive("blockquote"),
                )}
              {code &&
                button(
                  "Code block",
                  <>
                    <SquareCode />
                    Code block
                  </>,
                  () => chain().toggleCodeBlock().run(),
                  e.isActive("codeBlock"),
                )}
            </>
          )}
          {panel === "Appearance" && (
            <>
              {fonts && (
                <>
                  <small>Typeface</small>
                  <div className="cs-row">
                    {["Serif", "Sans-serif", "Monospace"].map((f) =>
                      button(
                        f,
                        <span style={{ fontFamily: f }}>{f}</span>,
                        () => chain().setFontFamily(f).run(),
                      ),
                    )}
                  </div>
                  <div className="cs-row">
                    {[14, 16, 18, 22, 28, 36].map((n) =>
                      button(n + " px", n, () =>
                        chain()
                          .setFontSize(n + "px")
                          .run(),
                      ),
                    )}
                  </div>
                </>
              )}
              {colors && (
                <>
                  {swatches(false)}
                  {swatches(true)}
                </>
              )}
              {effects && (
                <>
                  <small>Effects</small>
                  <div className="cs-row">
                    {["pulse", "rainbow", "shake"].map((kind) =>
                      button(
                        kind,
                        kind,
                        () => chain().toggleMark("cleanEffect", { kind }).run(),
                        e.isActive("cleanEffect", { kind }),
                      ),
                    )}
                  </div>
                </>
              )}
            </>
          )}
          {panel === "Alignment" && (
            <div className="cs-row">
              {Object.entries({
                left: AlignLeft,
                center: AlignCenter,
                right: AlignRight,
                justify: AlignJustify,
              }).map(([a, Icon]) =>
                button(
                  "Align " + a,
                  <Icon />,
                  () => chain().setTextAlign(a).run(),
                  e.isActive({ textAlign: a }),
                ),
              )}
            </div>
          )}
          {panel === "Link" && (
            <form
              onSubmit={(ev) => {
                ev.preventDefault();
                try {
                  const u = new URL(href.trim());
                  if (!["http:", "https:", "mailto:"].includes(u.protocol))
                    throw Error();
                  chain().setLink({ href: u.href }).run();
                  set(null);
                } catch {
                  invalid(true);
                }
              }}
            >
              <div className="cs-row">
                <input
                  autoFocus
                  aria-label="URL"
                  value={href}
                  onChange={(ev) => url(ev.target.value)}
                  placeholder="https://example.com"
                />
                <button aria-label="Apply link">
                  <Check />
                </button>
                {button("Remove link", <Unlink />, () =>
                  chain().unsetLink().run(),
                )}
              </div>
              {error && (
                <small role="alert">Use https://, http:// or mailto:</small>
              )}
            </form>
          )}
          {panel === "More" && (
            <>
              {code &&
                button(
                  "Inline code",
                  <>
                    <Code />
                    Inline code
                  </>,
                  () => chain().toggleCode().run(),
                  e.isActive("code"),
                )}
              {button(
                "Clear formatting",
                <>
                  <RemoveFormatting />
                  Clear formatting
                </>,
                () => chain().unsetAllMarks().run(),
              )}
              {emojis && (
                <>
                  <small>Append emoji</small>
                  <div className="cs-row">
                    {["✨", "❤️", "👍", "✅", "💡", "🎉"].map((x) =>
                      button(x, x, () =>
                        chain().insertContentAt(e.state.selection.to, x).run(),
                      ),
                    )}
                  </div>
                </>
              )}
              {actions.map((a) =>
                button(
                  a.label,
                  <>
                    {a.icon ?? <Type />}
                    {a.label}
                  </>,
                  () => a.run(e),
                ),
              )}
            </>
          )}
        </div>
      )}
    </div>,
    document.body,
  );
}
