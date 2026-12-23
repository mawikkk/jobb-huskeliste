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
    const data = JSON.parse(tekst);
    data.jobber.forEach(klargjorJobb);
    return data;
  } catch (feil) {
    // Ødelagte data: ikke krasj, men si fra i konsollen.
    console.error("Kunne ikke lese lagrede data:", feil);
    return { versjon: 1, jobber: [] };
  }
}

// Jobber laget i en eldre versjon av appen mangler nyere felter. Fyll dem ut.
function klargjorJobb(jobb) {
  if (!jobb.bilder) jobb.bilder = jobb.bildeId ? [jobb.bildeId] : [];  // før: ett bilde av arket
  delete jobb.bildeId;
  if (!jobb.notat) jobb.notat = "";
  if (!jobb.foldet) jobb.foldet = [];   // områder som er foldet sammen
  // Før ble typen gjettet ut fra om jobben hadde områder. Gamle jobber beholder den typen.
  if (jobb.type !== "service" && jobb.type !== "prosjekt") {
    jobb.type = jobb.oppgaver.some(function (o) { return o.omrade; }) ? "prosjekt" : "service";
  }
  jobb.oppgaver.forEach(function (o) { if (!o.materiell) o.materiell = []; });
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
function lagJobb(navn, adresse, type) {
  const data = lesData();
  const jobb = {
    id: lagId(),
    navn: navn.trim(),
    adresse: (adresse || "").trim(),          // valgfritt
    type: type || "service",                  // "service" eller "prosjekt"
    notat: "",                                // valgfritt, kan ha flere linjer
    bilder: [],                               // id-ene til bildene, selve bildene ligger i IndexedDB
    farge: (data.jobber.length % ANTALL_FARGER) + 1, // blå, lilla, rav, grønn, rosa, så på nytt
    ferdig: false,
    opprettet: Date.now(),
    foldet: [],                               // navn på områder som er foldet sammen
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

// Slett én jobb. Returnerer en funksjon som angrer.
// Bildene ryddes bort av ryddBilder() neste gang appen starter.
function slettJobb(id) {
  const data = lesData();
  const plass = data.jobber.findIndex(function (jobb) { return jobb.id === id; });
  if (plass === -1) return function () {};
  const jobb = data.jobber.splice(plass, 1)[0];
  lagreData(data);
  return function angre() {
    const naa = lesData();
    naa.jobber.splice(plass, 0, jobb);
    lagreData(naa);
  };
}

// ----- Oppgaver -----

// Legg til en oppgave nederst i jobben. Returnerer oppgaven.
// felter = { tekst, notat, omrade, materiell }, bare tekst må være fylt ut
function lagOppgave(jobbId, felter) {
  const oppgave = {
    id: lagId(),
    tekst: felter.tekst.trim(),
    notat: felter.notat.trim(),
    omrade: ryddOmrade(finnJobb(jobbId), felter.omrade), // f.eks. "Slusa"
    materiell: felter.materiell,                         // liste med { id, navn, antall, enhet }
    gjort: false
  };
  endreJobb(jobbId, function (jobb) { jobb.oppgaver.push(oppgave); });
  settFoldet(jobbId, oppgave.omrade, false);   // så den nye oppgaven synes
  return oppgave;
}

function endreOppgave(jobbId, oppgaveId, felter) {
  const ryddet = ryddOmrade(finnJobb(jobbId), felter.omrade);
  endreJobb(jobbId, function (jobb) {
    const oppgave = jobb.oppgaver.find(function (o) { return o.id === oppgaveId; });
    if (!oppgave) return;
    oppgave.tekst = felter.tekst.trim() || oppgave.tekst;
    oppgave.notat = felter.notat.trim();
    if (oppgave.omrade !== ryddet) jobb.foldet = jobb.foldet.filter(function (o) { return o !== ryddet; });
    oppgave.omrade = ryddet;
    oppgave.materiell = felter.materiell;
  });
}

// Ta et element ut av en av jobbens lister. Returnerer en funksjon som setter det
// tilbake på samme plass (brukes av "Angre").
function taUt(jobbId, liste, erRett) {
  let element, plass = -1;
  endreJobb(jobbId, function (jobb) {
    plass = jobb[liste].findIndex(erRett);
    if (plass !== -1) element = jobb[liste].splice(plass, 1)[0];
  });
  return function angre() {
    if (plass !== -1) endreJobb(jobbId, function (jobb) { jobb[liste].splice(plass, 0, element); });
  };
}

function slettOppgave(jobbId, oppgaveId) {
  return taUt(jobbId, "oppgaver", function (o) { return o.id === oppgaveId; });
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
  return taUt(jobbId, "materiell", function (m) { return m.id === materiellId; });
}

// Gjør "10m kabel 3G2,5" om til { antall: 10, enhet: "m", navn: "kabel 3G2,5" }.
// "2 servicebryter" blir 2 stk, og uten tall blir det 1 stk.
// Tall som hører til navnet røres ikke: "3G2,5 kabel", "16A automat", "16 mm rør".
function tolkMateriell(tekst) {
  tekst = tekst.trim().replace(/\s+/g, " ");
  const enheter = { m: "m", meter: "m", stk: "stk", x: "stk", pk: "pk", pakke: "pk", pakker: "pk", rull: "rull", ruller: "rull" };
  let antall = 1, enhet = "stk", navn = tekst;

  const erMal = /^[\d.,]+ ?(mm2?|mm²|cm|a|v|w|kv|kw|ka|ma)( |$)/i.test(tekst);
  const treff = /^(\d+(?:[.,]\d+)?) ?(?:(meter|m|stk|x|pakker|pakke|pk|ruller|rull)\.?)? (.+)$/i.exec(tekst);
  if (treff && !erMal) {
    antall = rundAv(parseFloat(treff[1].replace(",", "."))) || 1;
    enhet = enheter[(treff[2] || "stk").toLowerCase()];
    navn = treff[3];
  }
  return { id: lagId(), navn: navn, antall: antall, enhet: enhet };
}

// Alt materiell i en jobb: jobbens eget først, så det som ligger på oppgavene.
// Linjer fra en oppgave får med seg oppgaven i feltet "oppgave".
function alleMateriell(jobb) {
  let linjer = jobb.materiell.slice();
  jobb.oppgaver.forEach(function (o) {
    linjer = linjer.concat(o.materiell.map(function (m) { return Object.assign({}, m, { oppgave: o }); }));
  });
  return linjer;
}

// Samlet materialliste: alle aktive jobber lagt sammen.
// Like linjer (samme navn og enhet) blir én linje med summen.
// Hver linje husker hvilke jobber den kommer fra.
function samletMateriell() {
  const linjer = [];
  aktiveJobber().forEach(function (jobb) {
    alleMateriell(jobb).forEach(function (m) {
      const nokkel = encodeURIComponent(m.navn.toLowerCase() + "|" + m.enhet);  // trygg som id
      let linje = linjer.find(function (l) { return l.id === nokkel; });
      if (!linje) {
        linje = { id: nokkel, navn: m.navn, enhet: m.enhet, antall: 0, fra: [] };
        linjer.push(linje);
      }
      linje.antall = rundAv(linje.antall + m.antall);
      const fra = linje.fra.find(function (f) { return f.jobb === jobb; });
      if (fra) fra.antall = rundAv(fra.antall + m.antall);
      else linje.fra.push({ jobb: jobb, antall: m.antall });
    });
  });
  // Alfabetisk, så det er lett å finne i bilen eller på lageret
  return linjer.sort(function (a, b) { return a.navn.localeCompare(b.navn, "nb"); });
}

// Unngå tall som 0.30000000000000004
function rundAv(tall) {
  return Math.round(tall * 100) / 100;
}

// ----- Bilder -----
// Bilder er for store for localStorage, så de ligger i IndexedDB (en større lagringsplass
// i nettleseren). Jobben husker bare bildenes id-er i lista "bilder".
// Hvert bilde lagres to ganger: stort (id) og som liten miniatyr (id + "-mini").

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
    tx.oncomplete = function () { db.close(); ok(foresporsel && foresporsel.result); };
    tx.onabort = function () { db.close(); feil(tx.error); };   // f.eks. fullt lager
  });
}

