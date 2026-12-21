// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, fireEvent, screen } from "@testing-library/react";
import { IconPicker } from "../demo/IconPicker";
import { Cover } from "../demo/Cover";

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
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
  it("selects an icon and filters emoji by keyword", () => {
    const choose = vi.fn();
    render(<IconPicker choose={choose} close={() => {}} />);
    fireEvent.click(button("Icons"));
    fireEvent.click(button("Compass"));
    expect(choose).toHaveBeenCalledWith("Compass");
    fireEvent.click(button("Emoji"));
    fireEvent.change(screen.getByPlaceholderText("Search emoji"), {
      target: { value: "camera" },
    });
    fireEvent.click(button("Camera"));
    expect(choose).toHaveBeenLastCalledWith("📷");
  });
  it("discards tentative zoom and commits confirmed zoom", () => {
    render(<Cover />);
    fireEvent.click(button("Reposition cover"));
    const zoom = screen.getByLabelText("Zoom");
    fireEvent.change(zoom, { target: { value: "1.8" } });
    fireEvent.click(button("Cancel"));
    fireEvent.click(button("Reposition cover"));
    expect(screen.getByLabelText<HTMLInputElement>("Zoom").value).toBe("1.12");
    fireEvent.change(screen.getByLabelText("Zoom"), {
      target: { value: "1.8" },
    });
    fireEvent.click(button("Done"));
    fireEvent.click(button("Reposition cover"));
    expect(screen.getByLabelText<HTMLInputElement>("Zoom").value).toBe("1.8");
  });
  it("refuses unsupported files before creating a local URL", () => {
    const create = vi.fn();
    URL.createObjectURL = create;
    render(<Cover />);
    fireEvent.click(button("Change cover"));
    fireEvent.click(button("Upload"));
    fireEvent.change(screen.getByLabelText(/Drop a photo/), {
      target: {
        files: [new File(["abc"], "test.txt", { type: "text/plain" })],
      },
    });
    expect(screen.getByRole("alert").textContent).toMatch(/JPG/);
    expect(create).not.toHaveBeenCalled();
  });
});
