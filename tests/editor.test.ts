// @vitest-environment jsdom
import { it, expect, vi, afterEach } from "vitest";
import { Editor } from "@tiptap/core";
import { baseExtensions } from "../demo/editor/app/page.components/Editor/tiptap/TipTapEditor";
import { insertWidget } from "../demo/Widgets";
afterEach(() => vi.unstubAllGlobals());
it.each([
  "fileManager",
  "countdown",
  "sheetTable",
  "hinweis",
  "copyBox",
  "codeBox",
  "formulaBox",
  "trennstrich",
  "tableOfContents",
])("inserts %s after the hovered paragraph without replacing text", (type) => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  const editor = new Editor({
    extensions: baseExtensions,
    content: "<p>First</p><p>Second</p>",
  });
  try {
    editor.commands.setTextSelection(9);
    const before = editor.getJSON();
    insertWidget(editor, 0, type);
    const doc = editor.state.doc;
    doc.check();
    expect(doc.child(0).textContent).toBe("First");
    expect(doc.child(1).type.name).toBe(type);
    expect(doc.lastChild?.textContent).toBe("Second");
    expect(editor.state.selection.$head.parent.isTextblock).toBe(true);
    expect(editor.commands.undo()).toBe(true);
    expect(editor.getJSON()).toEqual(before);
    editor.commands.setContent("<p></p><p>Keep this</p>");
    insertWidget(editor, 0, type);
    editor.state.doc.check();
    expect(editor.state.doc.firstChild?.type.name).toBe(type);
    expect(editor.state.doc.lastChild?.textContent).toBe("Keep this");
  } finally {
    editor.destroy();
  }
});
