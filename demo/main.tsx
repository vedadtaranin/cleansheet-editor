import { useNotes } from "./Notes";
import "katex/dist/katex.min.css";
import { createRoot } from "react-dom/client";
import { useEditor, EditorContent, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Undo2,
  Redo2,
  RotateCcw,
  ArrowUpRight,
  MousePointer2,
} from "lucide-react";
import { CleanSheetToolbar, cleanSheetExtensions } from "../src";
import { Landscape } from "./Landscape";
import "@fontsource-variable/inter/index.css";
import "@fontsource/source-serif-4/latin-400.css";
import "@fontsource/source-serif-4/latin-400-italic.css";
import "../src/style.css";
import "./demo.css";

const repo = "https://github.com/vedadtaranin/cleansheet-toolbar";
const title = "Above the clouds";
const content =
  "<h1>" +
  title +
  "</h1><p>We left the cabin before sunrise. By the time we reached the ridge, the valley had disappeared under a blanket of clouds.</p><blockquote><p>For a few minutes, the only sound was the bell of a cow we couldn’t see.</p></blockquote><p>On the way back, we stopped for coffee and wrote down three things to remember for next time.</p><ul><li>Pack a second pair of socks.</li><li>Bring the old film camera.</li><li>Leave room in the flask for milk.</li></ul>";
const range = { from: 1, to: title.length + 1 };
function Demo() {
  const notes = useNotes();
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: { openOnClick: false } }),
      ...cleanSheetExtensions,
    ],
    content,
    editorProps: {
      attributes: {
        "aria-label": "Editable travel journal",
        role: "textbox",
        "aria-multiline": "true",
        spellcheck: "false",
      },
    },
    onCreate: ({ editor: e }) => {
      e.commands.setTextSelection(range);
      e.view.focus();
    },
  });
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      undo: e?.can().undo(),
      redo: e?.can().redo(),
    }),
  });
  return (
    <>
      <header>
        <div className="brand">
          <img src="/sheet.svg" alt="" width="34" />
          CleanSheet <span>Toolbar</span>
        </div>
        <a className="github" href={repo} target="_blank" rel="noreferrer">
          GitHub <ArrowUpRight size={16} />
        </a>
      </header>
      <main>
        <section className="controls">
          <div>
            <MousePointer2 size={17} />
            Select text to try the toolbar
          </div>
          <nav aria-label="Editor controls">
            <button
              disabled={!state?.undo}
              aria-label="Undo"
              title="Undo"
              onClick={() => editor?.chain().focus().undo().run()}
            >
              <Undo2 />
            </button>
            <button
              disabled={!state?.redo}
              aria-label="Redo"
              title="Redo"
              onClick={() => editor?.chain().focus().redo().run()}
            >
              <Redo2 />
            </button>
            <button
              className="reset"
              title="Reset example"
              aria-label="Reset example"
              onClick={() => {
                if (editor) {
                  notes.reset();
                  editor
                    .chain()
                    .setContent(content)
                    .setTextSelection(range)
                    .run();
                  editor.view.focus();
                }
              }}
            >
              <RotateCcw />
              <span>Reset</span>
            </button>
          </nav>
        </section>
        <article>
          <Landscape />
          <EditorContent editor={editor} />
          <CleanSheetToolbar editor={editor} {...notes.buttons} />
          {notes.notes}
        </article>
        <footer>
          <span>
            By <a href="https://github.com/vedadtaranin">Vedad Taranin</a>,
            founder of <a href="https://familystories.love/">FamilyStories</a>
          </span>
          <a href={repo + "#installation"}>
            Use in your project <ArrowUpRight size={14} />
          </a>
        </footer>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Demo />);
