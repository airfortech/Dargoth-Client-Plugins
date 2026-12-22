/** Pozycja menu (prawy klik na przycisku). */
export interface MenuItem {
  label: string;
  onClick: () => void;
  /** Akcja niszcząca (np. usuwanie): wyróżniona kolorem. */
  danger?: boolean;
}

const MARGIN = 4;

/** Menu przy kursorze; przy krawędzi okna dosunięte do środka (całe w oknie). */
export function menuPosition(x: number, y: number, size: { width: number; height: number }, view: { width: number; height: number }): { left: number; top: number } {
  const left = x + size.width > view.width - MARGIN ? x - size.width : x;
  const top = y + size.height > view.height - MARGIN ? y - size.height : y;
  return { left: Math.round(Math.max(MARGIN, left)), top: Math.round(Math.max(MARGIN, top)) };
}

export interface ContextMenu {
  show(x: number, y: number, items: MenuItem[]): void;
  close(): void;
  destroy(): void;
}

/** Własne menu kontekstowe (w stylu okien klienta). Zamyka je wybór pozycji, klik poza nim, Esc albo przewinięcie. */
export function createContextMenu(doc: Document, layer: () => HTMLElement | null): ContextMenu {
  let el: HTMLElement | null = null;

  const close = () => {
    el?.remove();
    el = null;
  };
  const onDown = (e: MouseEvent) => {
    if (el && !el.contains(e.target as Node)) close();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") close();
  };
  doc.addEventListener("mousedown", onDown, true);
  doc.addEventListener("keydown", onKey);
  doc.addEventListener("scroll", close, true);

  return {
    show(x, y, items) {
      close();
      const host = layer();
      if (!host) return;
      el = doc.createElement("div");
      el.className = "pp-menu";
      el.setAttribute("role", "menu");
      for (const it of items) {
        const b = doc.createElement("button");
        b.type = "button";
        b.setAttribute("role", "menuitem");
        b.className = it.danger ? "pp-menu-item is-danger" : "pp-menu-item";
        b.textContent = it.label;
        b.addEventListener("click", () => {
          close();
          it.onClick();
        });
        el.appendChild(b);
      }
      host.appendChild(el);
      const r = el.getBoundingClientRect();
      const view = { width: doc.documentElement.clientWidth || doc.defaultView?.innerWidth || 0, height: doc.documentElement.clientHeight || doc.defaultView?.innerHeight || 0 };
      const p = menuPosition(x, y, { width: r.width, height: r.height }, view);
      el.style.left = `${p.left}px`;
      el.style.top = `${p.top}px`;
      el.querySelector<HTMLButtonElement>("button")?.focus();
    },
    close,
    destroy() {
      close();
      doc.removeEventListener("mousedown", onDown, true);
      doc.removeEventListener("keydown", onKey);
      doc.removeEventListener("scroll", close, true);
    },
  };
}
