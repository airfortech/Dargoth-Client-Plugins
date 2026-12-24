// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { UNDER_TOAST, markUnderToasts, watchToasts } from "../src/toastAvoid";

const box = (l: number, t: number, w: number, h: number) => () =>
  ({ left: l, top: t, width: w, height: h, right: l + w, bottom: t + h, x: l, y: t, toJSON() {} }) as DOMRect;

function toastArea(rect: () => DOMRect) {
  const center = document.createElement("div");
  center.id = "notification-center";
  const stack = document.createElement("div");
  stack.className = "toast-stack";
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.getBoundingClientRect = rect;
  stack.appendChild(toast);
  center.appendChild(stack);
  document.body.appendChild(center);
  return { center, stack, toast };
}

function target(rect: () => DOMRect) {
  const b = document.createElement("button");
  b.getBoundingClientRect = rect;
  document.body.appendChild(b);
  return b;
}

afterEach(() => {
  document.body.innerHTML = "";
  vi.useRealTimers();
});

describe("omijanie powiadomień klienta", () => {
  it("element, na który wchodzi powiadomienie, dostaje znacznik; reszta nie", () => {
    toastArea(box(300, 10, 300, 60));
    const under = target(box(320, 20, 80, 26));
    const free = target(box(10, 20, 80, 26));
    markUnderToasts(document, [under, free]);
    expect(under.hasAttribute(UNDER_TOAST)).toBe(true);
    expect(free.hasAttribute(UNDER_TOAST)).toBe(false);
  });
  it("po zniknięciu powiadomienia znacznik znika", () => {
    const { toast } = toastArea(box(300, 10, 300, 60));
    const under = target(box(320, 20, 80, 26));
    markUnderToasts(document, [under]);
    toast.remove();
    markUnderToasts(document, [under]);
    expect(under.hasAttribute(UNDER_TOAST)).toBe(false);
  });
  it("brak obszaru powiadomień w kliencie: nic się nie dzieje", () => {
    const b = target(box(0, 0, 10, 10));
    markUnderToasts(document, [b]);
    expect(b.hasAttribute(UNDER_TOAST)).toBe(false);
  });
  it("watchToasts reaguje na nowe powiadomienie i sprząta po sobie", async () => {
    const { stack } = toastArea(box(0, 0, 0, 0));
    stack.innerHTML = "";
    const b = target(box(320, 20, 80, 26));
    const stop = watchToasts(document, () => [b]);
    const t = document.createElement("div");
    t.className = "toast";
    t.getBoundingClientRect = box(300, 10, 300, 60);
    stack.appendChild(t);
    await new Promise((r) => setTimeout(r, 0));
    expect(b.hasAttribute(UNDER_TOAST)).toBe(true);
    stop();
    expect(b.hasAttribute(UNDER_TOAST)).toBe(false);
  });
});
