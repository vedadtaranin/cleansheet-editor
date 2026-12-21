import { Node, type Editor, type JSONContent } from "@tiptap/core";
import {
  ReactNodeViewRenderer,
  NodeViewWrapper,
  type NodeViewProps,
} from "@tiptap/react";
import {
  useLayoutEffect,
  useState,
  useRef,
  useCallback,
  useId,
  lazy,
  Suspense,
} from "react";
import { Folder, CodeXml, Info, Minus } from "lucide-react";
import type { FileManagerPersistedState } from "./FileManager/FileManager";
import "./FileManager/style.css";
const OriginalManager = lazy(() => import("./FileManager/FileManager"));

function FileManager({
  node,
  editor,
  getPos,
  deleteNode,
  selected,
}: NodeViewProps) {
  const id = useId();
  const save = useCallback(
    (state: FileManagerPersistedState) => {
      const pos = getPos();
      if (pos === undefined || editor.isDestroyed) return;
      const current = editor.state.doc.nodeAt(pos);
      if (current?.type.name !== "fileManager") return;
      editor.view.dispatch(
        editor.state.tr
          .setNodeMarkup(pos, undefined, { state })
          .setMeta("addToHistory", false),
      );
    },
    [editor, getPos],
  );
  const duplicate = () => {
    const pos = getPos();
    if (pos !== undefined)
      editor.commands.insertContentAt(pos + node.nodeSize, node.toJSON());
  };
  return (
    <NodeViewWrapper
      contentEditable={false}
      className="filemanager-node-wrapper"
    >
      <Suspense fallback={<div role="status">Opening files…</div>}>
        <OriginalManager
          id={id}
          initialState={node.attrs.state}
          selected={selected}
          createLocalUrl={(file) => {
            const url = URL.createObjectURL(file);
            editor.storage.fileManager.urls.add(url);
            return url;
          }}
          onStateChange={save}
          onDeleteWidget={deleteNode}
          onDuplicateWidget={duplicate}
        />
      </Suspense>
    </NodeViewWrapper>
  );
}
declare module "@tiptap/core" {
  interface Storage {
    fileManager: { urls: Set<string> };
  }
}
export const widgetExtensions = [
  Node.create({
    name: "fileManager",
    group: "block",
    atom: true,
    draggable: true,
    addStorage: () => ({ urls: new Set<string>() }),
    onDestroy() {
      for (const url of this.storage.urls) URL.revokeObjectURL(url);
      this.storage.urls.clear();
    },
    addAttributes: () => ({ state: { default: null, rendered: false } }),
    renderHTML: () => ["div", { "data-files": "" }, "Files"],
    addNodeView: () => ReactNodeViewRenderer(FileManager),
  }),
  Node.create({
    name: "callout",
    group: "block",
    content: "inline*",
    defining: true,
    parseHTML: () => [{ tag: "div[data-callout]" }],
    renderHTML: () => ["div", { "data-callout": "" }, 0],
  }),
];
import {
  Clock,
  ListTree,
  Table2,
  Sigma,
  Copy,
  GripVertical,
  Heading1,
  Heading2,
  List,
  ListOrdered,
  ListChecks,
  Quote,
  Trash2,
  MessageSquare,
} from "lucide-react";
const choices = [
  { label: "File manager", type: "fileManager", Icon: Folder },
  { label: "Callout", type: "hinweis", Icon: Info },
  { label: "Countdown", type: "countdown", Icon: Clock },
  { label: "Table of contents", type: "tableOfContents", Icon: ListTree },
  { label: "Divider", type: "trennstrich", Icon: Minus },
  { label: "Code box", type: "codeBox", Icon: CodeXml },
  { label: "Formula box", type: "formulaBox", Icon: Sigma },
  { label: "Copy box", type: "copyBox", Icon: Copy },
  { label: "Table", type: "sheetTable", Icon: Table2 },
  { label: "Callout", type: "callout", Icon: Info },
  { label: "Divider", type: "horizontalRule", Icon: Minus },
  { label: "Code block", type: "codeBlock", Icon: CodeXml },
];
const formats = [
  { type: "h1", label: "Heading 1", Icon: Heading1 },
  { type: "h2", label: "Heading 2", Icon: Heading2 },
  { type: "outline", label: "Numbered list", Icon: ListOrdered },
  { type: "bullet", label: "Bullet list", Icon: List },
  { type: "todo", label: "Checklist", Icon: ListChecks },
  { type: "quote", label: "Quote", Icon: Quote },
];
function newBlock(type: string): JSONContent {
  if (type === "hinweis") return { type, content: [{ type: "paragraph" }] };
  if (type === "formulaBox")
    return { type, attrs: { formula: "", initialEditing: true } };
  if (type === "h1" || type === "h2")
    return { type: "heading", attrs: { level: Number(type[1]) } };
  if (formats.some((f) => f.type === type))
    return {
      type: "paragraph",
      attrs: { kind: type, listId: crypto.randomUUID() },
    };
  return { type };
}
export function insertWidget(editor: Editor, pos: number, type: string) {
  const { doc, schema } = editor.state;
  if (pos < 0 || pos >= doc.content.size || doc.resolve(pos).depth !== 0)
    return;
  const block = doc.nodeAt(pos);
  if (!block) return;
  const next = newBlock(type);
  if (!schema.nodes[next.type!]) return;
  const item = schema.nodeFromJSON(next);
  const empty = block.type.name === "paragraph" && !block.content.size;
  const to = pos + block.nodeSize,
    from = empty ? pos : to;
  const after = doc.nodeAt(to);
  const addLine =
    !item.isTextblock &&
    (!after || after.type.name !== "paragraph" || !!after.content.size);
  const caret =
    type === "hinweis"
      ? from + 2
      : item.isTextblock
        ? from + 1
        : from + item.nodeSize + 1;
  const tr = editor.state.tr.replaceWith(
    from,
    to,
    addLine ? [item, schema.nodes.paragraph.create()] : item,
  );
  editor.view.dispatch(
    tr.setSelection(TextSelection.create(tr.doc, caret)).scrollIntoView(),
  );
  editor.view.focus();
}
import { TextSelection } from "@tiptap/pm/state";
type Anchor = { pos: number; top: number; flip: boolean; filled: boolean };
export function Widgets({ editor }: { editor: Editor }) {
  const [row, setRow] = useState<Anchor>();
  const [open, menu] = useState<"insert" | "actions">();
  const handle = useRef<HTMLDivElement>(null);
  const timer = useRef<number>(undefined);
  const pinned = useRef(false);
  const resumeHover = useRef<() => void>(() => {});
  const full = !!editor.schema.nodes.copyBox;
  function close() {
    clearTimeout(timer.current);
    menu(undefined);
    pinned.current = false;
  }
  function show(mode: "insert" | "actions") {
    clearTimeout(timer.current);
    pinned.current = true;
    menu(mode);
  }
  useLayoutEffect(() => {
    const root = editor.view.dom;
    let anchor = editor.state.selection.from;
    let frame = 0;
    let pendingHover: number | undefined;
    function measure() {
      if (editor.isDestroyed || pinned.current) return;
      const { doc } = editor.state;
      const resolved = doc.resolve(Math.min(anchor, doc.content.size));
      if (!resolved.depth) return setRow(undefined);
      const pos = resolved.before(1),
        block = resolved.node(1);
      if (
        !block.isTextblock &&
        !["blockquote", "bulletList", "orderedList", "taskList"].includes(
          block.type.name,
        )
      )
        return setRow(undefined);
      const dom = editor.view.nodeDOM(pos);
      if (!(dom instanceof HTMLElement) || !dom.getClientRects().length)
        return setRow(undefined);
      const rect = editor.view.coordsAtPos(resolved.pos);
      const center = (rect.top + rect.bottom) / 2;
      const top = Math.round(center - root.getBoundingClientRect().top - 13);
      const flip = center > window.innerHeight - 340 && center > 340;
      const filled = block.type.name !== "paragraph" || block.content.size > 0;
      setRow((prev) =>
        prev?.pos === pos &&
        prev.top === top &&
        prev.flip === flip &&
        prev.filled === filled
          ? prev
          : { pos, top, flip, filled },
      );
    }
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    }
    function caret() {
      pendingHover = undefined;
      if (editor.isDestroyed) return;
      close();
      anchor = editor.state.selection.head;
      schedule();
    }
    function pointer(e: PointerEvent) {
      if (e.buttons || e.pointerType === "touch" || editor.isDestroyed) return;
      const rect = root.getBoundingClientRect();
      if (
        e.clientY < rect.top ||
        e.clientY > rect.bottom ||
        e.clientX < rect.left ||
        e.clientX > rect.right
      )
        return;
      if (!(e.target instanceof Element) || !root.contains(e.target)) return;
      const hit = editor.view.posAtCoords({ left: e.clientX, top: e.clientY });
      if (hit) {
        if (pinned.current) {
          pendingHover = hit.pos;
          return;
        }
        anchor = hit.pos;
        schedule();
      }
    }
    resumeHover.current = () => {
      if (pendingHover !== undefined) {
        anchor = pendingHover;
        pendingHover = undefined;
        schedule();
      }
    };

    function outside(e: PointerEvent) {
      if (!handle.current?.contains(e.target as globalThis.Node)) close();
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    const observer = new ResizeObserver(schedule);
    observer.observe(root);
    schedule();
    editor.on("selectionUpdate", caret);
    editor.on("update", caret);
    editor.on("focus", caret);
    root.addEventListener("pointermove", pointer);
    window.addEventListener("scroll", schedule, true);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(timer.current);
      editor.off("selectionUpdate", caret);
      editor.off("update", caret);
      editor.off("focus", caret);
      root.removeEventListener("pointermove", pointer);
      window.removeEventListener("scroll", schedule, true);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", escape);
    };
  }, [editor]);
  if (!row) return null;
  const { pos, top, filled, flip } = row;
  if (pos >= editor.state.doc.content.size) return null;
  const block = editor.state.doc.nodeAt(pos);
  if (!block) return null;
  const end = pos + block.nodeSize;
  function add(type: string) {
    close();
    insertWidget(editor, pos, type);
  }
  return (
    <div
      ref={handle}
      data-dropdown=""
      className={
        "insert-widget" +
        (flip ? " flipped" : "") +
        (block.type.name === "heading" ? " at-heading" : "")
      }
      style={{ top }}
      onMouseEnter={() => clearTimeout(timer.current)}
      onMouseLeave={() => {
        timer.current = window.setTimeout(() => {
          close();
          resumeHover.current();
        }, 140);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) close();
      }}
    >
      <button
        aria-label="Insert widget"
        onMouseDown={(e) => e.preventDefault()}
        aria-expanded={open === "insert"}
        onMouseEnter={() => show("insert")}
        onClick={() => show("insert")}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path
            d="M12 5v14M5 12h14"
            stroke="#888"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </button>
      {full && filled && (
        <button
          className="move-block"
          draggable
          data-drag-handle="true"
          aria-label="Block actions"
          title="Drag to move"
          onClick={() => show("actions")}
          onDragStart={(e) => {
            close();
            const el = editor.view.nodeDOM(pos);
            if (!(el instanceof HTMLElement)) return;
            const w = window as Window & {
              __csForcedDraggedNodePos?: number;
              __csDraggedBlockId?: string;
              startBlockDrag?: (root: HTMLElement, el: HTMLElement) => void;
            };
            w.__csForcedDraggedNodePos = pos;
            w.__csDraggedBlockId = el.dataset.blockId ||= crypto.randomUUID();
            w.startBlockDrag?.(editor.view.dom, el);
            e.dataTransfer.setData("text/plain", "");
            e.dataTransfer.effectAllowed = "move";
          }}
        >
          <GripVertical size={16} />
        </button>
      )}
      {open && (
        <div
          data-paragraph-dropdown
          className="widget-list"
          onMouseDown={(e) => e.preventDefault()}
        >
          {open === "insert" ? (
            <>
              {full && (
                <div className="new-format">
                  {formats.map(({ type, Icon, label }) => (
                    <button
                      key={type}
                      title={label}
                      aria-label={label}
                      onClick={() => add(type)}
                    >
                      <Icon size={15} />
                    </button>
                  ))}
                </div>
              )}
              <strong>Widgets</strong>
              {choices
                .filter(
                  (x) =>
                    editor.schema.nodes[x.type] &&
                    (!full ||
                      !["horizontalRule", "codeBlock"].includes(x.type)),
                )
                .map(({ type, label, Icon }) => (
                  <button key={type} onClick={() => add(type)}>
                    <Icon size={15} />
                    {label}
                  </button>
                ))}
            </>
          ) : (
            <>
              <button
                onClick={() => {
                  close();
                  const id = crypto.randomUUID(),
                    from = pos + 1,
                    to = end - 1;
                  editor
                    .chain()
                    .focus()
                    .setTextSelection({ from, to })
                    .setMark("commentAnchor", { id })
                    .run();
                  window.dispatchEvent(
                    new CustomEvent("cs:comment-widget", {
                      detail: { id, from, to, label: "Text" },
                    }),
                  );
                  editor.commands.setTextSelection(to);
                }}
              >
                <MessageSquare size={15} />
                Comment
              </button>
              <button
                onClick={() => {
                  close();
                  editor.commands.insertContentAt(end, block.toJSON());
                }}
              >
                <Copy size={15} />
                Duplicate
              </button>
              <button
                onClick={async () => {
                  const doc = editor.state.doc;
                  close();
                  try {
                    await navigator.clipboard.writeText(block.textContent);
                    if (!editor.isDestroyed && editor.state.doc === doc)
                      editor.commands.deleteRange({ from: pos, to: end });
                  } catch {
                    editor
                      .chain()
                      .focus()
                      .setTextSelection({ from: pos + 1, to: end - 1 })
                      .run();
                  }
                }}
              >
                Cut
              </button>
              <button
                onClick={() => {
                  close();
                  editor
                    .chain()
                    .focus()
                    .deleteRange({ from: pos, to: end })
                    .run();
                }}
              >
                <Trash2 size={15} />
                Delete
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
