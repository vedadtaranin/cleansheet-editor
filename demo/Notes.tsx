import { useState, useRef } from "react";
import type { Editor } from "@tiptap/core";
type Note = { kind: "Comment" | "Subpage"; title: string; body: string };
export function useNotes() {
  const modal = useRef<HTMLDialogElement>(null);
  const [items, save] = useState<Note[]>([]);
  const [draft, edit] = useState<Note>();
  const [index, select] = useState(-1);
  function open(note: Note, i = -1) {
    edit(note);
    select(i);
    modal.current?.showModal();
  }
  function add(kind: Note["kind"], editor: Editor) {
    const {
      doc,
      selection: { from, to },
    } = editor.state;
    open({ kind, title: doc.textBetween(from, to, " "), body: "" });
  }
  return {
    reset: () => save([]),
    buttons: {
      onComment: (e: Editor) => add("Comment", e),
      onPage: (e: Editor) => add("Subpage", e),
    },
    notes: (
      <>
        {items.length > 0 && (
          <aside>
            {items.map((item, i) => (
              <button type="button" key={i} onClick={() => open(item, i)}>
                {item.kind} · {item.title}
              </button>
            ))}
          </aside>
        )}
        <dialog ref={modal} aria-label={draft?.kind}>
          {draft && (
            <form
              onSubmit={(ev) => {
                ev.preventDefault();
                save(
                  index < 0
                    ? [...items, draft]
                    : items.map((n, i) => (i === index ? draft : n)),
                );
                modal.current?.close();
              }}
            >
              <strong>{draft.kind}</strong>
              <p>{draft.title}</p>
              <textarea
                autoFocus
                aria-label={draft.kind + " text"}
                value={draft.body}
                onChange={(ev) => edit({ ...draft, body: ev.target.value })}
                required
              />
              <small>Only in this demo until reset or reload.</small>
              <nav>
                <button type="button" onClick={() => modal.current?.close()}>
                  Cancel
                </button>
                <button>Save</button>
              </nav>
            </form>
          )}
        </dialog>
      </>
    ),
  };
}
