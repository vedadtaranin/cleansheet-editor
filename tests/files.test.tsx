// @vitest-environment jsdom
import { it, expect, vi, afterEach } from "vitest";
import {
  cleanup,
  render,
  fireEvent,
  screen,
  waitFor,
} from "@testing-library/react";
import FileManager, {
  type FileManagerPersistedState,
} from "../demo/FileManager/FileManager";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("creates sibling and nested folders and restores the folder tree", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  const change = vi.fn<(state: FileManagerPersistedState) => void>();
  const props = { id: "test", createLocalUrl: vi.fn(), onStateChange: change };
  const { unmount } = render(<FileManager {...props} />);
  const add = () =>
    fireEvent.click(screen.getByRole("button", { name: "New folder" }));
  const state = () => change.mock.calls.at(-1)![0];
  add();
  add();
  expect(state().items.map((i) => i.name)).toEqual([
    "New folder",
    "New folder (1)",
  ]);
  const child = screen.getByText("New folder (1)");
  fireEvent.mouseDown(child, { detail: 2, button: 0 });
  await waitFor(() =>
    expect(screen.getByText("This folder is empty")).toBeTruthy(),
  );
  add();
  const saved = state();
  expect(saved.items[2].parentId).toBe(saved.items[1].id);
  unmount();
  render(<FileManager {...props} initialState={saved} />);
  expect(state().items).toEqual(saved.items);
  fireEvent.contextMenu(screen.getByText("New folder (1)"));
  const rename = screen.getByRole("button", { name: "Rename" });
  fireEvent.pointerDown(rename);
  fireEvent.mouseDown(rename);
  expect(rename.isConnected).toBe(true);
  fireEvent.click(rename);
  const input = screen.getByLabelText("Rename item");
  fireEvent.change(input, { target: { value: "Photos" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(state().items[1].name).toBe("Photos");
  expect(state().items[2].parentId).toBe(state().items[1].id);
});
