// @vitest-environment jsdom
import { it, expect, vi } from "vitest";
import { render, fireEvent, waitFor, act } from "@testing-library/react";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { Widgets } from "../demo/Widgets";

it("moves one insert handle between wrapped lines and back to the caret", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  const editor = new Editor({
    extensions: [StarterKit],
    content: "<p>First line wrapped</p><p>Next</p>",
  });
  const root = editor.view.dom;
  const bounds = new DOMRect(100, 100, 300, 90);
  vi.spyOn(root, "getBoundingClientRect").mockReturnValue(bounds);
  for (const p of root.querySelectorAll("p")) {
    vi.spyOn(p, "getClientRects").mockReturnValue([
      bounds,
    ] as unknown as DOMRectList);
  }
  vi.spyOn(editor.view, "coordsAtPos").mockImplementation((pos) => {
    const top = pos < 10 ? 100 : pos < 20 ? 130 : 160;
    return { top, bottom: top + 26, left: 100, right: 100 };
  });
  vi.spyOn(editor.view, "posAtCoords").mockReturnValue({
    pos: 12,
    inside: 0,
    affinity: 0,
  });
  const view = render(<Widgets editor={editor} />);
  const at = (top: number) =>
    waitFor(() =>
      expect(
        view.getByRole("button", { name: "Insert widget" }).parentElement?.style
          .top,
      ).toBe(top + "px"),
    );
  try {
    await at(0);
    fireEvent.pointerMove(root, {
      clientX: 125,
      clientY: 143,
      pointerType: "mouse",
    });
    await at(30);
    act(() => {
      editor.commands.setTextSelection(21);
    });
    await at(60);
  } finally {
    view.unmount();
    editor.destroy();
    vi.unstubAllGlobals();
  }
});
