import type { PluginApi } from "@arkadia/plugin-types";
import { changeTitle, describeValue, GROUP_LABELS, PACK_KEYS, type PackChange, type PackKey } from "./pack";

export interface PackReview {
  /** "update": nowy zestaw względem poprzedniego; "compare": dane gracza wprost z zestawem. */
  mode: "update" | "compare";
  changes: PackChange[];
  /** Wersja pluginu, z którego kopii zrobiono zestaw. */
  plugin?: string;
}

export interface PackWindowStore {
  review(): PackReview;
  placeName(id: string): string;
  /** Wczytuje zmiany o tych id i zapamiętuje zestaw jako wczytany. */
  apply(ids: string[]): void;
  /** Nic nie wczytuje, tylko zapamiętuje zestaw jako przejrzany. */
  skip(): void;
  close(): void;
  /** Zamyka bez wyboru; okno wróci przy następnym uruchomieniu. */
  later(): void;
}

const KIND_TAG: Record<string, string> = { add: "nowe", update: "zmienione", remove: "usunięte w zestawie" };

const forms = (n: number, f: [string, string, string]) =>
  n === 1 ? f[0] : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? f[1] : f[2];
const zmian = (n: number) => `${n} ${forms(n, ["zmiana", "zmiany", "zmian"])}`;

