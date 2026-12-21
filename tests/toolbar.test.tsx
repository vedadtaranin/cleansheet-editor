// @vitest-environment jsdom
import { describe, it, beforeEach, afterEach, expect, vi } from "vitest";
import {
  render,
  cleanup,
  fireEvent,
  screen,
  act,
} from "@testing-library/react";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { CleanSheetToolbar, cleanSheetExtensions } from "../src";
let e: Editor;
const click = (name: string) => fireEvent.click(screen.getByLabelText(name));
beforeEach(() => {
  vi.spyOn(window, "scrollBy").mockImplementation(() => {});
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => new DOMRect(100, 300, 100, 20);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
  );
  const element = document.createElement("div");
  document.body.appendChild(element);
  e = new Editor({
    element,
    extensions: [StarterKit, ...cleanSheetExtensions],
    content: "<p>First line</p>",
  });
  render(<CleanSheetToolbar editor={e} />);
  act(() => {
    e.commands.setTextSelection({ from: 1, to: 6 });
    e.view.focus();
  });
});
afterEach(() => {
  cleanup();
  e.destroy();
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
describe("selection formatting", () => {
  it("keeps selection for successive marks", () => {
    click("Bold");
    click("Italic");
    expect(e.isActive("bold")).toBe(true);
    expect(e.isActive("italic")).toBe(true);
    expect(e.state.selection.to).toBe(6);
  });
  it.each([
    ["Quote", "blockquote"],
    ["Bullet list", "bulletList"],
    ["Task list", "taskList"],
    ["Numbered list", "orderedList"],
    ["Heading 2", "heading"],
    ["Code block", "codeBlock"],
  ])("applies %s", (item, type) => {
    click("Format");
    click(item);
    expect(e.isActive(type)).toBe(true);
  });
  it("rejects script URLs and accepts HTTPS", () => {
    click("Link");
    const input = screen.getByLabelText("URL");
    fireEvent.change(input, { target: { value: "javascript:alert(1)" } });
    click("Apply link");
    expect(e.isActive("link")).toBe(false);
    fireEvent.change(input, { target: { value: "https://example.com" } });
    click("Apply link");
    expect(e.isActive("link")).toBe(true);
  });
  it("hides when the selection collapses", () => {
    act(() => {
      e.commands.setTextSelection(1);
    });
    expect(screen.queryByRole("toolbar", { hidden: true })).toBeNull();
  });
  it("applies color and highlight independently", () => {
    click("Appearance");
    click("Text #2958c5");
    click("Appearance");
    click("Highlight #fff2ab");
    expect(e.getAttributes("textStyle").color).toBe("#2958c5");
    expect(e.isActive("highlight")).toBe(true);
  });
});
