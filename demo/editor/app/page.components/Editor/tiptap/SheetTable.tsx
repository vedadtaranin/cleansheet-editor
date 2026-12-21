import { Node } from "@tiptap/core";
import {
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type NodeViewProps,
} from "@tiptap/react";
import { useCallback } from "react";
import { Table, type TableData } from "../../../widgets/Table";
function TableView({ node, editor, getPos, deleteNode }: NodeViewProps) {
  const change = useCallback(
    (data: TableData) => {
      const pos = getPos();
      if (pos === undefined || editor.isDestroyed) return;
      const current = editor.state.doc.nodeAt(pos);
      if (current?.type.name !== "sheetTable" || current.attrs.data === data)
        return;
      editor.view.dispatch(
        editor.state.tr
          .setNodeMarkup(pos, undefined, { data })
          .setMeta("addToHistory", false),
      );
    },
    [editor, getPos],
  );
  return (
    <NodeViewWrapper className="table-wrapper" contentEditable={false}>
      <div className="table-tools">
        <span data-drag-handle draggable>
          ⠿ Table
        </span>
        <button aria-label="Remove table" onClick={() => deleteNode()}>
          ×
        </button>
      </div>
      <div style={{ overflowX: "auto" }}>
        <Table initialData={node.attrs.data} onDataChange={change} />
      </div>
    </NodeViewWrapper>
  );
}
export const SheetTable = Node.create({
  name: "sheetTable",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => ({ data: { default: null, rendered: false } }),
  renderHTML: () => ["div", { "data-sheet-table": "" }, "Table"],
  addNodeView: () => ReactNodeViewRenderer(TableView),
});
