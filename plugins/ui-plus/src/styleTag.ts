/** Wstawia style do strony pod stałym id i zdejmuje je przy wyłączeniu pluginu. */
export interface StyleHost {
  getElementById(id: string): { remove(): void } | null;
  createElement(tag: "style"): { id: string; textContent: string | null };
  head: { appendChild(node: unknown): unknown };
}

export function installStyle(host: StyleHost, id: string, css: string): void {
  removeStyle(host, id);
  const style = host.createElement("style");
  style.id = id;
  style.textContent = css;
  host.head.appendChild(style);
}

export function removeStyle(host: StyleHost, id: string): void {
  host.getElementById(id)?.remove();
}
