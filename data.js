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

// Slett én jobb for godt.
function slettJobb(id) {
  const data = lesData();
  data.jobber = data.jobber.filter(function (jobb) { return jobb.id !== id; });
  lagreData(data);
}

// En jobb er et prosjekt hvis minst én oppgave har et område.
function erProsjekt(jobb) {
  return jobb.oppgaver.some(function (oppgave) { return oppgave.omrade; });
}
