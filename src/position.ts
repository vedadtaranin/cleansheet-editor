import {
  useEffect,
  useRef,
  useState,
  useCallback,
  type MutableRefObject,
} from "react";
import { posToDOMRect, type Editor } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import {
  useFloating,
  offset,
  flip,
  shift,
  autoUpdate,
  hide,
} from "@floating-ui/react-dom";

const middleware = [
  offset(5),
  flip({ padding: 8 }),
  shift(({ elements }) => {
    const reference = elements.reference;
    const context =
      "contextElement" in reference ? reference.contextElement : null;
    const bounds = context?.closest("[data-cs-toolbar-bounds]");
    if (!bounds || bounds.clientWidth < elements.floating.offsetWidth + 16)
      return { padding: 8 };
    return { padding: 8, boundary: bounds };
  }),
  hide(),
];
type Gesture = { x: number; y: number; detail: number; started: number };

export function useSelection(
  editor: Editor,
  root: MutableRefObject<HTMLDivElement | null>,
  dismiss: () => void,
) {
  const [shown, show] = useState(false);
  const [, refresh] = useState(0);
  const [below, setBelow] = useState(false);
  const bar = useFloating({
    strategy: "fixed",
    middleware,
    placement: below ? "bottom" : "top",
    whileElementsMounted: autoUpdate,
  });
  const anchor = bar.refs.setReference;
  const reset = useRef(dismiss);
  reset.current = dismiss;
  useEffect(() => {
    const dom = editor.view.dom;
    let press: Gesture | undefined;
    let waiting = false;
    let timer: number | undefined;
    let position: { x: number; down: boolean; block?: Element } | undefined;
    function close() {
      window.clearTimeout(timer);
      waiting = false;
      show(false);
      reset.current();
    }
    function sync() {
      if (press || waiting) return;
      if (editor.isDestroyed || !editor.isEditable) return close();
      const s = editor.state.selection;
      if (
        s.empty ||
        !(s instanceof TextSelection) ||
        !editor.state.doc.textBetween(s.from, s.to).trim()
      )
        return close();
      if (!editor.isFocused && !root.current?.contains(document.activeElement))
        return;
      const bounds = () => {
        if (editor.isDestroyed) return new DOMRect();
        const { from, to } = editor.state.selection;
        const rect = posToDOMRect(editor.view, from, to);
        if (!position || position.block?.isConnected === false) return rect;
        const line = position.block?.getBoundingClientRect() ?? rect;
        return new DOMRect(
          dom.getBoundingClientRect().left + position.x,
          line.top,
          0,
          line.height,
        );
      };
      anchor({ contextElement: dom, getBoundingClientRect: bounds });
      setBelow(position?.down ?? false);
      show(true);
      refresh((n) => n + 1);
    }
    function down(ev: MouseEvent) {
      if (ev.button !== 0) return;
      close();
      position = undefined;
      press = {
        x: ev.clientX,
        y: ev.clientY,
        detail: ev.detail,
        started: performance.now(),
      };
    }
    function up(ev: MouseEvent) {
      if (!press) return;
      const g = press;
      press = undefined;
      const gate = g.detail === 2 ? 300 : g.detail >= 3 ? 150 : 50;
      waiting = true;
      timer = window.setTimeout(
        () => {
          waiting = false;
          if (editor.isDestroyed) return;
          const { from, to } = editor.state.selection;
          const rect = posToDOMRect(editor.view, from, to);
          const dx = ev.clientX - dom.getBoundingClientRect().left;
          if (g.detail >= 3) {
            const block = dom.contains(ev.target as Node)
              ? (ev.target as Element).closest?.("p,h1,h2,h3,h4,h5,h6,pre")
              : null;
            const r = block?.getBoundingClientRect() ?? rect;
            const height = parseFloat(
              getComputedStyle(block ?? dom).lineHeight,
            );
            position = {
              x: g.x - dom.getBoundingClientRect().left,
              down: r.height > height * 1.5 && g.y > r.top + r.height / 2,
              block: block ?? undefined,
            };
          } else if (
            g.detail <= 1 &&
            Math.hypot(ev.clientX - g.x, ev.clientY - g.y) > 2
          ) {
            const start = editor.view.coordsAtPos(from),
              end = editor.view.coordsAtPos(to, -1);
            position = {
              x: dx,
              down: Math.abs(start.top - end.top) > 5 && ev.clientY >= g.y,
            };
          }
          sync();
        },
        Math.max(10, gate - (performance.now() - g.started)),
      );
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
        editor.view.focus();
        close();
      }
      if (ev.altKey && ev.key === "F10") {
        ev.preventDefault();
        root.current?.querySelector("button")?.focus();
      }
    }
    function changed() {
      if (!press && !waiting) {
        position = undefined;
        reset.current();
      }
    }
    function edited() {
      if (!position) return;
      if (
        editor.isActive({ textAlign: "right" }) ||
        editor.isActive({ textAlign: "center" })
      ) {
        position = undefined;
        sync();
      }
    }
    editor
      .on("selectionUpdate", changed)
      .on("transaction", sync)
      .on("focus", sync)
      .on("update", edited)
      .on("destroy", close);
    dom.addEventListener("mousedown", down);
    document.addEventListener("mouseup", up, true);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", keys);
    sync();
    return () => {
      window.clearTimeout(timer);
      editor
        .off("selectionUpdate", changed)
        .off("transaction", sync)
        .off("focus", sync)
        .off("update", edited)
        .off("destroy", close);
      dom.removeEventListener("mousedown", down);
      document.removeEventListener("mouseup", up, true);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", keys);
    };
  }, [editor, root, anchor]);
  const setFloating = bar.refs.setFloating;
  const attach = useCallback(
    (el: HTMLDivElement | null) => {
      root.current = el;
      setFloating(el);
    },
    [root, setFloating],
  );
  return { shown, bar, attach };
}
