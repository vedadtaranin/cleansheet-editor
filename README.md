# CleanSheet Editor and Toolbar

Select a sentence, change its style, then turn the paragraph into a quote. The toolbar follows the selection and keeps it active between actions.

**[Try the editable demo](https://cleansheet-toolbar.vercel.app/)** · [Installation](#installation) · [MIT](LICENSE)

An open-source React editor built on Tiptap 3, with a standalone toolbar for existing projects. The demo starts with a selected phrase. Hover over the text style button to open the block menu or the multicolored **A** to change the selection. Use **Reset** to start over. Edits stay in the current page and disappear on reload.

## Full editor

Clone this repository to run the full [editor](demo/CompleteEditor.tsx) with its [extensions](demo/editor/app/page.components/Editor/tiptap/TipTapEditor.tsx), [toolbar](demo/editor/app/page.components/Editor/custom/Toolbar.tsx) and [widgets](demo/editor/app/widgets).

```sh
git clone https://github.com/vedadtaranin/cleansheet-toolbar.git
cd cleansheet-toolbar
npm ci
npm run dev
```

Move the pointer across the text or use the arrow keys. The **+** follows the line. On a blank paragraph the new block takes its place. On a paragraph with text it goes underneath. Use the grip for block actions and dragging.

- Insert a file manager, table, countdown, callout, divider, table of contents, syntax-highlighted code box, formula box or one-click copy box.
- Try headings with collapsible sections, nested numbered lists, checklists, bullet points and quotes. Select text for formatting, effects, links, comments and subpage references.
- Subpages open as temporary notes. Files, document changes and comments are local to the demo. There are no accounts, hosted projects, media embeds or travel planner. The optional [writing assistant adapter](demo/editor/app/page.components/Editor/custom/AITextImprovement/provider.ts) has no provider in the demo.

Run `npm test` for the test suite and `npm run build` for the library and demo. See [editor notices](public/Editor-NOTICES.txt) for additional credits.

## Try the journal

In the [interactive journal](https://cleansheet-toolbar.vercel.app/), hover over the [banner](demo/Cover.tsx) and choose **Choose image** to try a print, gradient or local photo. Use **Reposition** to drag and zoom. Click the mountain beside the title to explore emoji, skin tones and icons. Edit a heading to update the [table of contents](demo/editor/app/widgets/MarginTOC).

Try the blank line below the first quote. Open the [widget menu](demo/Widgets.tsx) and insert the [CleanSheet file manager](demo/FileManager/FileManager.tsx). Create folders, drag files between them, apply colors and tags, switch between grid and list views or download folders as ZIP archives. Right-click a file or folder to rename it. Office files can be downloaded without sending them to an external viewer. Files and cover photos stay in browser memory and disappear on reload. Recent colors and emoji skin tone preferences use local storage.

The [standalone toolbar demo](https://cleansheet-toolbar.vercel.app/?toolbar) uses the smaller v0.2.1 library. The installation instructions below cover that library. The full editor and widgets are available in the repository source.

## Installation

In an existing React 18 or 19 project, install matching Tiptap 3 packages and the compiled release from GitHub.

```sh
npm install katex@0.19 @tiptap/core@3 @tiptap/pm@3 @tiptap/react@3 @tiptap/starter-kit@3 https://github.com/vedadtaranin/cleansheet-toolbar/releases/download/v0.2.1/cleansheet-toolbar-0.2.1.tgz
```

```tsx
'use client'

import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { CleanSheetToolbar, cleanSheetExtensions } from 'cleansheet-toolbar'
import 'katex/dist/katex.min.css'
import 'cleansheet-toolbar/style.css'

export default function Notes() {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ link: { openOnClick: false } }),
      ...cleanSheetExtensions,
    ],
    content: '<p>Select a few words to start.</p>',
  })

  return (
    <>
      <EditorContent editor={editor} />
      <CleanSheetToolbar editor={editor} />
    </>
  )
}
```

The toolbar styles are scoped. Your editor controls the document typography, list markers and quote styles. See [the demo stylesheet](demo/demo.css) for an example. If your editor already registers extensions for text style, color, font family, font size, highlight, alignment or tasks, keep only one instance of each.

## Controls

| Menu | Options |
| --- | --- |
| Text or current heading | Text, H1 through H7, bullets, numbered lists, checklists, quotes, inline code, copy fields and formulas |
| Inline | Bold, italic, underline and strikethrough |
| Appearance | Text color, highlight, pulse, rainbow and shake. Click the A to reuse your last combination. |
| Alignment | Left, center and right |
| Link | Apply or remove an HTTP, HTTPS or mailto link |
| More | The sparkle button opens typeface, size, block code, clear formatting, emoji and custom actions |

Select text and press **Alt + F10** to focus the toolbar. Press **Escape** to dismiss it. The toolbar renders into the document body and uses Floating UI to reposition on scroll and resize. Animation respects reduced motion.

Hide optional controls with boolean props. All default to true. These props change the UI only, leaving the document schema intact.

```tsx
<CleanSheetToolbar
  editor={editor}
  effects={false}
  emojis={false}
  actions={[{
    label: 'Count characters',
    icon: '#',
    run: ({ state }) => {
      const { from, to } = state.selection
      window.alert(state.doc.textBetween(from, to).length)
    },
  }]}
/>
```

Available switches are `headings`, `lists`, `quotes`, `colors`, `effects`, `links`, `emojis`, `fonts`, `alignment` and `code`. Actions appear under **More**. Use them to connect your own comment or writing tools. The component includes no backend, AI service or storage.

## CleanSheet behavior

Hover to explore a menu. The rows reverse when it opens above the toolbar, keeping the everyday choices closest to your pointer. With a mouse, drag over multiple lines in either direction to move the toolbar to the end of the drag. The text menu exposes levels 3–7 through **More levels**. Level 7 uses a paragraph with an accessible heading role.

**Formula field** turns the selection into an inline KaTeX expression. Click the result to edit its source or insert a symbol. Hold a **Copy field** for 700 ms to copy its contents in browsers with clipboard access.

Supply optional `onPage`, `onComment` or `onWrite` callbacks receiving the active editor to connect the original action icons to your app. With `onWrite`, **More** moves into the text menu. The demo keeps comments and subpages as temporary notes, linked to the selected wording. The sparkle menu runs locally and makes no AI calls.

## Development

Use Node.js 24 and npm. Run `npm ci`, then `npm run dev` for the demo. Run `npm test` for selection and formatting tests, `npm run build` for the typed library and demo, and `npm pack` for a local tarball.

## Author

Built by [Vedad Taranin](https://github.com/vedadtaranin), founder of [FamilyStories](https://familystories.love/), a private app for recording family memories in your relatives’ own voices.

Released under the [MIT license](LICENSE). The demo uses [Inter](public/Inter-LICENSE.txt), [Source Serif 4](public/SourceSerif-LICENSE.txt), [Emoji Mart data](public/EmojiMart-LICENSE.txt), [Lucide](public/Lucide-LICENSE.txt), [KaTeX](public/KaTeX-LICENSE.txt), [React Dropzone](public/Dropzone-LICENSE.txt), [JSZip](public/JSZip-LICENSE.txt) and [PDF.js](public/PDFjs-LICENSE.txt) under their respective licenses.

The gallery includes eight [Open Access](https://www.metmuseum.org/about-the-met/policies-and-documents/open-access) artworks from The Metropolitan Museum of Art, shared under [CC0](https://creativecommons.org/publicdomain/zero/1.0/).

- Katsushika Hokusai · [Tama River](https://www.metmuseum.org/art/collection/search/56392), [Sunset at Ryōgoku](https://www.metmuseum.org/art/collection/search/37319), [Mannen Bridge](https://www.metmuseum.org/art/collection/search/55289)
- Utagawa Hiroshige · [Lake Biwa](https://www.metmuseum.org/art/collection/search/36528)
- William Morris · [Jasmine](https://www.metmuseum.org/art/collection/search/383485), [Fruit](https://www.metmuseum.org/art/collection/search/365338), [Marigold](https://www.metmuseum.org/art/collection/search/384018), [Wild Tulip](https://www.metmuseum.org/art/collection/search/375808)
