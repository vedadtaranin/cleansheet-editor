# CleanSheet Toolbar

Select a sentence, change its style, then turn the paragraph into a quote. The toolbar follows the selection and keeps it active between actions.

**[Try the editable demo](https://cleansheet-toolbar.vercel.app/)** · [Installation](#installation) · [MIT](LICENSE)

A standalone React component adapted from the CleanSheet editor for Tiptap 3. The demo starts with a selected heading. Use **H1** to change the block type, **A** to change its appearance or **Reset** to start over. Edits stay in the current page and disappear on reload.

## Installation

In an existing React 18 or 19 project, install matching Tiptap 3 packages and the compiled release from GitHub.

```sh
npm install @tiptap/core@3 @tiptap/pm@3 @tiptap/react@3 @tiptap/starter-kit@3 https://github.com/vedadtaranin/cleansheet-toolbar/releases/download/v0.1.0/cleansheet-toolbar-0.1.0.tgz
```

```tsx
'use client'

import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { CleanSheetToolbar, cleanSheetExtensions } from 'cleansheet-toolbar'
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
| Text or current heading | Paragraph, H1 through H6, bullets, numbered lists, checklists, blockquotes and code blocks |
| Inline | Bold, italic, underline and strikethrough |
| Appearance | Typeface, size, text color, highlight, pulse, rainbow and shake |
| Alignment | Left, center, right and justify |
| Link | Apply or remove an HTTP, HTTPS or mailto link |
| More | Inline code, clear marks, append an emoji and custom actions |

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

## Development

Use Node.js 24 and npm. Run `npm ci`, then `npm run dev` for the demo. Run `npm test` for selection and formatting tests, `npm run build` for the typed library and demo, and `npm pack` for a local tarball.

## Author

Built by [Vedad Taranin](https://github.com/vedadtaranin), founder of [FamilyStories](https://familystories.love/), a private app for recording family memories in your relatives’ own voices.

Released under the [MIT license](LICENSE). The demo uses [Inter](public/Inter-LICENSE.txt), [Source Serif 4](public/SourceSerif-LICENSE.txt) and [Lucide](public/Lucide-LICENSE.txt) under their respective licenses.
