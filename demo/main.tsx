import { Widgets, widgetExtensions } from "./Widgets";
import { useNotes } from "./Notes";
import "katex/dist/katex.min.css";
import { createRoot } from "react-dom/client";
import {
  type Editor,
  useEditor,
  EditorContent,
  useEditorState,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Undo2,
  Redo2,
  RotateCcw,
  ArrowUpRight,
  MousePointer2,
} from "lucide-react";
import { CleanSheetToolbar, cleanSheetExtensions } from "../src";
import { useState, lazy, Suspense } from "react";
import { Cover } from "./Cover";
import { Contents } from "./Contents";
import "@fontsource-variable/inter/index.css";
import "@fontsource/source-serif-4/latin-400.css";
import "@fontsource/source-serif-4/latin-400-italic.css";
import "../src/style.css";
import "./demo.css";
import "./preview.css";

const repo = "https://github.com/vedadtaranin/cleansheet-toolbar";

const content = `
<p>We left the cabin before sunrise. By the time we reached the ridge, the valley had disappeared under a blanket of clouds.</p>
<blockquote><p>For a few minutes, the only sound was the bell of a cow we couldn’t see.</p></blockquote>
<p></p><h2>The first climb</h2>
<p>At five in the morning, my sister knocked on the bunk above hers. I was already awake, trying to work out how to get down the ladder without stepping on her hands.</p>
<p>There was a pot of coffee on the stove and a paper bag by the door. Someone had written our names on it in blue pencil. Inside were two rolls, an apple and a little square of butter wrapped in foil.</p>
<h3>A wrong turn</h3>
<p>We followed the red paint on the rocks until the path stopped at a gate. Beyond it, a dozen sheep stood facing us. My sister took out the map, turned it upside down and said we’d made excellent time in the wrong direction.</p>
<h2>On the ridge</h2>
<p>The last trees were no taller than we were. A few steps later the wind picked up, and all at once there was a whole second row of mountains behind the first one.</p>
<p>We sat on opposite ends of a flat stone and divided the apple with a pocketknife. Below us, the clouds were beginning to pull apart along the river.</p>
<h3>The old camera</h3>
<p>Dad’s camera had three frames left. I used the first on the valley. The shutter made the same little cough I remembered from our childhood birthdays.</p>
<blockquote><p>“Save one for the walk back,” my sister said. “You always forget the walk back.”</p></blockquote>
<h2>Down to the lake</h2>
<p>By noon, the clouds had lifted. From the path we could finally see the green roof of the cabin. It looked impossibly small. We passed the gate again, this time from the other side.</p>
<p>At the lake, my sister took off her boots and rolled her trousers to her knees. I got the second photograph just as she put her foot in the water.</p>
<h2>Notes for next time</h2>
<p>On the way back, we stopped for coffee and wrote three things on the back of the paper bag.</p>
<ul><li>Pack a second pair of socks.</li><li>Bring another roll of film.</li><li>Leave room in the flask for milk.</li></ul>
<h2>The last frame</h2>
<p>The last picture is of our boots outside the cabin. Mine are standing neatly side by side. Hers are lying where she kicked them off, one still tied.</p>
<p>I sent Dad all three prints. The one of the boots is still on his fridge.</p>`;
const start = content.split("</p>")[0].split("<p>")[1].length + 4;
const range = { from: start, to: start + "For a few minutes".length };
const full = !new URLSearchParams(location.search).has("toolbar");
const CompleteEditor = lazy(() => import("./CompleteEditor"));
function Demo() {
  const [version, reset] = useState(0);
  const [editor, setEditor] = useState<Editor | null>(null);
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
          CleanSheet <span>{full ? "Editor" : "Toolbar"}</span>
        </div>
        <section className="controls">
          <div>
            <MousePointer2 size={17} />
            Select text or use + beside a line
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
                setEditor(null);
                reset((n) => n + 1);
                window.scrollTo(0, 0);
              }}
            >
              <RotateCcw />
              <span>Reset</span>
            </button>
          </nav>
        </section>
        <a className="github" href={repo} target="_blank" rel="noreferrer">
          GitHub <ArrowUpRight size={16} />
        </a>
      </header>
      <Cover key={version} editor={editor} />
      <main>
        {full ? (
          <Suspense fallback={<div role="status">Opening editor…</div>}>
            <CompleteEditor key={version} ready={setEditor} content={content} />
          </Suspense>
        ) : (
          <LibraryDemo key={version} ready={setEditor} />
        )}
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
function LibraryDemo({ ready }: { ready: (editor: Editor | null) => void }) {
  const notes = useNotes();

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: { openOnClick: false } }),
      ...cleanSheetExtensions,
      ...widgetExtensions,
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
      ready(e);
    },
  });
  return (
    <>
      <Contents editor={editor} />
      <div className="document">
        <article data-cs-toolbar-bounds="">
          <div className="writing">
            <EditorContent editor={editor} />
            {editor && <Widgets editor={editor} />}
          </div>
          <CleanSheetToolbar editor={editor} {...notes.buttons} />
          {notes.notes}
        </article>
      </div>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Demo />);
