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
const choices = [
  { label: "File manager", type: "fileManager", Icon: Folder },
  { label: "Callout", type: "callout", Icon: Info },
  { label: "Divider", type: "horizontalRule", Icon: Minus },
  { label: "Code block", type: "codeBlock", Icon: CodeXml },
];
export function insertWidget(editor: Editor, pos: number, type: string) {
  const block = editor.state.doc.nodeAt(pos);
  if (!block || block.type.name !== "paragraph" || block.content.size) return;
  const content: JSONContent[] = [{ type }, { type: "paragraph" }];
  editor
    .chain()
    .focus()
    .insertContentAt({ from: pos, to: pos + block.nodeSize }, content)
    .setTextSelection(
      pos + (type === "fileManager" || type === "horizontalRule" ? 2 : 1),
    )
    .run();
}
export function Widgets({ editor }: { editor: Editor }) {
  const [rows, setRows] = useState<{ pos: number; top: number }[]>([]);
  const [active, show] = useState<number>();
  const timer = useRef<number>(undefined);
  useLayoutEffect(() => {
    const root = editor.view.dom;
    function measure() {
      const next: typeof rows = [];
      editor.state.doc.forEach((node, pos) => {
        if (node.type.name !== "paragraph" || node.content.size) return;
        const el = editor.view.nodeDOM(pos);
        if (el instanceof HTMLElement)
          next.push({
            pos,
            top:
              el.getBoundingClientRect().top -
              root.getBoundingClientRect().top +
              (el.offsetHeight - 26) / 2,
          });
      });
      setRows(next);
    }
    function update() {
      show(undefined);
      measure();
    }
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    measure();
    editor.on("update", update);
    function outside(e: Event) {
      if (!(e.target instanceof Element && e.target.closest(".insert-widget")))
        show(undefined);
    }
    document.addEventListener("pointerdown", outside);
    return () => {
      observer.disconnect();
      editor.off("update", update);
      document.removeEventListener("pointerdown", outside);
      clearTimeout(timer.current);
    };
  }, [editor]);
  return rows.map(({ pos, top }) => (
    <div
      key={pos}
      className="insert-widget"
      style={{ top }}
      onMouseEnter={() => {
        clearTimeout(timer.current);
        show(pos);
      }}
      onMouseLeave={() => {
        timer.current = window.setTimeout(() => show(undefined), 50);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          show(undefined);
          e.currentTarget.querySelector("button")?.focus();
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) show(undefined);
      }}
    >
      <button
        aria-label="Insert widget"
        aria-expanded={active === pos}
        onClick={() => show(pos)}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path
            d="M12 5v14M5 12h14"
            stroke="#999"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </button>
      {active === pos && (
        <div className="widget-list">
          <strong>Widgets</strong>
          {choices.map(({ label, type, Icon }) => (
            <button key={type} onClick={() => insertWidget(editor, pos, type)}>
              <Icon size={15} />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  ));
}
