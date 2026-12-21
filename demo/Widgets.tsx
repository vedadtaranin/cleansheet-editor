import { Node, type Editor, type JSONContent } from "@tiptap/core";
import {
  ReactNodeViewRenderer,
  NodeViewWrapper,
  type NodeViewProps,
} from "@tiptap/react";
import { useDropzone } from "react-dropzone";
import { useLayoutEffect, useState, useRef } from "react";
import {
  Folder,
  CodeXml,
  Info,
  Minus,
  Upload,
  Download,
  X,
} from "lucide-react";

function FileManager({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const files: File[] = node.attrs.files.filter(
    (file: unknown) => file instanceof File,
  );
  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    noClick: true,
    noKeyboard: true,
    onDrop: (added) => {
      if (added.length) updateAttributes({ files: [...files, ...added] });
    },
  });
  function download(file: File) {
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  return (
    <NodeViewWrapper contentEditable={false}>
      <div
        {...getRootProps({
          className: "files" + (isDragActive ? " over" : ""),
        })}
      >
        <input {...getInputProps({ "aria-label": "Select files" })} />
        <div className="file-row">
          <Folder size={16} /> <strong>Files</strong>
          <button onClick={open}>
            <Upload size={14} />
            Add files
          </button>
          <button aria-label="Remove file manager" onClick={() => deleteNode()}>
            <X size={15} />
          </button>
        </div>
        {!files.length && (
          <div className="empty-files">
            <span>📁</span>
            {isDragActive
              ? "Drop files here"
              : "Drag files here or click Add files"}
          </div>
        )}
        {files.map((file, i) => (
          <div className="file-row" key={i}>
            <strong>{file.name}</strong>
            <span>{Math.ceil(file.size / 1024)} KB</span>
            <button
              aria-label={"Download " + file.name}
              onClick={() => download(file)}
            >
              <Download size={15} />
            </button>
            <button
              aria-label={"Remove " + file.name}
              onClick={() =>
                updateAttributes({
                  files: files.filter((_, index) => index !== i),
                })
              }
            >
              <X size={15} />
            </button>
          </div>
        ))}
        <small>Only in this tab. Reloading clears all files.</small>
      </div>
    </NodeViewWrapper>
  );
}
export const widgetExtensions = [
  Node.create({
    name: "fileManager",
    group: "block",
    atom: true,
    addAttributes: () => ({ files: { default: [], rendered: false } }),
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
