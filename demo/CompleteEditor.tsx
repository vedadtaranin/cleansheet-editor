import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { Editor } from "@tiptap/react";
import TipTapEditor from "./editor/app/page.components/Editor/tiptap/TipTapEditor";
import Toolbar from "./editor/app/page.components/Editor/custom/Toolbar";
import { MarginTOC } from "./editor/app/widgets/MarginTOC";
import { Widgets } from "./Widgets";
import { Contents } from "./Contents";
import "./editor/app/globals.css";
import "./complete.css";

function Subpages() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [entry, edit] = useState<{ id: string; title: string }>();
  const [pages, save] = useState<Record<string, string>>({});
  useEffect(() => {
    function open(event: Event) {
      const { id, title } = (event as CustomEvent).detail;
      edit({ id, title });
      dialog.current?.showModal();
    }
    window.addEventListener("cs-subpage", open);
    return () => window.removeEventListener("cs-subpage", open);
  }, []);
  return (
    <dialog ref={dialog} aria-label="Subpage">
      {entry && (
        <form method="dialog">
          <strong>{entry.title}</strong>
          <textarea
            autoFocus
            aria-label="Page notes"
            value={Object.hasOwn(pages, entry.id) ? pages[entry.id] : ""}
            onChange={(e) => save({ ...pages, [entry.id]: e.target.value })}
          />
          <small>Saved until you reset or reload this tab.</small>
          <button>Done</button>
        </form>
      )}
    </dialog>
  );
}

export default function CompleteEditor({
  ready,
  content,
}: {
  ready: Dispatch<SetStateAction<Editor | null>>;
  content: string;
}) {
  const [editor, set] = useState<Editor | null>(null);
  const [element, attach] = useState<HTMLElement | null>(null);
  const [margin, sidebar] = useState<HTMLDivElement | null>(null);
  const journal = content
    .replaceAll("<blockquote><p>", '<p data-kind="quote">')
    .replaceAll("</blockquote>", "")
    .replace(/<\/?ul>/g, "")
    .replaceAll("<li>", '<p data-kind="bullet">')
    .replaceAll("</li>", "</p>");
  useEffect(() => {
    if (!editor || !element) return;
    ready(editor);
    const id = requestAnimationFrame(() => {
      if (editor.isDestroyed) return;
      const from = editor.state.doc.firstChild!.nodeSize + 1;
      editor.commands.setTextSelection({
        from,
        to: from + "For a few minutes".length,
      });
      editor.view.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [editor, element, ready]);
  return (
    <>
      <div className="margin-outline">
        <MarginTOC editorElement={element} editor={editor} topOffset={0} />
      </div>
      <div className="small-outline">
        <Contents editor={editor} />
      </div>
      <article className="full-sheet">
        <Toolbar
          editor={editor}
          isPageReady
          commentMarginTarget={margin}
          iconsContainerTarget={margin}
        />
        <div className="writing">
          <TipTapEditor
            onUpdate={set}
            onEditorElement={attach}
            initialContent={journal}
          />
          {editor && element && <Widgets editor={editor} />}
        </div>
        <div id="icons-container" ref={sidebar} />
        <Subpages />
      </article>
    </>
  );
}
