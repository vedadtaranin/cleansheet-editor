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
    ["Code field", "code"],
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
    click("Text #6f84fc");
    click("Highlight #FFF0B3");
    expect(e.getAttributes("textStyle").color).toBe("#6f84fc");
    expect(e.isActive("highlight")).toBe(true);
  });
});
describe("CleanSheet menus", () => {
  it("opens on hover and keeps the submenu alive when crossing the gap", () => {
    vi.useFakeTimers();
    try {
      fireEvent.mouseEnter(screen.getByLabelText("Format"));
      fireEvent.mouseEnter(screen.getByLabelText("More levels"));
      fireEvent.mouseLeave(screen.getByLabelText("More levels"));
      act(() => vi.advanceTimersByTime(100));
      fireEvent.mouseEnter(screen.getByLabelText("More headings"));
      act(() => vi.advanceTimersByTime(260));
      click("Heading 7");
      expect(e.isActive("headingSeven")).toBe(true);
      expect(e.getHTML()).toContain('aria-level="7"');
    } finally {
      vi.useRealTimers();
    }
  });
  it("reuses the last palette on a different word", () => {
    click("Appearance");
    click("Text #6f84fc");
    click("Highlight #FFF0B3");
    act(() => {
      e.commands.setTextSelection({ from: 7, to: 11 });
    });
    click("Appearance");
    expect(e.isActive("highlight")).toBe(true);
    expect(e.getAttributes("textStyle").color).toBe("#6f84fc");
  });
  it("converts only the selected text into a formula", () => {
    click("Format");
    click("Formula field");
    expect(e.state.doc.firstChild?.firstChild?.attrs.formula).toBe("First");
    expect(e.getText()).toContain("line");
  });
  it("can still insert block code from More", () => {
    click("More");
    click("Code block");
    expect(e.isActive("codeBlock")).toBe(true);
  });
  it("normalizes links without a protocol", () => {
    click("Link");
    fireEvent.change(screen.getByLabelText("URL"), {
      target: { value: "example.com" },
    });
    click("Apply link");
    expect(e.getAttributes("link").href).toBe("https://example.com/");
  });
  it("allows switching and clearing animated effects", () => {
    click("Appearance");
    click("Pulse");
    expect(e.getAttributes("cleanEffect").kind).toBe("pulse");
    click("Rainbow");
    expect(e.getAttributes("cleanEffect").kind).toBe("rainbow");
    click("No effect");
    expect(e.isActive("cleanEffect")).toBe(false);
  });
});
it("registers the toolbar with Floating UI and completes first placement", async () => {
  const toolbar = screen.getByRole("toolbar", { hidden: true });
  await vi.waitFor(() =>
    expect(toolbar.parentElement?.style.transform).toMatch(/translate\(/),
  );
});