// Lagre et bilde og miniatyren. Returnerer id-en.
async function lagreBilde(blob, mini) {
  const id = lagId();
  await bildeOperasjon("readwrite", function (lager) {
    lager.put(mini, id + "-mini");
    return lager.put(blob, id);
  });
  return id;
}

function hentBilde(id) {
  return bildeOperasjon("readonly", function (lager) { return lager.get(id); });
}

// Miniatyren. Eldre bilder har ingen, da brukes det store.
async function hentMini(id) {
  return (await hentBilde(id + "-mini")) || hentBilde(id);
}

function leggTilBilde(jobbId, bildeId) {
  endreJobb(jobbId, function (jobb) { jobb.bilder.push(bildeId); });
}

// Ta bildet bort fra jobben. Selve bildefilen ryddes bort av ryddBilder().
function fjernBilde(jobbId, bildeId) {
  return taUt(jobbId, "bilder", function (id) { return id === bildeId; });
}

// Kjøres når appen starter: slett bildefiler som ingen jobb bruker lenger.
async function ryddBilder() {
  let jobber;
  try {
    // Leser direkte: er dataene borte eller ødelagt, skal INGEN bilder slettes
    jobber = JSON.parse(localStorage.getItem(LAGRINGSNOKKEL)).jobber;
    jobber.forEach(klargjorJobb);
  } catch (feil) { return; }

  const iBruk = new Set();
  jobber.forEach(function (jobb) {
    jobb.bilder.forEach(function (id) { iBruk.add(id); iBruk.add(id + "-mini"); });
  });
  const lagret = await bildeOperasjon("readonly", function (lager) { return lager.getAllKeys(); });
  const ubrukte = lagret.filter(function (id) { return !iBruk.has(id); });
  if (!ubrukte.length) return;
  await bildeOperasjon("readwrite", function (lager) {
    ubrukte.forEach(function (id) { lager.delete(id); });
  });
}

