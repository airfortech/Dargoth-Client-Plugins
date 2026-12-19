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
const toggle = () => document.querySelector<HTMLButtonElement>("#h > .kp-more");

let stop: () => void;
beforeEach(() => {
  document.body.innerHTML = HEADER;
  stop = startWindowMenu(document);
});
afterEach(() => stop());

describe("startWindowMenu", () => {
  it("dokłada ⋯ tylko do nagłówka okna z przyciskami, raz", () => {
    expect(document.querySelectorAll(".kp-more")).toHaveLength(1);
    expect(toggle()).not.toBeNull();
    expect($("tabbar").querySelector(".kp-more")).toBeNull();
    stop();
    stop = startWindowMenu(document);
    expect(document.querySelectorAll(".kp-more")).toHaveLength(1);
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
    expect(document.querySelectorAll("#h2 > .kp-more")).toHaveLength(1);
  });

  it("sprząta po wyłączeniu", () => {
    toggle()!.click();
    stop();
    expect(document.querySelector(".kp-more")).toBeNull();
    stop = startWindowMenu(document);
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
