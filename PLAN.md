# Plan: Jobb-huskeliste, versjon 1

## Context
Du glemmer oppgaver og materiell som kommer muntlig eller på ark. Versjon 1 skal være en enkel PWA (nettside som kan installeres på hjemskjermen og virker uten nett) der du raskt (under 5 sek) legger inn jobber, oppgaver og materiell. Mappen inneholder bare `CLAUDE.md` nå. Python og git er installert, Node er ikke det, så vi bruker Python som lokal testserver.

---

## 1. Filene appen trenger

```
jobb-huskeliste/
├── index.html            Skjelettet: alle skjermene ligger her
├── style.css             Utseende: farger, lister, lyst/mørkt tema
├── app.js                Logikken: hva som skjer når du trykker
├── data.js               Lagring: lese og skrive data på telefonen
├── manifest.webmanifest  Navn og ikon, gjør appen installerbar
├── sw.js                 "Service worker": lagrer appen så den virker uten nett
└── icons/
    ├── icon-192.png
    └── icon-512.png
```

Forklaring:
- **HTML** bestemmer *hva* som finnes (knapper, lister).
- **CSS** bestemmer *hvordan det ser ut*.
- **JavaScript** bestemmer *hva som skjer* (lagre, huke av, sveipe).
- Vi deler JavaScript i to: `data.js` (bare lagring) og `app.js` (alt annet). Da er det lettere å finne feil.

---

## 2. Hvordan dataene er bygd opp

All tekstdata lagres i **localStorage** (en liten "skuff" i nettleseren på telefonen) som én liste med jobber. Bilder er for store til localStorage, så de lagres i **IndexedDB** (en større skuff) og jobben husker bare bilde-ID-en.

```js
{
  jobber: [
    {
      id: "j1",
      navn: "Fru Hansen",
      adresse: "Storgata 5",          // valgfritt
      bildeId: null,                  // valgfritt, peker til bilde i IndexedDB
      ferdig: false,                  // true = flyttet til Fullført
      opprettet: 1734200000000,       // tidspunkt (millisekunder)
      oppgaver: [
        {
          id: "o1",
          tekst: "Mål opp kabellengde til elbillader",
          notat: "kabellengde 18 m",  // valgfritt
          omrade: "",                 // valgfritt, f.eks. "Slusa"
          gjort: false
        }
      ],
      materiell: [
        { id: "m1", navn: "Overspenningsvern", antall: 1, enhet: "stk" }
      ]
    }
  ]
}
```

Viktige valg:
- **Område er bare et tekstfelt på oppgaven**, ikke en egen ting. Enkelt. I prosjekt-jobber grupperes oppgavene under områdeoverskrifter, og appen foreslår områder du allerede har skrevet.
- **Materiell hører til en jobb.** Den samlede materiallisten *lagres ikke*, den *regnes ut* hver gang: appen går gjennom alle jobber der `ferdig: false` og legger sammen like linjer (samme navn + enhet). Eksempel: 10 m kabel på jobb A + 25 m på jobb B = 35 m kabel.
- Hver ting får en `id` så appen vet hvilken du trykker på.

---

## 3. Skjermene

1. **Jobber** (startskjerm): liste over aktive jobber, antall oppgaver igjen på hver. + nederst = ny jobb.
2. **Jobb**: to faner, *Oppgaver* og *Materiell*. + nederst = ny oppgave/materiell. Sveip oppgave = huk av. Knapp "Marker jobb ferdig".
3. **Materiell (samlet)**: alt du trenger for alle aktive jobber.
4. **Fullført**: ferdige jobber (kan åpnes eller gjenopprettes).

Bunnmeny med: Jobber · Materiell · Fullført.

**5-sekunders-regelen:** + åpner et tekstfelt nederst med tastaturet klart. Skriv, trykk Enter, lagret, og feltet står åpent for neste oppgave. Notat og område legges til etterpå ved å trykke på oppgaven.

---

## 4. Rekkefølgen vi bygger i

Hvert steg: bygg → test i nettleser → git-commit.

| Steg | Hva | Test |
|---|---|---|
| 0 | `git init`, lag tomme filer | Mappen er et git-repo |
| 1 | **Design med fake data**: Jobber-skjermen og Jobb-skjermen i HTML/CSS, ingen logikk. Lyst tema, oransje aksent, 48 px rader | Ser riktig ut på PC og i mobilvisning (F12 → mobilikon) |
| 2 | Lyst tema som valg (mørkt er standard) + temaknapp som huskes | Bytt tema, alt lesbart |
| 3 | `data.js`: lagre/lese jobber i localStorage | Lag jobb, last siden på nytt, jobben er der |
| 4 | Ny jobb + jobbliste med ekte data | Lag 3 jobber raskt |
| 5 | Oppgaver: legg til raskt, huk av med trykk | Ta tiden: under 5 sek per oppgave |
| 6 | Notat og område på oppgave, gruppering etter område | Prosjekt-jobb med "Slusa" og "Kontor 104" |
| 7 | Sveip for å fullføre oppgave | Test på telefon |
| 8 | Materiell per jobb (navn, antall, enhet) | Legg inn kabel og vern |
| 9 | Samlet materialliste | To jobber med kabel → summen stemmer |
| 10 | Marker jobb ferdig + Fullført-skjerm | Jobben flyttes, materiell forsvinner fra samlet liste |
| 11 | Bilde av arket (kamera, krympes før lagring, IndexedDB) | Ta bilde, last på nytt, bildet er der |
| 12 | PWA: manifest, ikoner, service worker | Skru av nett, appen virker fortsatt |
| 13 | Publiser på GitHub Pages, installer på telefonen | Åpne på telefon, "Legg til på hjemskjerm" |

Steg 1 kommer først fordi CLAUDE.md sier at designet skal sitte før funksjonene bygges.

---

## 5. Slik tester du (verifisering)

- Start lokal server i prosjektmappen: `python -m http.server 8000`, åpne `http://localhost:8000`.
- Mobilvisning på PC: F12 → ikon for telefon (Ctrl+Shift+M).
- Teste på ekte telefon før publisering: samme Wi-Fi, åpne `http://<PC-ens-IP>:8000` (sveip og kamera bør testes på telefon).
- Uten nett (steg 12): F12 → Application/Network → "Offline", last på nytt.
- Etter hvert steg: `git add .` og `git commit -m "Steg X: ..."`.

## 6. Modell
Planlegging (dette) med Opus. Steg 1–13 kan bygges med Sonnet; bytt til Opus hvis noe står fast (f.eks. sveip eller service worker).
