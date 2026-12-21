// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startWindowMenu } from "../src/windowMenu";

const HEADER = `
  <div class="managed-panel">
    <div class="managed-panel__header" id="h">
      <span class="managed-panel__title">Walka</span>
      <div class="managed-panel__header-actions">
        <div class="managed-panel__custom-actions"><button id="custom">Swoja</button></div>
        <div class="managed-panel__window-buttons">
          <button class="panel-button panel-button--settings" id="cog"></button>
          <button class="panel-button panel-button--pin" id="pin"></button>
          <button class="panel-button panel-button--close" id="close"></button>
        </div>
      </div>
    </div>
    <div class="managed-panel__header tab-group-tabbar" id="tabbar">
      <div class="tab-group-window-buttons"></div>
    </div>
    <div id="outside">tekst</div>
  </div>`;

const $ = (id: string) => document.getElementById(id)!;
const open = () => toggle()?.getAttribute("aria-expanded") === "true";
const toggle = () => document.querySelector<HTMLButtonElement>("#h > .ui-more");

let stop: () => void;
beforeEach(() => {
  document.body.innerHTML = HEADER;
  stop = startWindowMenu(document);
});
afterEach(() => stop());

describe("startWindowMenu", () => {
  it("dokłada ⋯ tylko do nagłówka okna z przyciskami, raz", () => {
    expect(document.querySelectorAll(".ui-more")).toHaveLength(1);
    expect(toggle()).not.toBeNull();
    expect($("tabbar").querySelector(".ui-more")).toBeNull();
    stop();
    stop = startWindowMenu(document);
    expect(document.querySelectorAll(".ui-more")).toHaveLength(1);
  });

  it("otwiera i zwija po kliknięciu ⋯", () => {
    toggle()!.click();
    expect(open()).toBe(true);
    expect(open()).toBe(true);
    toggle()!.click();
    expect(open()).toBe(false);
  });

  it("zwija po kliknięciu poza nagłówkiem i po Escape", () => {
    toggle()!.click();
    $("outside").click();
    expect(open()).toBe(false);
    toggle()!.click();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(open()).toBe(false);
  });

  it("zwija po użyciu przycisku, ale nie po kliknięciu w ustawienia", () => {
    toggle()!.click();
    $("cog").click();
    expect(open()).toBe(true);
    $("pin").click();
    expect(open()).toBe(false);
  });

  it("nie zwija po kliknięciu we własne menu ustawień okna", () => {
    document.body.insertAdjacentHTML("beforeend", '<div class="popup-popover"><span id="item">x</span></div>');
    toggle()!.click();
    $("item").click();
    expect(open()).toBe(true);
  });

  it("obejmuje nagłówki dodane później", async () => {
    document.body.insertAdjacentHTML("beforeend", HEADER.replace('id="h"', 'id="h2"').replace(/id="(cog|pin|close|custom|tabbar|outside)"/g, ""));
    await new Promise((r) => setTimeout(r, 0));
    expect(document.querySelectorAll("#h2 > .ui-more")).toHaveLength(1);
  });

  it("sprząta po wyłączeniu", () => {
    toggle()!.click();
    stop();
    expect(document.querySelector(".ui-more")).toBeNull();
    stop = startWindowMenu(document);
  });
});

describe("współpraca z Forge+", () => {
  const withForge = () =>
    HEADER.replace('<span class="managed-panel__title">', '<button class="kp-more"></button><span class="managed-panel__title">');
  const restart = (html: string, forged: boolean) => {
    stop();
    document.body.className = forged ? "theme-forged" : "";
    document.body.innerHTML = html;
    stop = startWindowMenu(document);
  };

  it("w Kuźni nie dokłada drugiego ⋯, gdy nagłówek ma przycisk Forge+", () => {
    restart(withForge(), true);
    expect(document.querySelectorAll(".ui-more")).toHaveLength(0);
  });

  it("poza Kuźnią dokłada własny ⋯ mimo ukrytego przycisku Forge+", () => {
    restart(withForge(), false);
    expect(document.querySelectorAll(".ui-more")).toHaveLength(1);
  });

  it("zdejmuje własny ⋯, gdy Forge+ dołoży swój już po nas (Kuźnia)", async () => {
    restart(HEADER, true);
    expect(document.querySelectorAll(".ui-more")).toHaveLength(1);
    $("h").insertAdjacentHTML("afterbegin", '<button class="kp-more"></button>');
    await new Promise((r) => setTimeout(r, 0));
    expect(document.querySelectorAll(".ui-more")).toHaveLength(0);
  });

  it("zmiana motywu przełącza, kto rządzi", async () => {
    restart(withForge(), false);
    expect(document.querySelectorAll(".ui-more")).toHaveLength(1);
    document.body.className = "theme-forged";
    await new Promise((r) => setTimeout(r, 0));
    expect(document.querySelectorAll(".ui-more")).toHaveLength(0);
    document.body.className = "";
    await new Promise((r) => setTimeout(r, 0));
    expect(document.querySelectorAll(".ui-more")).toHaveLength(1);
  });
});

describe("odporność na klienta", () => {
  it("stan trzyma się mimo zmiany class nagłówka przez klienta", () => {
    toggle()!.click();
    $("h").className = "managed-panel__header managed-panel__header--stacked";
    expect(open()).toBe(true);
    expect(toggle()).not.toBeNull();
  });
});

describe("przycisk × obok ⋯", () => {
  const proxy = () => document.querySelector<HTMLButtonElement>("#h > .ui-close");

  it("jest za ⋯, raz, tylko w oknie z zamykaniem", async () => {
    expect(proxy()).not.toBeNull();
    expect(toggle()!.nextElementSibling).toBe(proxy());
    $("h").append(document.createElement("span"));
    await new Promise((r) => setTimeout(r, 0));
    expect(document.querySelectorAll(".ui-close")).toHaveLength(1);
  });

  it("klika prawdziwy przycisk zamknięcia", () => {
    let clicks = 0;
    $("close").addEventListener("click", () => clicks++);
    proxy()!.click();
    expect(clicks).toBe(1);
  });

  it("znika, gdy okno przestaje mieć zamykanie", async () => {
    $("close").remove();
    await new Promise((r) => setTimeout(r, 0));
    expect(proxy()).toBeNull();
  });

  it("sprząta po wyłączeniu", () => {
    stop();
    expect(document.querySelector(".ui-close")).toBeNull();
    stop = startWindowMenu(document);
  });
});
