// ===== Lagring av data =====
// Alt om jobber lagres i telefonens localStorage som tekst (JSON).
// Resten av appen bruker bare funksjonene her, og rører aldri localStorage direkte.
// Da er det bare denne filen som må endres hvis lagringen endres senere.

const LAGRINGSNOKKEL = "jobb-huskeliste";
const ANTALL_FARGER = 5; // jf-1 til jf-5 i style.css

// Les alle data. Finnes ingenting ennå, får vi en tom start.
function lesData() {
  const tekst = localStorage.getItem(LAGRINGSNOKKEL);
  if (!tekst) {
    return { versjon: 1, jobber: [] };
  }
  try {
    return JSON.parse(tekst);
  } catch (feil) {
    // Ødelagte data: ikke krasj, men si fra i konsollen.
    console.error("Kunne ikke lese lagrede data:", feil);
    return { versjon: 1, jobber: [] };
  }
}

// Skriv alle data tilbake.
function lagreData(data) {
  localStorage.setItem(LAGRINGSNOKKEL, JSON.stringify(data));
}

// Lag en unik id, f.eks. "lx3k9a-4f2c".
function lagId() {
  return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
}

// ----- Jobber -----

// Lag en ny jobb og lagre den. Returnerer jobben.
function lagJobb(navn, adresse) {
  const data = lesData();
  const jobb = {
    id: lagId(),
    navn: navn.trim(),
    adresse: (adresse || "").trim(),          // valgfritt
    bildeId: null,                            // valgfritt, kommer i steg 11
    farge: (data.jobber.length % ANTALL_FARGER) + 1, // blå, lilla, rav, grønn, rosa, så på nytt
    ferdig: false,
    opprettet: Date.now(),
    oppgaver: [],
    materiell: []
  };
  data.jobber.push(jobb);
  lagreData(data);
  return jobb;
}

// Alle jobber, også ferdige.
function alleJobber() {
  return lesData().jobber;
}

// Bare jobber som ikke er ferdige.
function aktiveJobber() {
  return alleJobber().filter(function (jobb) { return !jobb.ferdig; });
}

// Finn én jobb med id. Gir undefined hvis den ikke finnes.
function finnJobb(id) {
  return alleJobber().find(function (jobb) { return jobb.id === id; });
}

// Endre en jobb: send inn id og en funksjon som gjør endringen.
// Eksempel: endreJobb(id, function (jobb) { jobb.navn = "Nytt navn"; });
function endreJobb(id, endring) {
  const data = lesData();
  const jobb = data.jobber.find(function (j) { return j.id === id; });
  if (!jobb) return undefined;
  endring(jobb);
  lagreData(data);
  return jobb;
}

// Marker jobben som ferdig (flyttes til Fullført) eller tilbake til aktiv.
function settJobbFerdig(id, ferdig) {
  endreJobb(id, function (jobb) {
    jobb.ferdig = ferdig;
    jobb.ferdigDato = ferdig ? Date.now() : null;
  });
}

// Slett én jobb for godt (også bildet av arket).
function slettJobb(id) {
  const jobb = finnJobb(id);
  if (jobb && jobb.bildeId) slettBilde(jobb.bildeId);
  const data = lesData();
  data.jobber = data.jobber.filter(function (jobb) { return jobb.id !== id; });
  lagreData(data);
}

// ----- Oppgaver -----

// Legg til en oppgave nederst i jobben. Returnerer oppgaven.
function lagOppgave(jobbId, tekst, omrade) {
  const oppgave = {
    id: lagId(),
    tekst: tekst.trim(),
    notat: "",                                  // valgfritt
    omrade: ryddOmrade(finnJobb(jobbId), omrade), // valgfritt, f.eks. "Slusa"
    gjort: false
  };
  endreJobb(jobbId, function (jobb) { jobb.oppgaver.push(oppgave); });
  return oppgave;
}

// Endre tekst, notat og område på en oppgave.
function endreOppgave(jobbId, oppgaveId, tekst, notat, omrade) {
  const ryddet = ryddOmrade(finnJobb(jobbId), omrade);
  endreJobb(jobbId, function (jobb) {
    const oppgave = jobb.oppgaver.find(function (o) { return o.id === oppgaveId; });
    if (!oppgave) return;
    oppgave.tekst = tekst.trim() || oppgave.tekst;
    oppgave.notat = notat.trim();
    oppgave.omrade = ryddet;
  });
}

function slettOppgave(jobbId, oppgaveId) {
  endreJobb(jobbId, function (jobb) {
    jobb.oppgaver = jobb.oppgaver.filter(function (o) { return o.id !== oppgaveId; });
  });
}

// ----- Materiell -----

