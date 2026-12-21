import { Mark } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
export const CopyField = Mark.create({
  name: "copyField",
  inclusive: false,
  parseHTML() {
    return [{ tag: 'span[data-cs-field="copyField"]' }];
  },
  renderHTML() {
    return ["span", { "data-cs-field": "copyField", title: "Hold to copy" }, 0];
  },
  addProseMirrorPlugins() {
    return [
      new Plugin({
        view(view) {
          let hold: number | undefined;
          let target: HTMLElement | null = null;
          function stop() {
            window.clearTimeout(hold);
            target?.classList.remove("cs-holding");
            target = null;
          }
          function start(ev: PointerEvent) {
            if (ev.button !== 0 || !(ev.target instanceof Element)) return;
            const el = ev.target.closest<HTMLElement>(
              '[data-cs-field="copyField"]',
            );
            if (!el) return;
            stop();
            target = el;
            el.classList.add("cs-holding");
            hold = window.setTimeout(async () => {
              if (!el.isConnected || target !== el) return;
              stop();
              let text = "Copied";
              try {
                await navigator.clipboard.writeText(el.textContent ?? "");
              } catch {
                text = "Copy unavailable";
              }
              if (!el.isConnected) return;
              el.dataset.csFeedback = text;
              window.setTimeout(() => delete el.dataset.csFeedback, 1500);
            }, 700);
          }
          function move(ev: PointerEvent) {
            if (target && !target.contains(ev.target as Node)) stop();
          }
          const dom = view.dom;
          dom.addEventListener("pointerdown", start);
          document.addEventListener("pointerup", stop, true);
          document.addEventListener("pointermove", move, true);
          document.addEventListener("pointercancel", stop, true);
          return {
            destroy() {
              stop();
              dom.removeEventListener("pointerdown", start);
              document.removeEventListener("pointerup", stop, true);
              document.removeEventListener("pointermove", move, true);
              document.removeEventListener("pointercancel", stop, true);
            },
          };
        },
      }),
    ];
  },
});
