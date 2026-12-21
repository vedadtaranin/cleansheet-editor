import { useRef, useState, useEffect, type ReactNode } from "react";
import type { Editor } from "@tiptap/core";
import { BlockIcon } from "./icons.js";
export function currentKind(e: Editor) {
  const active = [
    "blockquote",
    "copyField",
    "formulaField",
    "code",
    "taskList",
    "orderedList",
    "bulletList",
  ].find((k) => e.isActive(k));
  if (active) return active;
  if (e.isActive("codeBlock")) return "code";
  if (e.isActive("headingSeven")) return "h7";
  const level = e.getAttributes("heading").level;
  return level ? "h" + level : "p";
}
export function Format({
  e,
  quotes,
  headings,
  lists,
  code,
  close,
  up,
  extra,
}: {
  e: Editor;
  quotes: boolean;
  headings: boolean;
  lists: boolean;
  code: boolean;
  close: () => void;
  up: boolean;
  extra: ReactNode;
}) {
  const [sub, show] = useState(false);
  const [side, position] = useState({ left: 203, top: 82 });
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  function expand(el: HTMLElement) {
    window.clearTimeout(timer.current);
    const r = el.parentElement!.getBoundingClientRect();
    const left =
      r.right + 184 < window.innerWidth
        ? 203
        : r.left > 190
          ? -183
          : Math.max(-r.left + 6, window.innerWidth - r.left - 187);
    position({
      left,
      top: Math.max(
        6 - r.top,
        Math.min(window.innerHeight - 145 - r.top, up ? r.height - 215 : 82),
      ),
    });
    show(true);
  }
  const leave = () => {
    timer.current = window.setTimeout(() => show(false), 250);
  };
  const chain = () => e.chain().focus(undefined, { scrollIntoView: false });
  function row(
    label: string,
    kind: string,
    run: () => void,
    active = e.isActive(kind),
  ) {
    return (
      <button
        type="button"
        key={label}
        aria-label={label}
        aria-pressed={active}
        onClick={() => {
          run();
          close();
        }}
      >
        <b>{kind === "p" ? "T" : <BlockIcon kind={kind} />}</b>
        {label}
      </button>
    );
  }
  function heading(level: 1 | 2 | 3 | 4 | 5 | 6 | 7) {
    const active =
      level === 7
        ? e.isActive("headingSeven")
        : e.isActive("heading", { level });
    return row(
      "Heading " + level,
      "h" + level,
      () => {
        const c = chain().clearNodes();
        if (!active) {
          if (level === 7) c.setNode("headingSeven");
          else c.setHeading({ level });
        }
        c.run();
      },
      active,
    );
  }
  return (
    <>
      {quotes &&
        row("Quote", "blockquote", () => chain().toggleBlockquote().run())}
      {row("Formula field", "formulaField", () => {
        const { from, to } = e.state.selection;
        const formula = e.state.doc.textBetween(from, to, " ");
        const c = chain();
        if (e.isActive("heading") || e.isActive("headingSeven"))
          c.setParagraph();
        c.insertFormelFeld({ formula }).run();
      })}
      {row("Copy field", "copyField", () =>
        chain().toggleMark("copyField").run(),
      )}
      {code && row("Code field", "code", () => chain().toggleCode().run())}
      <hr />
      {lists && (
        <>
          {row("Task list", "taskList", () => chain().toggleTaskList().run())}
          {row("Numbered list", "orderedList", () =>
            chain().toggleOrderedList().run(),
          )}
          {row("Bullet list", "bulletList", () =>
            chain().toggleBulletList().run(),
          )}
          <hr />
        </>
      )}
      {headings && (
        <>
          <button
            type="button"
            aria-label="More levels"
            aria-expanded={sub}
            aria-pressed={/^h[3-7]$/.test(currentKind(e))}
            onClick={(ev) => expand(ev.currentTarget)}
            onMouseEnter={(ev) => expand(ev.currentTarget)}
            onMouseLeave={leave}
          >
            <b>
              H<sub>n</sub>
            </b>
            More levels
            <svg
              className="cs-side"
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
            >
              <path
                d="M15 5l-7 7 7 7"
                stroke="#888"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          {sub && (
            <div
              role="group"
              aria-label="More headings"
              className="cs-glass cs-menu cs-sub"
              onMouseEnter={() => window.clearTimeout(timer.current)}
              onMouseLeave={leave}
              style={{ left: side.left, top: side.top }}
            >
              {([7, 6, 5, 4, 3] as const).map(heading)}
            </div>
          )}
          {heading(2)}
          {heading(1)}
        </>
      )}
      {row(
        "Text",
        "p",
        () => chain().clearNodes().unsetMark("copyField").unsetCode().run(),
        currentKind(e) === "p",
      )}
      {extra}
    </>
  );
}
