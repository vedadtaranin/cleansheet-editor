// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, fireEvent, screen } from "@testing-library/react";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { insertWidget, widgetExtensions } from "../demo/Widgets";
import { Cover } from "../demo/Cover";

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.stubGlobal(
    "Image",
    class {
      onload?: () => void;
      set src(url: string) {
        this.onload?.();
      }
    },
  );
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const button = (name: string) => screen.getByRole("button", { name });
describe("journal demo", () => {
  it("switches between icons and emoji categories", { timeout: 30000 }, () => {
    render(<Cover />);
    fireEvent.click(button("Change page icon"));
    fireEvent.click(screen.getByText("Icons"));
    fireEvent.click(screen.getByLabelText("Compass", { selector: "button" }));
    expect(button("Change page icon").querySelector("svg")).toBeTruthy();
    fireEvent.click(button("Change page icon"));
    fireEvent.click(screen.getByText("Emojis"));
    fireEvent.click(screen.getByLabelText("Animals", { selector: "button" }));
    fireEvent.click(screen.getByText("🐱"));
    expect(button("Change page icon").textContent).toContain("🐱");
  });
  it("discards tentative zoom and commits confirmed zoom", () => {
    const { container } = render(<Cover />);
    const zoom = () =>
      container.querySelector<HTMLElement>("[data-banner]")?.style
        .backgroundSize;
    fireEvent.click(button("Reposition"));
    fireEvent.click(button("Zoom in"));
    expect(zoom()).toBe("124%");
    fireEvent.click(button("Cancel"));
    expect(zoom()).toBe("120%");
    fireEvent.click(button("Reposition"));
    fireEvent.click(button("Zoom out"));
    fireEvent.click(button("Save position"));
    expect(zoom()).toBe("116%");
  });
  it("rejects non-images before reading", async () => {
    const read = vi.spyOn(FileReader.prototype, "readAsDataURL");
    const { container } = render(<Cover />);
    fireEvent.click(button("Choose image"));
    fireEvent.click(screen.getByText("Upload image"));
    const input = container.querySelector("input")!;
    fireEvent.change(input, {
      target: {
        files: [new File(["abc"], "test.txt", { type: "text/plain" })],
      },
    });
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(read).not.toHaveBeenCalled();
  });
  it.each(["fileManager", "callout", "horizontalRule", "codeBlock"])(
    "inserts %s after text and on a blank line and supports undo",
    (type) => {
      const editor = new Editor({
        extensions: [StarterKit, ...widgetExtensions],
        content: "<p>Text</p><p></p>",
      });
      try {
        insertWidget(editor, 0, type);
        expect(editor.state.doc.firstChild?.textContent).toBe("Text");
        expect(editor.state.doc.child(1).type.name).toBe(type);
        editor.commands.undo();
        insertWidget(editor, 6, type);
        expect(editor.state.doc.child(1).type.name).toBe(type);
        expect(editor.state.doc.lastChild?.type.name).toBe("paragraph");
        editor.commands.undo();
        expect(editor.getHTML()).toBe("<p>Text</p><p></p>");
      } finally {
        editor.destroy();
      }
    },
  );
});
