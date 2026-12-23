/** Pozycja menu (prawy klik na przycisku). */
export interface MenuItem {
  label: string;
  /** Akcja; pozycja z `submenu` zamiast tego rozwija listę obok. */
  onClick?: () => void;
  submenu?: MenuItem[];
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

/** Podmenu obok pozycji: po prawej, a gdy brak miejsca, po lewej; całe w oknie. */
export function submenuPosition(item: { left: number; top: number; width: number; height: number }, size: { width: number; height: number }, view: { width: number; height: number }): { left: number; top: number } {
  let left = item.left + item.width - 2;
  if (left + size.width > view.width - MARGIN) left = item.left - size.width + 2;
  let top = item.top - 4;
  if (top + size.height > view.height - MARGIN) top = view.height - MARGIN - size.height;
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
      const view = { width: doc.documentElement.clientWidth || doc.defaultView?.innerWidth || 0, height: doc.documentElement.clientHeight || doc.defaultView?.innerHeight || 0 };
      const menuEl = doc.createElement("div");
      el = menuEl;
      let sub: { el: HTMLElement; owner: HTMLButtonElement } | null = null;
      const closeSub = () => {
        if (!sub) return;
        sub.owner.setAttribute("aria-expanded", "false");
        sub.el.remove();
        sub = null;
      };
      /** Pozycje menu albo podmenu; podmenu leży wewnątrz menu (klik w nie nie zamyka menu). */
      const fillItems = (box: HTMLElement, list: MenuItem[], isSub: boolean) => {
        for (const it of list) {
          const b = doc.createElement("button");
          b.type = "button";
          b.setAttribute("role", "menuitem");
          b.className = `pp-menu-item${it.danger ? " is-danger" : ""}${it.submenu ? " has-sub" : ""}`;
          b.textContent = it.label;
          if (it.submenu) {
            b.setAttribute("aria-haspopup", "menu");
            b.setAttribute("aria-expanded", "false");
            const open = () => {
              if (sub?.owner === b) return;
              closeSub();
              const s = doc.createElement("div");
              s.className = "pp-menu pp-submenu";
              s.setAttribute("role", "menu");
              fillItems(s, it.submenu!, true);
              menuEl.appendChild(s);
              sub = { el: s, owner: b };
              b.setAttribute("aria-expanded", "true");
              const r = b.getBoundingClientRect();
              const sr = s.getBoundingClientRect();
              const p = submenuPosition({ left: r.left, top: r.top, width: r.width, height: r.height }, { width: sr.width, height: sr.height }, view);
              s.style.left = `${p.left}px`;
              s.style.top = `${p.top}px`;
            };
            b.addEventListener("mouseenter", open);
            b.addEventListener("click", () => {
              open();
              sub?.el.querySelector<HTMLButtonElement>("button")?.focus();
            });
            b.addEventListener("keydown", (e) => {
              if (e.key === "ArrowRight") b.click();
            });
          } else {
            if (!isSub) b.addEventListener("mouseenter", closeSub);
            b.addEventListener("click", () => {
              close();
              it.onClick?.();
            });
          }
          box.appendChild(b);
        }
      };
      menuEl.className = "pp-menu";
      menuEl.setAttribute("role", "menu");
      fillItems(menuEl, items, false);
      host.appendChild(menuEl);
      const r = menuEl.getBoundingClientRect();
      const p = menuPosition(x, y, { width: r.width, height: r.height }, view);
      menuEl.style.left = `${p.left}px`;
      menuEl.style.top = `${p.top}px`;
      menuEl.querySelector<HTMLButtonElement>("button")?.focus();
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