/** Okno: co nowy zestaw z pluginu zmieni, z wyborem przy wpisach, które gracz ma po swojemu. */
export function createPackContent(api: PluginApi, store: PackWindowStore) {
  const { createElement: h, useState } = api.ui.react;
  const { Button, Notice, Check } = api.ui.components;

  function PackForm() {
    const [review, setReview] = useState(() => store.review());
    const [take, setTake] = useState<Record<string, boolean>>(() => Object.fromEntries(review.changes.map((c: PackChange) => [c.id, c.take])));
    const [done, setDone] = useState<string | null>(null);

    const safe = review.changes.filter((c: PackChange) => c.kind !== "choice");
    const choices = review.changes.filter((c: PackChange) => c.kind === "choice");
    const picked = review.changes.filter((c: PackChange) => take[c.id]);
    const set = (ids: string[], on: boolean) => setTake({ ...take, ...Object.fromEntries(ids.map((id) => [id, on])) });
    const desc = (c: PackChange, v: unknown) => describeValue(c.group, v, store.placeName);
    const title = (c: PackChange) => changeTitle(c, store.placeName);

    const apply = () => {
      store.apply(picked.map((c: PackChange) => c.id));
      setDone(picked.length ? `Wczytano: ${zmian(picked.length)}. Resztę masz po swojemu.` : "Zostawiono wszystko po Twojemu.");
    };
    const skip = () => {
      store.skip();
      setDone("Zostawiono wszystko po Twojemu.");
    };

    if (done)
      return h(
        "div",
        { className: "ad-pk popup-stack" },
        h(Notice, { variant: "success" }, done),
        h("div", null, h(Button, { onClick: () => store.close() }, "Zamknij")),
      );

    if (!review.changes.length)
      return h(
        "div",
        { className: "ad-pk popup-stack" },
        h(Notice, null, "Twoje dane zgadzają się z zestawem z pluginu. Nie ma nic do wczytania."),
        h(
          "div",
          { className: "ad-pk-foot" },
          h(Button, { onClick: () => store.close() }, "Zamknij"),
          h(Button, { variant: "ghost", onClick: () => setReview(store.review()) }, "Sprawdź jeszcze raz"),
        ),
      );

    const count = (k: string) => review.changes.filter((c: PackChange) => c.kind === k).length;
    const chips = [
      ["add", "nowe"],
      ["update", "zmienione"],
      ["remove", "usunięte"],
      ["choice", "do wyboru"],
    ]
      .filter(([k]) => count(k))
      .map(([k, l]) => h("span", { key: k, className: `ad-pk-chip ${k}` }, h("b", null, String(count(k))), ` ${l}`));

    const choiceRow = (c: PackChange) =>
      h(
        "div",
        { key: c.id, className: "ad-pk-row choice" },
        h("div", { className: "ad-pk-name" }, h("span", null, title(c)), h("small", null, GROUP_LABELS[c.group])),
        h(
          "div",
          { className: "ad-pk-opts", role: "radiogroup", "aria-label": title(c) },
          h(Check, {
            type: "radio",
            name: `pk-${c.id}`,
            checked: !take[c.id],
            onChange: () => set([c.id], false),
            label: h("span", { className: "ad-pk-opt" }, h("b", null, "Moja wersja"), h("span", null, desc(c, c.mine))),
          }),
          h(Check, {
            type: "radio",
            name: `pk-${c.id}`,
            checked: !!take[c.id],
            onChange: () => set([c.id], true),
            label: h("span", { className: "ad-pk-opt" }, h("b", null, "Z zestawu"), h("span", null, desc(c, c.pack))),
          }),
        ),
      );

    const safeRow = (c: PackChange) =>
      h(
        "div",
        { key: c.id, className: "ad-pk-row" },
        h(Check, {
          checked: !!take[c.id],
          onChange: (e: { target: { checked: boolean } }) => set([c.id], e.target.checked),
          label: h(
            "span",
            { className: "ad-pk-opt" },
            h("b", null, title(c), h("i", { className: `ad-pk-tag ${c.kind}` }, KIND_TAG[c.kind])),
            h("span", null, c.kind === "update" ? `${desc(c, c.mine)} → ${desc(c, c.pack)}` : desc(c, c.kind === "remove" ? c.mine : c.pack)),
          ),
        }),
      );

    const groups = PACK_KEYS.map((g: PackKey) => ({ g, list: safe.filter((c: PackChange) => c.group === g) })).filter((x) => x.list.length);

    return h(
      "div",
      { className: "ad-pk popup-stack" },
      h(
        "div",
        { className: "ad-pk-intro" },
        review.mode === "update"
          ? "Plugin ma nowy zestaw obszarów i punktów GPS, miast i miejsc. Zaznacz, co wczytać. Twoich danych spoza tej listy nic nie zmieni, a wszystko możesz potem dalej poprawiać."
          : "Porównanie Twoich danych z zestawem z pluginu. Zaznacz, które wpisy wziąć z zestawu.",
      ),
      h("div", { className: "ad-pk-sum" }, ...chips),
      choices.length > 0 &&
        h(
          "section",
          { className: "popup-section popup-stack ad-pk-sec" },
          h("div", { className: "ad-pk-head" }, h("span", null, `Masz własną wersję (${choices.length})`)),
          h("div", { className: "ad-pk-hint" }, "Te wpisy zmieniłeś sam, a zestaw ma inne. Domyślnie zostaje Twoja wersja."),
          ...choices.map(choiceRow),
        ),
      ...groups.map(({ g, list }) => {
        const all = list.every((c: PackChange) => take[c.id]);
        return h(
          "section",
          { key: g, className: "popup-section popup-stack ad-pk-sec" },
          h(
            "div",
            { className: "ad-pk-head" },
            h("span", null, `${GROUP_LABELS[g]} (${list.length})`),
            list.length > 1 &&
              h(
                "button",
                { type: "button", className: "ad-pk-all", onClick: () => set(list.map((c: PackChange) => c.id), !all) },
                all ? "Odznacz wszystkie" : "Zaznacz wszystkie",
              ),
          ),
          ...list.map(safeRow),
        );
      }),
      h(
        "div",
        { className: "ad-pk-foot" },
        h(Button, { onClick: apply, disabled: !picked.length }, picked.length ? `Wczytaj zaznaczone (${picked.length})` : "Wczytaj zaznaczone"),
        review.mode === "update"
          ? h(Button, { variant: "ghost", onClick: skip, title: "Nic nie zmieniaj; ten zestaw nie pokaże się więcej" }, "Zostaw wszystko po mojemu")
          : h(Button, { variant: "ghost", onClick: () => store.close() }, "Zamknij bez zmian"),
        review.mode === "update" && h(Button, { variant: "ghost", onClick: () => store.later(), title: "Okno pokaże się przy następnym uruchomieniu" }, "Później"),
      ),
    );
  }

  return h(PackForm);
}