// ----- Backup -----
// Alt samles i én fil: jobbene som JSON, og bildene som tekst (data-URL).

function blobTilTekst(blob) {
  return new Promise(function (ok, feil) {
    const leser = new FileReader();
    leser.onload = function () { ok(leser.result); };
    leser.onerror = function () { feil(leser.error); };
    leser.readAsDataURL(blob);
  });
}

// Lag backupfilen. Den bygges i biter, så mange bilder ikke blir én enorm tekst i minnet.
async function lagBackup() {
  const jobber = alleJobber();
  const biter = ['{"app":"jobb-huskeliste","versjon":1,"laget":' + Date.now() + ',"jobber":' + JSON.stringify(jobber) + ',"bilder":{'];
  let forste = true;
  for (const jobb of jobber) {
    for (const id of jobb.bilder) {
      for (const nokkel of [id, id + "-mini"]) {
        const blob = await hentBilde(nokkel);
        if (!blob) continue;
        biter.push((forste ? "" : ",") + JSON.stringify(nokkel) + ":" + JSON.stringify(await blobTilTekst(blob)));
        forste = false;
      }
    }
  }
  biter.push("}}");
  return new Blob(biter, { type: "application/json" });
}

// Les en backupfil og sjekk at den er vår. Kaster feil hvis ikke.
function lesBackup(tekst) {
  const fil = JSON.parse(tekst);
  if (!fil || fil.app !== "jobb-huskeliste" || !Array.isArray(fil.jobber)) throw new Error("Ikke en backup fra denne appen");
  return { jobber: fil.jobber.map(ryddImportertJobb), bilder: fil.bilder || {} };
}

// Bygg jobben opp på nytt med bare kjente felter, så en ødelagt fil ikke ødelegger appen
function ryddImportertJobb(j) {
  function id(verdi) { return /^[\w-]+$/.test(verdi) ? String(verdi) : lagId(); }
  function tekst(verdi) { return typeof verdi === "string" ? verdi : ""; }
  function liste(verdi) { return Array.isArray(verdi) ? verdi : []; }
  function materiell(verdi) {
    return liste(verdi).map(function (m) {
      return { id: id(m.id), navn: tekst(m.navn), antall: Number(m.antall) > 0 ? Number(m.antall) : 1, enhet: tekst(m.enhet) || "stk" };
    });
  }
  return {
    id: id(j.id),
    navn: tekst(j.navn) || "Uten navn",
    adresse: tekst(j.adresse),
    type: j.type === "prosjekt" || j.type === "service" ? j.type
      : liste(j.oppgaver).some(function (o) { return o.omrade; }) ? "prosjekt" : "service",
    notat: tekst(j.notat),
    bilder: liste(j.bilder).filter(function (b) { return /^[\w-]+$/.test(b); }),
    farge: j.farge >= 1 && j.farge <= ANTALL_FARGER ? Math.floor(j.farge) : 1,
    ferdig: j.ferdig === true,
    ferdigDato: Number(j.ferdigDato) || null,
    opprettet: Number(j.opprettet) || Date.now(),
    foldet: liste(j.foldet).map(tekst),
    oppgaver: liste(j.oppgaver).map(function (o) {
      return { id: id(o.id), tekst: tekst(o.tekst), notat: tekst(o.notat), omrade: tekst(o.omrade), materiell: materiell(o.materiell), gjort: o.gjort === true };
    }),
    materiell: materiell(j.materiell)
  };
}

