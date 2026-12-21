import { useEffect, useRef, useState } from "react";
import { ChevronsLeft, ListTree, X } from "lucide-react";
import type { Editor } from "@tiptap/core";

type Entry = { el: HTMLElement; text: string; level: number };
export function Contents({ editor }: { editor: Editor | null }) {
  const [rows, setRows] = useState<Entry[]>([]);
  const [active, select] = useState<HTMLElement>();
  const [folded, fold] = useState(false);
  const [mobile, open] = useState(false);
  const lock = useRef<{ el: HTMLElement; until: number } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!editor) return;
    const doc = editor.view.dom;
    function read() {
      setRows(
        Array.from(
          doc.querySelectorAll<HTMLElement>(
            'h1,h2,h3,h4,h5,h6,h7,[data-cs-level="7"]',
          ),
          (el) => ({
            el,
            text:
              (
                el.querySelector<HTMLElement>(".cs-heading-content") ?? el
              ).innerText.trim() || "Untitled",
            level: Number(el.dataset.csLevel ?? el.tagName[1]),
          }),
        ),
      );
    }
    read();
    editor.on("update", read);
    return () => {
      editor.off("update", read);
    };
  }, [editor]);
  useEffect(() => {
    let id = 0;
    function track() {
      if (
        lock.current &&
        performance.now() < lock.current.until &&
        lock.current.el.isConnected
      )
        return;
      const top = Math.max(100, window.innerHeight * 0.23);
      const passed = rows.filter(
        ({ el }) => el.getBoundingClientRect().top <= top,
      );
      const bottom =
        window.scrollY > 0 &&
        window.innerHeight + window.scrollY >=
          document.documentElement.scrollHeight - 3;
      select((bottom ? rows.at(-1) : (passed.at(-1) ?? rows[0]))?.el);
    }
    function schedule() {
      cancelAnimationFrame(id);
      id = requestAnimationFrame(track);
    }
    function unlock() {
      lock.current = null;
      schedule();
    }
    function key(ev: KeyboardEvent) {
      if (ev.key === "Escape" && mobile) {
        open(false);
        trigger.current?.focus();
      } else if (
        ["PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown"].includes(
          ev.key,
        )
      )
        unlock();
    }
    track();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", unlock);
    window.addEventListener("wheel", unlock, { passive: true });
    window.addEventListener("touchstart", unlock, { passive: true });
    window.addEventListener("keydown", key);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", unlock);
      window.removeEventListener("wheel", unlock);
      window.removeEventListener("touchstart", unlock);
      window.removeEventListener("keydown", key);
    };
  }, [rows, mobile]);
  function go(el: HTMLElement) {
    lock.current = { el, until: performance.now() + 1500 };
    select(el);
    open(false);
    if (editor) {
      const end = editor.view.posAtDOM(el, el.childNodes.length);
      editor.commands.setTextSelection(end);
    }
    el.scrollIntoView({
      block: "start",
      behavior: matchMedia("(prefers-reduced-motion:reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  return (
    <div
      className={
        "outline" + (folded ? " folded" : "") + (mobile ? " opened" : "")
      }
    >
      <button
        className="mobile-toggle"
        aria-expanded={mobile}
        ref={trigger}
        onClick={() => open(!mobile)}
      >
        <ListTree />
        Contents
      </button>
      {mobile && (
        <button
          className="scrim"
          aria-label="Dismiss navigation"
          onClick={() => open(false)}
        />
      )}
      <div
        className="outline-inner"
        role="navigation"
        aria-label="Table of contents"
      >
        <div className="outline-title">
          <span>Contents</span>
          <button
            className="fold"
            onClick={() => fold(!folded)}
            aria-expanded={!folded}
            aria-label={folded ? "Expand contents" : "Collapse contents"}
            title={folded ? "Expand contents" : "Collapse contents"}
          >
            {folded ? <ListTree /> : <ChevronsLeft />}
          </button>
          <button
            className="mobile-close"
            aria-label="Close contents"
            onClick={() => open(false)}
          >
            <X />
          </button>
        </div>
        <div className="outline-items">
          {rows.map(({ el, text, level }, i) => (
            <button
              key={i}
              style={{ paddingLeft: 8 + (level - 1) * 9 }}
              aria-current={active === el ? "location" : undefined}
              title={text}
              onClick={() => go(el)}
            >
              {text}
            </button>
          ))}
          {!rows.length && <p>Add a heading to see it here.</p>}
        </div>
      </div>
    </div>
  );
}
