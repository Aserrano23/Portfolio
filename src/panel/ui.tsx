import { useEffect, useRef } from "preact/hooks";
import type { ComponentChildren } from "preact";

/** Diálogo modal o panel lateral, sobre <dialog> nativo (foco y Escape incluidos). */
export function Modal(props: { title: string; onClose: () => void; drawer?: boolean; children: ComponentChildren }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || el.open) return;
    el.showModal();
    // Los formularios marcan su primer campo; si no, el foco se queda en «Cerrar».
    el.querySelector<HTMLElement>("[data-autofocus]")?.focus();
  }, []);
  return (
    <dialog
      ref={ref}
      class={props.drawer ? "p-dialog p-dialog--drawer" : "p-dialog"}
      onCancel={(e) => { e.preventDefault(); props.onClose(); }}
      onClick={(e) => { if (e.target === ref.current) props.onClose(); }}
    >
      <div class="p-dialog__inner">
        <header class="p-dialog__head">
          <h2>{props.title}</h2>
          <button class="p-close" onClick={props.onClose} aria-label="Cerrar">×</button>
        </header>
        {props.children}
      </div>
    </dialog>
  );
}