// Legg inn backupen. Jobber som finnes fra før (samme id) blir som i backupen,
// og andre jobber på telefonen beholdes. Returnerer en funksjon som angrer.
async function importerBackup(backup) {
  // Bildene først: feiler noe her, er jobbene urørt
  for (const nokkel of Object.keys(backup.bilder)) {
    if (!/^data:image\//.test(backup.bilder[nokkel])) continue;
    const blob = await (await fetch(backup.bilder[nokkel])).blob();
    await bildeOperasjon("readwrite", function (lager) { return lager.put(blob, nokkel); });
  }
  const data = lesData();
  const forrige = JSON.stringify(data);
  backup.jobber.forEach(function (jobb) {
    const plass = data.jobber.findIndex(function (j) { return j.id === jobb.id; });
    if (plass === -1) data.jobber.push(jobb);
    else data.jobber[plass] = jobb;
  });
  lagreData(data);
  return function angre() { lagreData(JSON.parse(forrige)); };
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

// Fold et område sammen eller ut, og husk det.
function settFoldet(jobbId, omrade, foldet) {
  endreJobb(jobbId, function (jobb) {
    jobb.foldet = jobb.foldet.filter(function (o) { return o !== omrade; });
    if (foldet) jobb.foldet.push(omrade);
  });
}

// Flytt alle oppgaver fra ett område til et annet ("" = uten område).
// Finnes det nye navnet fra før, slås områdene sammen. Returnerer en funksjon som angrer.
function byttOmrade(jobbId, fra, til) {
  const jobb = finnJobb(jobbId);
  // Se bort fra området selv, så "slusa" kan rettes til "SLUSA"
  const andre = { oppgaver: jobb.oppgaver.filter(function (o) { return o.omrade !== fra; }) };
  const nytt = ryddOmrade(andre, til);
  const ider = jobb.oppgaver.filter(function (o) { return o.omrade === fra; }).map(function (o) { return o.id; });
  const varFoldet = jobb.foldet.indexOf(fra) !== -1;

  function sett(omrade) {
    endreJobb(jobbId, function (j) {
      j.oppgaver.forEach(function (o) { if (ider.indexOf(o.id) !== -1) o.omrade = omrade; });
    });
  }
  sett(nytt);
  settFoldet(jobbId, fra, false);
  if (nytt && !omraderIJobb(andre).includes(nytt)) settFoldet(jobbId, nytt, varFoldet);
  return function angre() {
    sett(fra);
    settFoldet(jobbId, fra, varFoldet);
  };
}

// Slett et område med alle oppgavene i. Returnerer en funksjon som angrer.
function slettOmrade(jobbId, omrade) {
  const slettet = [];   // { oppgave, plass }, i rekkefølge
  let varFoldet = false;
  endreJobb(jobbId, function (jobb) {
    varFoldet = jobb.foldet.indexOf(omrade) !== -1;
    jobb.oppgaver.forEach(function (o, plass) { if (o.omrade === omrade) slettet.push({ oppgave: o, plass: plass }); });
    jobb.oppgaver = jobb.oppgaver.filter(function (o) { return o.omrade !== omrade; });
  });
  settFoldet(jobbId, omrade, false);
  return function angre() {
    endreJobb(jobbId, function (jobb) {
      slettet.forEach(function (s) { jobb.oppgaver.splice(s.plass, 0, s.oppgave); });
    });
    settFoldet(jobbId, omrade, varFoldet);
  };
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

// Typen velges når jobben lages, og kan endres senere.
function erProsjekt(jobb) {
  return jobb.type === "prosjekt";
}
