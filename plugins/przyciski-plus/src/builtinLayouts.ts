import { sanitizeConfig, type Config } from "./model";

/*
 * Wbudowane układy: tylko do odczytu (pierwsza zmiana tworzy własną kopię), więc
 * aktualizacja pluginu może je zmieniać. Id przycisków są stałe, żeby kopia
 * zachowała te same id (otwarty formularz przycisku działa dalej po skopiowaniu).
 *
 * „Aliasy klienta”: aliasy wbudowane w klienta plus kilka komend gry, ułożone przez gracza
 * (eksport z okna Przyciski+). Prawy górny róg okna gry, pionowo, okienka z lewej.
 */

export interface LayoutDef {
  id: string;
  name: string;
  config: Config;
}

export const CLIENT_LAYOUT_ID = "wbudowany:aliasy-klienta";
export const EMPTY_LAYOUT_ID = "wbudowany:pusty";

const clientConfig: Config = sanitizeConfig({
  settings: {
  "mode": "game",
  "anchor": 9,
  "offX": 8,
  "offXUnit": "px",
  "offY": 0,
  "offYUnit": "px",
  "orientation": "vertical",
  "maxUnit": "%",
  "maxSize": 63,
  "gap": 4,
  "buttonColor": "",
  "popupSide": "left"
},
  buttons: [
  {
    "id": "my1m77cmlyh7m5",
    "label": "Postać",
    "kind": "category",
    "command": "",
    "categoryId": "my1m7cx4nvmev6",
    "color": "",
    "textTone": ""
  },
  {
    "id": "ak-walka-btn",
    "label": "Walka",
    "kind": "category",
    "command": "",
    "categoryId": "ak-walka",
    "color": "theme:blood",
    "textTone": ""
  },
  {
    "id": "ak-ruch-btn",
    "label": "Ruch",
    "kind": "category",
    "command": "",
    "categoryId": "ak-ruch",
    "color": "theme:steel",
    "textTone": ""
  },
  {
    "id": "ak-ekwipunek-btn",
    "label": "Ekwipunek",
    "kind": "category",
    "command": "",
    "categoryId": "ak-ekwipunek",
    "color": "theme:amber",
    "textTone": ""
  },
  {
    "id": "ak-ziola-btn",
    "label": "Zioła",
    "kind": "category",
    "command": "",
    "categoryId": "ak-ziola",
    "color": "theme:moss",
    "textTone": ""
  },
  {
    "id": "ak-druzyna-btn",
    "label": "Drużyna",
    "kind": "category",
    "command": "",
    "categoryId": "ak-druzyna",
    "color": "theme:mana",
    "textTone": ""
  },
  {
    "id": "ak-okna-btn",
    "label": "Okna",
    "kind": "category",
    "command": "",
    "categoryId": "ak-okna",
    "color": "theme:slate",
    "textTone": ""
  },
  {
    "id": "ak-loot",
    "label": "Loot",
    "kind": "command",
    "command": "/loot",
    "categoryId": "",
    "color": "theme:rust",
    "textTone": ""
  },
  {
    "id": "my1lrmhb5ahrq1",
    "label": "Ustawienia",
    "kind": "category",
    "command": "",
    "categoryId": "my1ls14vwlmby2",
    "color": "",
    "textTone": ""
  }
],
  categories: [
  {
    "id": "ak-walka",
    "title": "Walka",
    "sections": [
      {
        "id": "ak-walka-s1",
        "title": "Atak",
        "buttons": [
          {
            "id": "ak-walka-wrogowie-druzyny",
            "label": "Wrogowie drużyny",
            "command": "/z_all",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-walka-nastepny-z-kolejki",
            "label": "Następny z kolejki",
            "command": "/nn",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-walka-czysc-kolejke",
            "label": "Czyść kolejkę",
            "command": "/cq",
            "color": "",
            "textTone": ""
          },
          {
            "id": "my1n5lvwn2yqqi",
            "label": "Przestań walczyć",
            "command": "przestan walczyc",
            "color": "",
            "textTone": ""
          }
        ]
      },
      {
        "id": "ak-walka-s2",
        "title": "Obrona",
        "buttons": [
          {
            "id": "ak-walka-zaslon",
            "label": "Zasłoń cel obrony",
            "command": "/zas",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-walka-puszczaj-zaslone",
            "label": "Puszczaj zasłony",
            "command": "/puszczaj",
            "color": "",
            "textTone": ""
          },
          {
            "id": "my1mqkh2alwl8e",
            "label": "Zasłony - okno",
            "command": "/zaslony",
            "color": "",
            "textTone": ""
          }
        ]
      },
      {
        "id": "ak-walka-s3",
        "title": "Rozkazy",
        "buttons": [
          {
            "id": "ak-walka-tryb-ataku",
            "label": "Tryb ataku",
            "command": "/awr",
            "color": "",
            "textTone": ""
          }
        ]
      },
      {
        "id": "my1moj4wcxvm0d",
        "title": "Przeciwnicy",
        "buttons": [
          {
            "id": "ak-walka-odpornosci",
            "label": "Odporności",
            "command": "/odpornosci",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-walka-wrogowie-na-bindach",
            "label": "Wrogowie na bindach",
            "command": "/nabindach",
            "color": "",
            "textTone": ""
          },
          {
            "id": "my1ms5v02jyxxg",
            "label": "Porównaj się ze wszystkimi",
            "command": "/por",
            "color": "",
            "textTone": ""
          }
        ]
      },
      {
        "id": "ak-walka-s4",
        "title": "Inne",
        "buttons": [
          {
            "id": "ak-walka-okno-walki",
            "label": "Okno walki",
            "command": "/walkaw",
            "color": "",
            "textTone": ""
          }
        ]
      }
    ]
  },
  {
    "id": "ak-ruch",
    "title": "Ruch",
    "sections": [
      {
        "id": "ak-ruch-s2",
        "title": "Mapa",
        "buttons": [
          {
            "id": "ak-ruch-cofnij-pozycje",
            "label": "Cofnij pozycję",
            "command": "/cofnij",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-ruch-odswiez-pozycje",
            "label": "Odśwież pozycję",
            "command": "/zlok",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-ruch-info-o-lokacji",
            "label": "Info o lokacji",
            "command": "/info",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-ruch-okno-walkera",
            "label": "Okno walkera",
            "command": "/walkerw",
            "color": "",
            "textTone": ""
          }
        ]
      },
      {
        "id": "ak-ruch-s3",
        "title": "Pojazd",
        "buttons": [
          {
            "id": "ak-ruch-tryb-wozu",
            "label": "Tryb wozu",
            "command": "/woz",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-ruch-okno-wozow",
            "label": "Okno wozów",
            "command": "/wozw",
            "color": "",
            "textTone": ""
          }
        ]
      },
      {
        "id": "my1n8dyhmn254j",
        "title": "Info",
        "buttons": [
          {
            "id": "ak-ruch-roza-wiatrow",
            "label": "Róża wiatrów on/off",
            "command": "/roza",
            "color": "",
            "textTone": ""
          }
        ]
      }
    ]
  },
  {
    "id": "ak-ekwipunek",
    "title": "Ekwipunek",
    "sections": [
      {
        "id": "ak-ekwipunek-s1",
        "title": "Monety i paczki",
        "buttons": [
          {
            "id": "ak-ekwipunek-wyjmij-monety",
            "label": "Wyjmij monety",
            "command": "/wem",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-ekwipunek-wloz-monety",
            "label": "Włóż monety",
            "command": "/wlm",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-ekwipunek-wyjmij-paczke",
            "label": "Wyjmij paczkę",
            "command": "/wep",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-ekwipunek-wloz-paczke",
            "label": "Włóż paczkę",
            "command": "/wlp",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-postep-paczki",
            "label": "Paczki",
            "command": "/paczki",
            "color": "",
            "textTone": ""
          }
        ]
      },
      {
        "id": "ak-ekwipunek-s2",
        "title": "Sprzęt",
        "buttons": [
          {
            "id": "ak-ekwipunek-dobadz",
            "label": "Dobądź",
            "command": "/dob",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-ekwipunek-opusc",
            "label": "Opuść",
            "command": "/op",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-ekwipunek-ocen-sprzet",
            "label": "Oceń sprzęt",
            "command": "/ocen",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-ekwipunek-ocen-ubrania",
            "label": "Oceń ubrania",
            "command": "/ubrania",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-ekwipunek-napraw",
            "label": "Napraw",
            "command": "/napraw",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-ekwipunek-napraw-ubrania",
            "label": "Napraw ubrania",
            "command": "/napraw_ubrania",
            "color": "",
            "textTone": ""
          }
        ]
      },
      {
        "id": "ak-ekwipunek-s3",
        "title": "Ciała",
        "buttons": [
          {
            "id": "ak-ekwipunek-wycinaj",
            "label": "Wycinaj",
            "command": "/wyc",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-ekwipunek-wyrywaj",
            "label": "Wyrywaj",
            "command": "/wyr",
            "color": "",
            "textTone": ""
          }
        ]
      },
      {
        "id": "my1nfox3k7we4k",
        "title": "Lampa",
        "buttons": [
          {
            "id": "ak-ekwipunek-zapal-lampe",
            "label": "Zapal lampę",
            "command": "/zap",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-ekwipunek-zgas-lampe",
            "label": "Zgaś lampę",
            "command": "/zg",
            "color": "",
            "textTone": ""
          }
        ]
      },
      {
        "id": "ak-ekwipunek-s4",
        "title": "Inne",
        "buttons": [
          {
            "id": "ak-ekwipunek-depozyt",
            "label": "Depozyt",
            "command": "/depozyt",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-ekwipunek-okno-depozytow",
            "label": "Okno depozytów",
            "command": "/depozytyw",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-ekwipunek-przejrzyj-skrzynie",
            "label": "Przejrzyj skrzynie",
            "command": "/przejrzyj",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-ekwipunek-wartosc-kamieni",
            "label": "Wartość kamieni",
            "command": "/ocenkamienie",
            "color": "",
            "textTone": ""
          }
        ]
      }
    ]
  },
  {
    "id": "ak-ziola",
    "title": "Zioła",
    "sections": [
      {
        "id": "my1nhw1d92gagl",
        "title": "Zażyj zioła",
        "buttons": [
          {
            "id": "ak-ziola-na-zmeczenie",
            "label": "Na zmęczenie",
            "command": "/zapl zme",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-ziola-na-kondycje",
            "label": "Na kondycję",
            "command": "/zapl kon",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-ziola-na-mane",
            "label": "Na manę",
            "command": "/zapl man",
            "color": "",
            "textTone": ""
          }
        ]
      },
      {
        "id": "ak-ziola-s1",
        "title": "Kolejki",
        "buttons": [
          {
            "id": "ak-ziola-okno-kolejek",
            "label": "Okno kolejek",
            "command": "/zapl",
            "color": "",
            "textTone": ""
          }
        ]
      },
      {
        "id": "ak-ziola-s2",
        "title": "Zapas",
        "buttons": [
          {
            "id": "ak-ziola-okno-ziol",
            "label": "Okno ziół",
            "command": "/ziola",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-ziola-policz-ziola",
            "label": "Policz zioła",
            "command": "/ziola_buduj",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-ziola-policz-woreczki",
            "label": "Policz woreczki",
            "command": "/woreczki_buduj",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-ziola-spakuj-luzne",
            "label": "Spakuj luźne",
            "command": "/ziola_spakuj",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-ziola-leczenie",
            "label": "Leczenie",
            "command": "/leczenie",
            "color": "",
            "textTone": ""
          }
        ]
      }
    ]
  },
  {
    "id": "ak-druzyna",
    "title": "Drużyna",
    "sections": [
      {
        "id": "ak-druzyna-s1",
        "title": "",
        "buttons": [
          {
            "id": "ak-druzyna-aktywnosc",
            "label": "Aktywność",
            "command": "/ostatnio",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-druzyna-kondycje-wszystkich",
            "label": "Kondycje wszystkich",
            "command": "/hp wszystkich",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-druzyna-kondycje-wrogow",
            "label": "Kondycje wrogów",
            "command": "/hp wroga",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-druzyna-zapros-przedstawionych",
            "label": "Zaproś przedstawionych",
            "command": "/zap 0",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-druzyna-bilety-dla-druzyny",
            "label": "Bilety dla drużyny",
            "command": "/bilety",
            "color": "",
            "textTone": ""
          }
        ]
      }
    ]
  },
  {
    "id": "ak-okna",
    "title": "Okna",
    "sections": [
      {
        "id": "my1ltaxjf526c4",
        "title": "Poczta",
        "buttons": [
          {
            "id": "ak-okna-poczta",
            "label": "Poczta",
            "command": "/poczta",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-okna-napisz-list",
            "label": "Napisz list",
            "command": "/list",
            "color": "",
            "textTone": ""
          }
        ]
      },
      {
        "id": "my1m4xpji8q3c2",
        "title": "Czynności",
        "buttons": [
          {
            "id": "ak-okna-wedka",
            "label": "Wędka",
            "command": "/wedka",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-okna-zlecenia",
            "label": "Zlecenia",
            "command": "/zlecenia",
            "color": "",
            "textTone": ""
          }
        ]
      },
      {
        "id": "ak-okna-s1",
        "title": "Inne",
        "buttons": [
          {
            "id": "ak-okna-czat",
            "label": "Czat",
            "command": "/chat",
            "color": "",
            "textTone": ""
          },
          {
            "id": "my1m014wb0tqa1",
            "label": "Czat - okno",
            "command": "/chatw",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-okna-czas",
            "label": "Czas - okno",
            "command": "/czas",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-okna-kalendarz-slonca",
            "label": "Kalendarz słońca",
            "command": "/slonce",
            "color": "",
            "textTone": ""
          }
        ]
      }
    ]
  },
  {
    "id": "my1ls14vwlmby2",
    "title": "Ustawienia",
    "sections": [
      {
        "id": "my1ls14v41e0q3",
        "title": "",
        "buttons": [
          {
            "id": "ak-okna-dzwiek-wl-wyl",
            "label": "Dźwięk wł./wył.",
            "command": "/sounds",
            "color": "",
            "textTone": ""
          }
        ]
      }
    ]
  },
  {
    "id": "my1m7cx4nvmev6",
    "title": "Postać",
    "sections": [
      {
        "id": "my1m7cx49a8kq7",
        "title": "Info",
        "buttons": [
          {
            "id": "ak-postep-cechy",
            "label": "Cechy",
            "command": "/cechyw",
            "color": "",
            "textTone": ""
          },
          {
            "id": "my1mf5cx01a5ia",
            "label": "Odporności",
            "command": "odpornosci",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-postep-staz",
            "label": "Staż",
            "command": "/staz",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-postep-wiedza",
            "label": "Wiedza",
            "command": "/wiedza",
            "color": "",
            "textTone": ""
          },
          {
            "id": "my1o6tr7jcf0os",
            "label": "Biblioteki",
            "command": "/biblioteki",
            "color": "",
            "textTone": ""
          }
        ]
      },
      {
        "id": "my1mcd9p62udy9",
        "title": "Postępy",
        "buttons": [
          {
            "id": "ak-postep-postepy",
            "label": "Postępy",
            "command": "/postepyw",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-postep-postepy-wszystkie",
            "label": "Postępy (wszystkie)",
            "command": "/postepy2w",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-postep-zabici",
            "label": "Zabici",
            "command": "/zabiciw",
            "color": "",
            "textTone": ""
          },
          {
            "id": "ak-postep-zabici-wszystkie",
            "label": "Zabici (wszystkie)",
            "command": "/zabici2w",
            "color": "",
            "textTone": ""
          }
        ]
      },
      {
        "id": "my1mggophe7jib",
        "title": "Ekwipunek",
        "buttons": [
          {
            "id": "my1mh23hogb2ic",
            "label": "Ekwipunek",
            "command": "/ekwipunek",
            "color": "",
            "textTone": ""
          },
          {
            "id": "my1nzs4gd0io1p",
            "label": "Zbroja",
            "command": "/zbroja",
            "color": "",
            "textTone": ""
          },
          {
            "id": "my1o1y5vmnht3q",
            "label": "Pojemniki - konfiguracja",
            "command": "/pojemnik",
            "color": "",
            "textTone": ""
          },
          {
            "id": "my1o2k9wy9848r",
            "label": "Pojemniki - aktualne ustawienia",
            "command": "/pojemniki",
            "color": "",
            "textTone": ""
          }
        ]
      },
      {
        "id": "my1njy9q0ml06n",
        "title": "Imiona",
        "buttons": [
          {
            "id": "ak-druzyna-przedstawieni",
            "label": "Przedstawieni",
            "command": "/przedstawieni",
            "color": "",
            "textTone": ""
          },
          {
            "id": "my1nkahzhx67ko",
            "label": "Zapamiętani",
            "command": "zapamietani",
            "color": "",
            "textTone": ""
          }
        ]
      }
    ]
  }
],
});

export const BUILTIN_LAYOUTS: LayoutDef[] = [
  { id: CLIENT_LAYOUT_ID, name: "Aliasy klienta", config: clientConfig },
  { id: EMPTY_LAYOUT_ID, name: "Pusty", config: sanitizeConfig({}) },
];