// Legg til materiell. Finnes samme navn og enhet fra før i jobben, legges antallet til
// (10 m kabel + 5 m kabel = 15 m kabel) i stedet for å lage en ny linje.
function lagMateriell(jobbId, navn, antall, enhet) {
  navn = navn.trim();
  endreJobb(jobbId, function (jobb) {
    const finnes = jobb.materiell.find(function (m) {
      return m.navn.toLowerCase() === navn.toLowerCase() && m.enhet === enhet;
    });
    if (finnes) {
      finnes.antall = rundAv(finnes.antall + antall);
    } else {
      jobb.materiell.push({ id: lagId(), navn: navn, antall: antall, enhet: enhet });
    }
  });
}

function endreMateriell(jobbId, materiellId, navn, antall, enhet) {
  endreJobb(jobbId, function (jobb) {
    const m = jobb.materiell.find(function (m) { return m.id === materiellId; });
    if (!m) return;
    m.navn = navn.trim() || m.navn;
    m.antall = antall;
    m.enhet = enhet;
  });
}

function slettMateriell(jobbId, materiellId) {
  endreJobb(jobbId, function (jobb) {
    jobb.materiell = jobb.materiell.filter(function (m) { return m.id !== materiellId; });
  });
}

// Samlet materialliste: alle aktive jobber lagt sammen.
// Like linjer (samme navn og enhet) blir én linje med summen.
// Hver linje husker hvilke jobber den kommer fra.
function samletMateriell() {
  const linjer = [];
  aktiveJobber().forEach(function (jobb) {
    jobb.materiell.forEach(function (m) {
      const nokkel = encodeURIComponent(m.navn.toLowerCase() + "|" + m.enhet);  // trygg som id
      let linje = linjer.find(function (l) { return l.id === nokkel; });
      if (!linje) {
        linje = { id: nokkel, navn: m.navn, enhet: m.enhet, antall: 0, fra: [] };
        linjer.push(linje);
      }
      linje.antall = rundAv(linje.antall + m.antall);
      linje.fra.push({ jobb: jobb, antall: m.antall });
    });
  });
  // Alfabetisk, så det er lett å finne i bilen eller på lageret
  return linjer.sort(function (a, b) { return a.navn.localeCompare(b.navn, "nb"); });
}

// Unngå tall som 0.30000000000000004
function rundAv(tall) {
  return Math.round(tall * 100) / 100;
}

// ----- Bilder av arket -----
// Bilder er for store for localStorage, så de ligger i IndexedDB (en større lagringsplass
// i nettleseren). Jobben husker bare bildets id i feltet bildeId.

function apneBildeDb() {
  return new Promise(function (ok, feil) {
    const foresporsel = indexedDB.open("jobb-huskeliste-bilder", 1);
    foresporsel.onupgradeneeded = function () { foresporsel.result.createObjectStore("bilder"); };
    foresporsel.onsuccess = function () { ok(foresporsel.result); };
    foresporsel.onerror = function () { feil(foresporsel.error); };
  });
}

// Kjør én operasjon mot bildelageret og vent til den er ferdig
async function bildeOperasjon(modus, gjor) {
  const db = await apneBildeDb();
  return new Promise(function (ok, feil) {
    const tx = db.transaction("bilder", modus);
    const foresporsel = gjor(tx.objectStore("bilder"));
    tx.oncomplete = function () { ok(foresporsel && foresporsel.result); };
    tx.onerror = function () { feil(tx.error); };
  });
}

// Lagre et bilde. Returnerer id-en.
async function lagreBilde(blob) {
  const id = lagId();
  await bildeOperasjon("readwrite", function (lager) { return lager.put(blob, id); });
  return id;
}

function hentBilde(id) {
  return bildeOperasjon("readonly", function (lager) { return lager.get(id); });
}

function slettBilde(id) {
  return bildeOperasjon("readwrite", function (lager) { return lager.delete(id); });
}

// ----- Områder -----

// Alle områder i en jobb, i den rekkefølgen de først ble brukt.
function omraderIJobb(jobb) {
  const omrader = [];
  jobb.oppgaver.forEach(function (o) {
    if (o.omrade && omrader.indexOf(o.omrade) === -1) omrader.push(o.omrade);
  });
  return omrader;
}

// "slusa" blir "Slusa" hvis Slusa finnes fra før, ellers stor forbokstav.
// Da blir det ikke to grupper fordi man skrev litt forskjellig.
function ryddOmrade(jobb, omrade) {
  const tekst = (omrade || "").trim();
  if (!tekst) return "";
  const finnes = omraderIJobb(jobb).find(function (o) { return o.toLowerCase() === tekst.toLowerCase(); });
  return finnes || tekst.charAt(0).toUpperCase() + tekst.slice(1);
}

// Huk av eller fjern haken.
function settOppgaveGjort(jobbId, oppgaveId, gjort) {
  endreJobb(jobbId, function (jobb) {
    const oppgave = jobb.oppgaver.find(function (o) { return o.id === oppgaveId; });
    if (oppgave) oppgave.gjort = gjort;
  });
}

// En jobb er et prosjekt hvis minst én oppgave har et område.
function erProsjekt(jobb) {
  return jobb.oppgaver.some(function (oppgave) { return oppgave.omrade; });
}
