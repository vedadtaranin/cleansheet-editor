import { Mark, mergeAttributes } from "@tiptap/core";
import {
  TextStyle,
  Color,
  FontFamily,
  FontSize,
} from "@tiptap/extension-text-style";
import { TextAlign } from "@tiptap/extension-text-align";
import { TaskList, TaskItem } from "@tiptap/extension-list";
import { Highlight } from "@tiptap/extension-highlight";

const Effect = Mark.create({
  name: "cleanEffect",
  addAttributes() {
    return {
      kind: {
        default: "pulse",
        parseHTML: (el) => el.dataset.csEffect,
        renderHTML: (attrs) => ({ "data-cs-effect": attrs.kind }),
      },
    };
  },
  parseHTML() {
    return ["pulse", "rainbow", "shake"].map((kind) => ({
      tag: 'span[data-cs-effect="' + kind + '"]',
    }));
  },
  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes), 0];
  },
});
export const cleanSheetExtensions = [
  TextStyle,
  Color,
  FontFamily,
  FontSize,
  Highlight.configure({ multicolor: true }),
  TextAlign.configure({ types: ["heading", "paragraph"] }),
  TaskList,
  TaskItem.configure({ nested: true }),
  Effect,
];
