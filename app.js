// ===== Tema: mørkt (standard) eller lyst =====
// Valget lagres i localStorage så det huskes neste gang appen åpnes.

function settTema(tema) {
  if (tema === "lys") {
    document.documentElement.dataset.tema = "lys";
  } else {
    delete document.documentElement.dataset.tema;
  }
  localStorage.setItem("tema", tema);

  // Fargen på telefonens statuslinje øverst
  const farge = tema === "lys" ? "#FFFFFF" : "#0D1320";
  document.querySelector('meta[name="theme-color"]').setAttribute("content", farge);
}

function byttTema() {
  const erLys = document.documentElement.dataset.tema === "lys";
  settTema(erLys ? "mork" : "lys");
}

// Koble alle temaknapper til byttTema
document.querySelectorAll(".temaknapp").forEach(function (knapp) {
  knapp.addEventListener("click", byttTema);
});

// Riktig statuslinjefarge ved oppstart
settTema(localStorage.getItem("tema") === "lys" ? "lys" : "mork");


// ===== Hjelpere =====

// Gjør tekst trygg å sette inn i HTML (så f.eks. "<" i et navn ikke ødelegger siden)
function trygg(tekst) {
  const div = document.createElement("div");
  div.textContent = tekst;
  return div.innerHTML.replace(/"/g, "&quot;");
}

function ikon(navn) {
  return '<svg class="ikon"><use href="#i-' + navn + '"/></svg>';
}

// Hvor mange oppgaver er gjort av totalt
function fremdrift(jobb) {
  const gjort = jobb.oppgaver.filter(function (o) { return o.gjort; }).length;
  return { gjort: gjort, total: jobb.oppgaver.length };
}

function antallOmrader(jobb) {
  const omrader = jobb.oppgaver.map(function (o) { return o.omrade; }).filter(Boolean);
  return new Set(omrader).size;
}

// "25 m", "1,5 m", "3 stk" (norsk komma)
function visAntall(m) {
  return m.antall.toLocaleString("nb-NO") + " " + trygg(m.enhet);
}

// Les tall skrevet med komma eller punktum. Tomt eller ugyldig blir 1.
function lesAntall(tekst) {
  const tall = parseFloat(tekst.replace(",", "."));
  return tall > 0 ? tall : 1;
}

function typeTekst(jobb) {
  if (!erProsjekt(jobb)) return "Service";
  const n = antallOmrader(jobb);
  if (n === 0) return "Prosjekt";
  return "Prosjekt · " + n + (n === 1 ? " område" : " områder");
}

// Tegn en liste. Første gang en skjerm åpnes glir alle radene inn.
// Ellers (f.eks. etter ny oppgave) glir bare de nye radene inn.
function tegnListe(ul, elementer, lagRad, animerAlle) {
  const gamleIder = Array.from(ul.children).map(function (li) { return li.dataset.id; });
  ul.classList.toggle("rolig", !animerAlle);
  ul.innerHTML = elementer.map(function (element) {
    const ny = gamleIder.indexOf(element.id) === -1 ? "ny" : "";
    return '<li class="' + ny + '" data-id="' + element.id + '">' + lagRad(element) + "</li>";
  }).join("");
}


// ===== Skjermbytte =====
// Adressen bestemmer skjermen: "#jobber" = lista, "#jobb=<id>" = én jobb.

let aktivJobbId = null;
let apneNyOppgaveIJobb = null;   // id på en helt ny jobb, som skal åpnes med "Ny oppgave" klar

function visSkjerm() {
  let skjerm = "jobber";
  const hash = location.hash;

  if (hash.indexOf("#jobb=") === 0) {
    const id = hash.slice(6);
    if (finnJobb(id)) {
      aktivJobbId = id;
      skjerm = "jobb";
    }
  } else if (hash === "#materiell") {
    skjerm = "materiell";
  } else if (hash === "#fullfort") {
    skjerm = "fullfort";
  }

  document.querySelectorAll(".skjerm").forEach(function (s) {
    s.classList.toggle("vis", s.id === skjerm);
  });
  lukkArk();
  window.scrollTo(0, 0);

  oppdaterMeny(skjerm);

  if (skjerm === "jobb") {
    document.getElementById("fane-oppgaver").checked = true;
    visJobb(true);
    if (apneNyOppgaveIJobb === aktivJobbId) apneOppgave(null);
    apneNyOppgaveIJobb = null;
  } else {
    aktivJobbId = null;
    if (skjerm === "materiell") visSamletMateriell(true);
    if (skjerm === "fullfort") visFullfort(true);
    visJobber(true);  // holder også telleren i bunnmenyen oppdatert
  }
}

function oppdaterMeny(skjerm) {
  // Riktig fane i bunnmenyen lyser. En jobb hører til "Jobber", eller "Fullført" hvis den er ferdig.
  const ferdigJobb = skjerm === "jobb" && finnJobb(aktivJobbId).ferdig;
  let menyvalg = skjerm;
  if (skjerm === "jobb") menyvalg = ferdigJobb ? "fullfort" : "jobber";
  document.querySelectorAll(".bunnmeny a").forEach(function (a) {
    a.classList.toggle("aktiv", a.dataset.skjerm === menyvalg);
  });

  // + bare der man legger inn noe: jobblista og aktive jobber
  document.querySelector(".pluss").hidden = !(skjerm === "jobber" || (skjerm === "jobb" && !ferdigJobb));
}


// ===== Fullført =====

function visFullfort(animerAlle) {
  // Sist ferdige øverst
  const jobber = alleJobber()
    .filter(function (j) { return j.ferdig; })
    .sort(function (a, b) { return (b.ferdigDato || 0) - (a.ferdigDato || 0); });

  document.getElementById("fullfort-oppsummering").textContent = jobber.length
    ? jobber.length + (jobber.length === 1 ? " jobb" : " jobber")
    : "";
  document.getElementById("tom-fullfort").hidden = jobber.length > 0;

  tegnListe(document.getElementById("fullfort-liste"), jobber, function (jobb) {
    const dato = new Date(jobb.ferdigDato || jobb.opprettet).toLocaleDateString("nb-NO", { day: "numeric", month: "short" });
    return jobbRad(jobb, "Ferdig " + dato + " · " + typeTekst(jobb), "ferdigjobb");
  }, animerAlle);
}


// ===== Samlet materialliste =====

function visSamletMateriell(animerAlle) {
  const linjer = samletMateriell();
  const antallJobber = aktiveJobber().filter(function (j) { return alleMateriell(j).length; }).length;

  document.getElementById("samlet-oppsummering").innerHTML = linjer.length
    ? '<b class="tall">' + linjer.length + "</b> " + (linjer.length === 1 ? "linje" : "linjer") +
      " fra " + antallJobber + (antallJobber === 1 ? " jobb" : " jobber")
    : "";
  document.getElementById("tom-samlet").hidden = linjer.length > 0;

  tegnListe(document.getElementById("samlet-materiell"), linjer, function (linje) {
    // Under navnet: hvilke jobber det trengs til, i jobbens farge.
    // Kommer det fra flere jobber, vises antallet per jobb.
    const fra = linje.fra.map(function (f) {
      const tekst = trygg(f.jobb.navn) + (linje.fra.length > 1 ? " " + visAntall({ antall: f.antall, enhet: linje.enhet }) : "");
      return '<span class="fra-jobb jf-' + f.jobb.farge + '">' + tekst + "</span>";
    }).join(" · ");

    return '<div class="materialrad">' +
        '<span class="rad-tekst">' +
          '<span class="tittel">' + trygg(linje.navn) + "</span>" +
          '<span class="detalj">' + fra + "</span>" +
        "</span>" +
        '<span class="antall">' + visAntall(linje) + "</span>" +
      "</div>";
  }, animerAlle);
}

window.addEventListener("hashchange", visSkjerm);


// ===== Jobbliste =====

function visJobber(animerAlle) {
  const jobber = aktiveJobber();

  // Dato øverst, f.eks. "mandag 14. desember"
  document.getElementById("dato").textContent = new Date().toLocaleDateString("nb-NO", {
    weekday: "long", day: "numeric", month: "long"
  });

  // Oppsummering: "4 aktive · 4 av 14 gjort" + stripe
  let gjort = 0, total = 0;
  jobber.forEach(function (j) {
    const f = fremdrift(j);
    gjort += f.gjort;
    total += f.total;
  });
  let tekst = jobber.length + (jobber.length === 1 ? " aktiv" : " aktive");
  if (total > 0) tekst += ' · <b class="tall">' + gjort + " av " + total + "</b> gjort";
  document.getElementById("oppsummering").innerHTML = tekst;

  const stripe = document.getElementById("total-stripe");
  stripe.hidden = total === 0;
  stripe.firstElementChild.style.setProperty("--p", (total ? Math.round(gjort / total * 100) : 0) + "%");

  document.getElementById("antall-aktive").textContent = jobber.length || "";
  document.getElementById("tom-jobber").hidden = jobber.length > 0;

  tegnListe(document.getElementById("jobbliste"), jobber, function (jobb) {
    let detalj = typeTekst(jobb);
    if (jobb.adresse && !(erProsjekt(jobb) && antallOmrader(jobb))) detalj += " · " + jobb.adresse;
    return jobbRad(jobb, detalj, "");
  }, animerAlle);
}

// Én rad i jobblista / fullført-lista: ikon, navn, detalj, fremdriftspille
function jobbRad(jobb, detalj, ekstraKlasse) {
  const f = fremdrift(jobb);

  let pille = "";
  if (f.total > 0 && f.gjort === f.total) {
    pille = '<span class="pille ferdig" aria-label="Alt gjort">' + ikon("hake") + "</span>";
  } else if (f.total > 0) {
    pille = '<span class="pille">' + f.gjort + "/" + f.total + "</span>";
  }

  return '<span class="sveip-bak sveip-slett" aria-hidden="true">' + ikon("soppel") + "</span>" +
    '<a draggable="false" class="jobbrad jf-' + jobb.farge + " " + ekstraKlasse + '" href="#jobb=' + jobb.id + '">' +
      '<span class="jobbikon">' + ikon(erProsjekt(jobb) ? "bygg" : "hus") + "</span>" +
      '<span class="rad-tekst">' +
        '<span class="tittel">' + trygg(jobb.navn) + "</span>" +
        '<span class="detalj">' + trygg(detalj) + "</span>" +
      "</span>" +
      pille +
    "</a>";
}


// ===== Én jobb =====

function visJobb(animerAlle) {
  const jobb = finnJobb(aktivJobbId);
  if (!jobb) return;

  // Jobbens farge brukes på alt inne i skjermen
  document.getElementById("jobb").className = "skjerm vis jf-" + jobb.farge;

  document.getElementById("jobb-ikon").innerHTML = ikon(erProsjekt(jobb) ? "bygg" : "hus");
  document.getElementById("jobb-etikett").textContent = (jobb.ferdig ? "Fullført · " : "") + typeTekst(jobb);

  // Tilbake-lenke og knapper nederst avhenger av om jobben er ferdig
  const tilbake = document.getElementById("jobb-tilbake");
  tilbake.href = jobb.ferdig ? "#fullfort" : "#jobber";
  tilbake.lastChild.textContent = jobb.ferdig ? "Fullført" : "Jobber";
  document.getElementById("marker-ferdig").hidden = jobb.ferdig;
  document.getElementById("gjenopprett-jobb").hidden = !jobb.ferdig;

  visBilder(jobb);
  document.getElementById("jobb-navn").textContent = jobb.navn;
  const adresse = document.getElementById("jobb-adresse");
  document.getElementById("jobb-adresse-tekst").textContent = jobb.adresse;
  adresse.href = kartLenke(jobb.adresse);
  adresse.hidden = !jobb.adresse;

  if (jobbNotat.value !== jobb.notat) jobbNotat.value = jobb.notat;
  tilpassNotat();

  // Oppgaver, gruppert etter område
  tegnOppgaver(jobb, animerAlle);
  oppdaterJobbFremdrift(jobb);
  document.getElementById("tom-oppgaver").hidden = jobb.oppgaver.length > 0;

  // Materiell, både jobbens eget og det som ligger på oppgavene (da står oppgaven under navnet).
  // Trykk på en linje for å endre den.
  const materiell = alleMateriell(jobb);
  tegnListe(document.getElementById("materialliste"), materiell, function (m) {
    return '<button type="button" class="materialrad" data-id="' + m.id + '"' +
        (m.oppgave ? ' data-oppgave="' + m.oppgave.id + '"' : "") + ">" +
      '<span class="rad-tekst">' +
        '<span class="tittel">' + trygg(m.navn) + "</span>" +
        (m.oppgave ? '<span class="detalj">' + trygg(m.oppgave.tekst) + "</span>" : "") +
      "</span>" +
      '<span class="antall">' + visAntall(m) + "</span></button>";
  }, animerAlle);
  document.getElementById("tom-materiell").hidden = materiell.length > 0;
  document.getElementById("antall-materiell").textContent = materiell.length || "";
}

// Apple Kart på iPhone, Google Maps ellers
function kartLenke(adresse) {
  const sok = encodeURIComponent(adresse);
  return /iPhone|iPad|Macintosh/.test(navigator.userAgent)
    ? "https://maps.apple.com/?q=" + sok
    : "https://www.google.com/maps/search/?api=1&query=" + sok;
}

// Notatfeltet for jobben: ser ut som vanlig tekst, men kan skrives rett i.
const jobbNotat = document.getElementById("jobb-notat");

// Feltet blir akkurat så høyt som teksten
function tilpassNotat() {
  jobbNotat.style.height = "auto";
  jobbNotat.style.height = jobbNotat.scrollHeight + "px";
}

jobbNotat.addEventListener("input", function () {
  endreJobb(aktivJobbId, function (jobb) { jobb.notat = jobbNotat.value; });
  tilpassNotat();
});

// Bare mellomrom og tomme linjer teller som tomt
jobbNotat.addEventListener("blur", function () {
  if (!aktivJobbId || jobbNotat.value.trim()) return;
  jobbNotat.value = "";
  endreJobb(aktivJobbId, function (jobb) { jobb.notat = ""; });
  tilpassNotat();
});

window.addEventListener("resize", function () { if (aktivJobbId) tilpassNotat(); });

// Oppgaver uten område øverst, så én seksjon per område (SLUSA, KONTOR 104 ...).
// Ferdige oppgaver ligger nederst i sin seksjon.
function tegnOppgaver(jobb, animerAlle) {
  const boks = document.getElementById("oppgaver");
  const gamleIder = Array.from(boks.querySelectorAll("li")).map(function (li) { return li.dataset.id; });
  boks.classList.toggle("rolig", !animerAlle);

  function rad(oppgave) {
    const ny = gamleIder.indexOf(oppgave.id) === -1 ? "ny" : "";
    return '<li class="' + ny + '" data-id="' + oppgave.id + '">' +
      '<span class="sveip-bak sveip-gjort" aria-hidden="true">' + ikon(oppgave.gjort ? "angre" : "hake") + "</span>" +
      '<span class="sveip-bak sveip-slett" aria-hidden="true">' + ikon("soppel") + "</span>" +
      '<div class="oppgave">' +
        '<label class="sjekk-flate" aria-label="Huk av">' +
          '<input type="checkbox" class="skjult avkrysning" data-id="' + oppgave.id + '"' + (oppgave.gjort ? " checked" : "") + ">" +
          '<span class="sjekk">' + ikon("hake") + "</span>" +
        "</label>" +
        '<button type="button" class="oppgave-tekst" data-id="' + oppgave.id + '">' +
          '<span class="tittel">' + trygg(oppgave.tekst) + "</span>" +
          (oppgave.notat ? '<span class="detalj">' + trygg(oppgave.notat) + "</span>" : "") +
        "</button>" +
      "</div></li>";
  }

  function liste(omrade) {
    const oppgaver = jobb.oppgaver.filter(function (o) { return o.omrade === omrade; });
    const igjen = oppgaver.filter(function (o) { return !o.gjort; });
    const gjort = oppgaver.filter(function (o) { return o.gjort; });
    if (!oppgaver.length) return "";
    return '<ul class="liste">' + igjen.concat(gjort).map(rad).join("") + "</ul>";
  }

  boks.innerHTML = liste("") + omraderIJobb(jobb).map(function (omrade) {
    const foldet = jobb.foldet.indexOf(omrade) !== -1;
    return '<section class="seksjon' + (foldet ? " foldet" : "") + '">' +
      '<h3 class="omrade"><button type="button" class="omrade-knapp" aria-expanded="' + !foldet + '" data-navn="' + trygg(omrade) + '">' +
        "<span>" + trygg(omrade) + '</span><span class="tall" data-omrade="' + trygg(omrade) + '"></span>' + ikon("ned") +
      '</button><button type="button" class="ikonknapp omrade-meny" data-navn="' + trygg(omrade) + '" aria-label="Valg for ' + trygg(omrade) + '">' + ikon("mer") + "</button></h3>" +
      '<div class="fold">' + liste(omrade) + "</div></section>";
  }).join("");
}

// Tegn oppgavene på nytt, og la radene gli fra der de var til der de skal.
function flyttOppgaver(jobbId) {
  if (aktivJobbId !== jobbId) return;
  if (sveip) {   // ikke bytt ut radene mens fingeren drar i en av dem
    setTimeout(function () { flyttOppgaver(jobbId); }, 200);
    return;
  }
  glidPaPlass(document.getElementById("oppgaver"), function () { visJobb(false); });
}

// Kjør tegn(), og la radene i boksen gli fra der de var til der de skal
function glidPaPlass(boks, tegn) {
  const plass = {};
  boks.querySelectorAll("li").forEach(function (li) { plass[li.dataset.id] = li.getBoundingClientRect().top; });
  tegn();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  boks.querySelectorAll("li").forEach(function (li) {
    const flytt = plass[li.dataset.id] - li.getBoundingClientRect().top;
    if (flytt) {
      li.animate([{ transform: "translateY(" + flytt + "px)" }, { transform: "none" }],
        { duration: 320, easing: "cubic-bezier(.2, .7, .2, 1)" });
    }
  });
}

// Bare tall og stripe (brukes når en oppgave hukes av, så lista ikke tegnes på nytt)
function oppdaterJobbFremdrift(jobb) {
  const f = fremdrift(jobb);
  const prosent = f.total ? Math.round(f.gjort / f.total * 100) : 0;

  document.getElementById("jobb-fremdrift").innerHTML = f.total
    ? '<b class="tall">' + f.gjort + " av " + f.total + "</b> gjort"
    : "Ingen oppgaver";
  document.getElementById("jobb-prosent").textContent = f.total ? prosent + " %" : "";

  const stripe = document.getElementById("jobb-stripe");
  stripe.hidden = f.total === 0;
  stripe.firstElementChild.style.setProperty("--p", prosent + "%");

  document.getElementById("antall-oppgaver").textContent = f.total || "";

  // "1/2" ved hver områdeoverskrift
  document.querySelectorAll("#oppgaver [data-omrade]").forEach(function (teller) {
    const oppgaver = jobb.oppgaver.filter(function (o) { return o.omrade === teller.dataset.omrade; });
    const gjort = oppgaver.filter(function (o) { return o.gjort; }).length;
    teller.textContent = gjort + "/" + oppgaver.length;
  });
}

// Huk av / fjern hake: lagre med en gang
const oppgaveBoks = document.getElementById("oppgaver");
oppgaveBoks.addEventListener("change", function (hendelse) {
  const boks = hendelse.target;
  if (!boks.classList.contains("avkrysning")) return;
  settOppgaveGjort(aktivJobbId, boks.dataset.id, boks.checked);
  oppdaterJobbFremdrift(finnJobb(aktivJobbId));
  if (boks.checked) boks.nextElementSibling.classList.add("popp");
  // La haken synes et øyeblikk før raden glir ned til de ferdige (eller opp igjen)
  const jobbId = aktivJobbId;
  setTimeout(function () { flyttOppgaver(jobbId); }, 400);
});

// Trykk på teksten: åpne oppgaven for å skrive notat / velge område
oppgaveBoks.addEventListener("click", function (hendelse) {
  const knapp = hendelse.target.closest(".oppgave-tekst");
  if (knapp) apneOppgave(knapp.dataset.id);

  const meny = hendelse.target.closest(".omrade-meny");
  if (meny) apneOmrade(meny.dataset.navn);

  // Trykk på et områdenavn: fold sammen eller ut
  const omrade = hendelse.target.closest(".omrade-knapp");
  if (omrade && !nettoppHoldt) {
    const foldet = omrade.closest(".seksjon").classList.toggle("foldet");
    omrade.setAttribute("aria-expanded", !foldet);
    settFoldet(aktivJobbId, omrade.dataset.navn, foldet);
  }
});


// ===== Bilder =====

const bildeGrid = document.getElementById("bilder");
let vistGrid = "";       // hvilke bilder rutenettet viser nå, så det ikke tegnes på nytt uten grunn
let miniUrler = {};      // bilde-id -> adresse til miniatyren

// Hent et bilde fra lageret og vis det i <img>
async function fyllBilde(img, hent, id, urler) {
  if (!urler[id]) {
    const blob = await hent(id);
    if (!blob || !img.isConnected) return;   // bildet mangler, eller brukeren har gått videre
    if (!urler[id]) urler[id] = URL.createObjectURL(blob);
  }
  img.src = urler[id];
}

function slippUrler(urler) {
  Object.keys(urler).forEach(function (id) { URL.revokeObjectURL(urler[id]); });
}

// Rutenettet inne i jobben
function visBilder(jobb) {
  const nokkel = jobb.id + ":" + jobb.bilder.join(",");
  if (nokkel === vistGrid) return;
  const sammeJobb = vistGrid.indexOf(jobb.id + ":") === 0;
  vistGrid = nokkel;
  if (!sammeJobb) {
    slippUrler(miniUrler);
    miniUrler = {};
  }

  bildeGrid.querySelectorAll(".mini").forEach(function (m) { m.remove(); });
  jobb.bilder.forEach(function (id, nr) {
    const knapp = document.createElement("button");
    knapp.type = "button";
    knapp.className = "mini";
    knapp.setAttribute("aria-label", "Åpne bilde " + (nr + 1));
    const img = document.createElement("img");
    img.alt = "";
    knapp.appendChild(img);
    knapp.addEventListener("click", function () { apneBilder(nr); });
    bildeGrid.insertBefore(knapp, document.getElementById("ta-bilde"));
    fyllBilde(img, hentMini, id, miniUrler);
  });
}

// Tegn bildet i en ny størrelse (lengste side = maks piksler) som JPEG
function tegnBilde(bilde, maks, kvalitet) {
  return new Promise(function (ok, feil) {
    const skala = Math.min(1, maks / Math.max(bilde.width, bilde.height));
    const lerret = document.createElement("canvas");
    lerret.width = Math.max(1, Math.round(bilde.width * skala));
    lerret.height = Math.max(1, Math.round(bilde.height * skala));
    lerret.getContext("2d").drawImage(bilde, 0, 0, lerret.width, lerret.height);
    lerret.toBlob(function (blob) { blob ? ok(blob) : feil(new Error("Kunne ikke lage bilde")); }, "image/jpeg", kvalitet);
  });
}

// Gjør bildet mindre før lagring, så telefonen ikke fylles opp. Et mobilbilde på 4–5 MB
// blir ca. 200–400 kB (maks 1600 px), og teksten på et ark er fortsatt lesbar.
function krympBilde(fil) {
  return new Promise(function (ok, feil) {
    const bilde = new Image();
    const url = URL.createObjectURL(fil);
    bilde.onload = async function () {
      try {
        ok({ stort: await tegnBilde(bilde, 1600, 0.8), mini: await tegnBilde(bilde, 360, 0.7) });
      } catch (e) { feil(e); }
      URL.revokeObjectURL(url);
    };
    bilde.onerror = function () { URL.revokeObjectURL(url); feil(new Error("Kunne ikke lese bildet")); };
    bilde.src = url;
  });
}

// To filvelgere: én åpner kameraet, én åpner bilderullen (flere om gangen)
[["ta-bilde", "velg-kamera"], ["hent-bilder", "velg-rull"]].forEach(function (par) {
  const velger = document.getElementById(par[1]);
  document.getElementById(par[0]).addEventListener("click", function () { velger.click(); });

  velger.addEventListener("change", async function () {
    const filer = Array.from(velger.files);
    velger.value = "";   // så samme bilde kan velges igjen senere
    const jobbId = aktivJobbId;
    let feilet = 0;
    // Ett og ett, så telefonen ikke går tom for minne
    for (const fil of filer) {
      try {
        const b = await krympBilde(fil);
        leggTilBilde(jobbId, await lagreBilde(b.stort, b.mini));
        if (aktivJobbId === jobbId) visBilder(finnJobb(jobbId));
      } catch (feil) {
        feilet++;
        console.error(feil);
      }
    }
    if (feilet) alert(feilet + (feilet === 1 ? " bilde" : " bilder") + " kunne ikke lagres.");
  });
});


// ----- Fullskjerm: sveip sidelengs mellom bildene -----

const bildevisning = document.getElementById("bildevisning");
const bildestripe = document.getElementById("bildestripe");
let storeUrler = {};
let bildeNr = 0;

function apneBilder(nr) {
  const bilder = finnJobb(aktivJobbId).bilder;
  bildestripe.innerHTML = bilder.map(function (id, i) {
    return '<div class="bildeside"><img alt="Bilde ' + (i + 1) + '" data-id="' + id + '"></div>';
  }).join("");
  bildevisning.hidden = false;
  bildestripe.scrollLeft = nr * bildestripe.clientWidth;
  visBildeNr(nr);
}

// Oppdater "2 av 5" og last bildet pluss naboene (ikke alle på en gang)
function visBildeNr(nr) {
  const sider = bildestripe.querySelectorAll("img");
  bildeNr = Math.max(0, Math.min(nr, sider.length - 1));
  document.getElementById("bildeteller").textContent = (bildeNr + 1) + " av " + sider.length;
  for (let i = bildeNr - 1; i <= bildeNr + 1; i++) {
    if (sider[i] && !sider[i].src) fyllBilde(sider[i], hentBilde, sider[i].dataset.id, storeUrler);
  }
}

bildestripe.addEventListener("scroll", function () {
  if (bildevisning.hidden) return;
  const nr = Math.round(bildestripe.scrollLeft / bildestripe.clientWidth);
  if (nr !== bildeNr) visBildeNr(nr);
});

// Piltaster på PC
document.addEventListener("keydown", function (hendelse) {
  if (bildevisning.hidden) return;
  const steg = { ArrowLeft: -1, ArrowRight: 1 }[hendelse.key];
  if (!steg) return;
  hendelse.preventDefault();
  bildestripe.scrollTo({ left: (bildeNr + steg) * bildestripe.clientWidth, behavior: "smooth" });
});

function lukkBilder() {
  if (bildevisning.hidden) return;
  bildevisning.hidden = true;
  bildestripe.innerHTML = "";
  slippUrler(storeUrler);
  storeUrler = {};
}

document.getElementById("lukk-bilde").addEventListener("click", lukkBilder);

document.getElementById("slett-bilde").addEventListener("click", function () {
  const nr = bildeNr;
  visAngre("Bilde slettet", fjernBilde(aktivJobbId, finnJobb(aktivJobbId).bilder[nr]));
  const jobb = finnJobb(aktivJobbId);
  visBilder(jobb);
  if (jobb.bilder.length) apneBilder(Math.min(nr, jobb.bilder.length - 1));
  else lukkBilder();
});


// ===== Jobb ferdig / tilbake / slett =====

document.getElementById("marker-ferdig").addEventListener("click", function () {
  const f = fremdrift(finnJobb(aktivJobbId));
  if (f.gjort < f.total) {
    const igjen = f.total - f.gjort;
    if (!confirm(igjen + (igjen === 1 ? " oppgave" : " oppgaver") + " er ikke huket av. Marker jobben som ferdig likevel?")) return;
  }
  const jobbId = aktivJobbId;
  settJobbFerdig(jobbId, true);
  visAngre("Jobb fullført", function () { settJobbFerdig(jobbId, false); });
  location.hash = "#jobber";
});

document.getElementById("gjenopprett-jobb").addEventListener("click", function () {
  settJobbFerdig(aktivJobbId, false);
  location.hash = "#jobber";
});

document.getElementById("slett-jobb").addEventListener("click", function () {
  const varFerdig = finnJobb(aktivJobbId).ferdig;
  if (sporOgSlettJobb(aktivJobbId)) location.hash = varFerdig ? "#fullfort" : "#jobber";
});

// Brukes både av knappen i jobben og av sveip i jobblista. Gir true hvis jobben ble slettet.
function sporOgSlettJobb(jobbId) {
  if (!confirm("Slette «" + finnJobb(jobbId).navn + "» med alle oppgaver og bilder?")) return false;
  visAngre("Jobb slettet", slettJobb(jobbId));
  return true;
}


// ===== Sveip =====

const SVEIP_TERSKEL = 80;   // så mange piksler må du dra før det teller
let sveip = null;           // sveipet som pågår akkurat nå
let nettoppSveipet = false; // så et sveip ikke også blir et trykk

// Gjør radene i en boks sveipbare.
// hoyre(rad): kjøres ved sveip til høyre, raden glir tilbake. null = kan ikke dras til høyre.
// venstre(rad): skal slette. Gir den true, glir raden ut. Lista må den tegne på nytt selv.
function kobleSveip(boks, radVelger, hoyre, venstre) {
  boks.addEventListener("pointerdown", function (hendelse) {
    const rad = hendelse.target.closest(radVelger);
    if (!rad || hendelse.button > 0) return;
    sveip = { rad: rad, id: hendelse.pointerId, startX: hendelse.clientX, startY: hendelse.clientY, dx: 0, vannrett: false };
  });

  boks.addEventListener("pointermove", function (hendelse) {
    if (!sveip || hendelse.pointerId !== sveip.id) return;
    let dx = hendelse.clientX - sveip.startX;
    const dy = hendelse.clientY - sveip.startY;

    // Bestem retning først: vannrett = sveip, loddrett = vanlig scrolling
    if (!sveip.vannrett) {
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
        sveip.vannrett = true;
        sveip.rad.setPointerCapture(hendelse.pointerId);
        sveip.rad.style.transition = "none";
      } else {
        if (Math.abs(dy) > 10) sveip = null;
        return;
      }
    }
    if (!hoyre) dx = Math.min(0, dx);

    // Tyngre å dra forbi terskelen
    const lengde = Math.abs(dx);
    const x = lengde > SVEIP_TERSKEL ? SVEIP_TERSKEL + (lengde - SVEIP_TERSKEL) * 0.35 : lengde;
    sveip.dx = dx;
    sveip.rad.style.transform = "translateX(" + (dx < 0 ? -x : x) + "px)";

    // Vis riktig flate bak (hake eller søppelkasse). Den lyser opp når sveipet vil telle.
    const li = sveip.rad.parentElement;
    li.classList.toggle("mot-venstre", dx < 0);
    const klar = lengde > SVEIP_TERSKEL;
    if (klar !== li.classList.contains("klar")) {
      li.classList.toggle("klar", klar);
      if (klar && navigator.vibrate) navigator.vibrate(8);
    }
  });

  function avslutt(hendelse) {
    if (!sveip || hendelse.pointerId !== sveip.id) return;
    const s = sveip;
    sveip = null;
    if (!s.vannrett) return;

    const li = s.rad.parentElement;
    const teller = hendelse.type === "pointerup" && Math.abs(s.dx) > SVEIP_TERSKEL;
    nettoppSveipet = true;

    // venstre() kan stille et spørsmål først, og da står raden stille så lenge
    const slettet = teller && s.dx < 0 && venstre(s.rad);
    s.rad.style.transition = "transform .3s cubic-bezier(.2, .8, .2, 1)";
    s.rad.style.transform = slettet ? "translateX(-100%)" : "";
    if (teller && s.dx > 0) hoyre(s.rad);

    if (!slettet) setTimeout(function () { li.classList.remove("klar", "mot-venstre"); }, 300);
    setTimeout(function () { nettoppSveipet = false; }, 300);
  }
  boks.addEventListener("pointerup", avslutt);
  boks.addEventListener("pointercancel", avslutt);

  // Stopp trykket som kommer rett etter et sveip
  boks.addEventListener("click", function (hendelse) {
    if (!nettoppSveipet) return;
    hendelse.stopPropagation();
    hendelse.preventDefault();
    nettoppSveipet = false;
  }, true);
}

// Oppgaver: høyre = huk av (eller fjern haken), venstre = slett
kobleSveip(oppgaveBoks, ".oppgave", function (rad) {
  const boks = rad.querySelector(".avkrysning");
  boks.checked = !boks.checked;
  boks.dispatchEvent(new Event("change", { bubbles: true }));  // lagres som et vanlig trykk
}, function (rad) {
  const jobbId = aktivJobbId;
  visAngre("Oppgave slettet", slettOppgave(jobbId, rad.parentElement.dataset.id));
  setTimeout(function () { flyttOppgaver(jobbId); }, 220);
  return true;
});

// Jobber (både aktive og fullførte): venstre = slett, med spørsmål først
["jobbliste", "fullfort-liste"].forEach(function (id) {
  const ul = document.getElementById(id);
  kobleSveip(ul, ".jobbrad", null, function (rad) {
    if (!sporOgSlettJobb(rad.parentElement.dataset.id)) return false;
    setTimeout(function () { glidPaPlass(ul, oppdaterAlt); }, 220);
    return true;
  });
});


// ===== Angre-melding nederst =====

const ANGRE_TID = 6000;   // millisekunder
const angreMelding = document.getElementById("angre-melding");
let angreTimer = null;
let angreHandling = null;

function visAngre(tekst, angre) {
  clearTimeout(angreTimer);
  angreHandling = angre;
  document.getElementById("angre-tekst").textContent = tekst;
  angreMelding.hidden = true;
  void angreMelding.offsetWidth;   // start animasjonen på nytt hvis en melding alt er oppe
  angreMelding.hidden = false;
  angreTimer = setTimeout(skjulAngre, ANGRE_TID);
}

function skjulAngre() {
  clearTimeout(angreTimer);
  angreMelding.hidden = true;
  angreHandling = null;
}

document.getElementById("angre-knapp").addEventListener("click", function () {
  const angre = angreHandling;
  skjulAngre();
  if (!angre) return;
  angre();
  oppdaterAlt();
});

// Tegn skjermen man står på, på nytt
function oppdaterAlt() {
  visJobber(false);
  if (aktivJobbId) {
    if (!finnJobb(aktivJobbId)) return visSkjerm();   // jobben finnes ikke lenger
    oppdaterMeny("jobb");
    visJobb(false);
    if (!bildevisning.hidden) apneBilder(bildeNr);
    return;
  }
  visSamletMateriell(false);
  visFullfort(false);
}


// ===== Ark (ny jobb, ny oppgave) =====

const arkBakgrunn = document.getElementById("ark-bakgrunn");
const jobbArk = document.getElementById("jobb-ark");
const oppgaveArk = document.getElementById("oppgave-ark");

function apneArk(ark, felt) {
  skjulArk(ark);   // et ark som er på vei ned, fjernes med en gang
  ark.reset();
  arkBakgrunn.hidden = false;
  ark.hidden = false;
  (felt || ark.querySelector("input")).focus();  // tastaturet kommer opp med en gang
}

// Brikker med områdene som finnes i jobben. Trykk = fyll inn feltet, trykk igjen = fjern.
function tegnBrikker(beholder, felt) {
  const jobb = finnJobb(aktivJobbId);
  const valgt = felt.value.trim().toLowerCase();
  beholder.innerHTML = omraderIJobb(jobb).map(function (omrade) {
    const klasse = omrade.toLowerCase() === valgt ? "brikke valgt" : "brikke";
    return '<button type="button" class="' + klasse + '" data-omrade="' + trygg(omrade) + '">' + trygg(omrade) + "</button>";
  }).join("");
}

function kobleBrikker(beholder, felt, etterValg) {
  beholder.addEventListener("click", function (hendelse) {
    const brikke = hendelse.target.closest(".brikke");
    if (!brikke) return;
    felt.value = brikke.classList.contains("valgt") ? "" : brikke.dataset.omrade;
    tegnBrikker(beholder, felt);
    etterValg.focus();
  });
  felt.addEventListener("input", function () { tegnBrikker(beholder, felt); });
}

// Lukk med animasjon: arket glir ned, bakgrunnen toner ut, og så skjules de.
const ARK_UT = 260;   // millisekunder, samme som .lukker i style.css
let arkTimer = null;

function lukkArk() {
  lukkBilder();
  if (arkBakgrunn.hidden || arkTimer) return;   // ingenting er åpent, eller det lukkes allerede
  arkBakgrunn.classList.add("lukker");
  document.querySelectorAll(".ark:not([hidden])").forEach(function (ark) {
    ark.classList.add("lukker");
    if (ark.contains(document.activeElement)) document.activeElement.blur();  // tastaturet ned
  });
  arkTimer = setTimeout(function () { skjulArk(null); }, ARK_UT);
}

// Skjul alle ark uten animasjon (unntatt det som eventuelt skal åpnes)
function skjulArk(unntatt) {
  clearTimeout(arkTimer);
  arkTimer = null;
  arkBakgrunn.classList.remove("lukker");
  arkBakgrunn.hidden = true;
  document.querySelectorAll(".ark").forEach(function (ark) {
    ark.classList.remove("lukker");
    if (ark === unntatt) return;
    ark.hidden = true;
    ark.reset();
  });
}

// Trykker man to ganger på "Legg til", skal det ikke lagres to ganger
function arkLukkes() { return arkTimer !== null; }

document.querySelectorAll(".lukk-ark").forEach(function (knapp) {
  knapp.addEventListener("click", lukkArk);
});
arkBakgrunn.addEventListener("click", lukkArk);
document.addEventListener("keydown", function (hendelse) {
  if (hendelse.key === "Escape") lukkArk();
});

// Ny jobb: arket glir ned, raden glir inn i lista, og så åpnes jobben
// med "Ny oppgave" klar, så første oppgave kan skrives med en gang.
const VIS_NY_RAD = 650;   // så lenge ser man den nye raden før jobben åpnes

// Samme ark brukes til å redigere navn, adresse og type på jobben man er inne i.
const jobbArkNavn = document.getElementById("jobb-ark-navn");
const jobbArkAdresse = document.getElementById("jobb-ark-adresse");
const jobbArkType = document.getElementById("jobb-ark-type");
let redigerJobbId = null;   // null = ny jobb
let valgtType = "service";

function velgType(type) {
  valgtType = type;
  jobbArkType.querySelectorAll("button").forEach(function (b) {
    b.classList.toggle("valgt", b.dataset.type === type);
    b.setAttribute("aria-pressed", b.dataset.type === type);
  });
}
jobbArkType.addEventListener("click", function (hendelse) {
  const knapp = hendelse.target.closest("button");
  if (knapp) velgType(knapp.dataset.type);
});
// Behold tastaturet oppe når man bytter type midt i skrivingen
jobbArkType.addEventListener("mousedown", function (hendelse) { hendelse.preventDefault(); });

function apneJobbArk(jobbId) {
  const jobb = jobbId ? finnJobb(jobbId) : null;
  redigerJobbId = jobb ? jobb.id : null;
  velgType(jobb ? jobb.type : "service");
  document.getElementById("jobb-ark-etikett").textContent = jobb ? "Rediger jobb" : "Ny jobb";
  document.getElementById("jobb-ark-lagre").textContent = jobb ? "Lagre" : "Legg til";
  // Ny: rett i navnefeltet. Rediger: ikke dra opp tastaturet før et felt trykkes på.
  apneArk(jobbArk, jobb ? jobbArkType.querySelector(".valgt") : jobbArkNavn);
  if (jobb) {
    jobbArkNavn.value = jobb.navn;
    jobbArkAdresse.value = jobb.adresse;
  }
}

["rediger-jobb", "jobb-navn"].forEach(function (id) {
  document.getElementById(id).addEventListener("click", function () { apneJobbArk(aktivJobbId); });
});

jobbArk.addEventListener("submit", function (hendelse) {
  hendelse.preventDefault();  // ikke last siden på nytt
  if (arkLukkes()) return;
  if (!jobbArkNavn.value.trim()) return jobbArkNavn.focus();

  if (redigerJobbId) {
    endreJobb(redigerJobbId, function (jobb) {
      jobb.navn = jobbArkNavn.value.trim();
      jobb.adresse = jobbArkAdresse.value.trim();
      jobb.type = valgtType;
    });
    lukkArk();
    visJobb(false);
    return;
  }

  const jobb = lagJobb(jobbArkNavn.value, jobbArkAdresse.value, valgtType);
  lukkArk();
  visJobber(false);
  const rad = document.querySelector('#jobbliste li[data-id="' + jobb.id + '"]');
  rad.scrollIntoView({ block: "center" });

  setTimeout(function () {
    // Har du trykket deg et annet sted i mellomtiden, skjer ingenting
    if (aktivJobbId || !document.getElementById("jobber").classList.contains("vis") || !arkBakgrunn.hidden) return;
    apneNyOppgaveIJobb = jobb.id;
    location.hash = "#jobb=" + jobb.id;
  }, VIS_NY_RAD);
});

// Oppgave: samme ark brukes til ny og til å endre. Enter lagrer og lukker (under 5 sekunder).
const oppgaveNavn = document.getElementById("oppgave-navn");
const oppgaveNotat = document.getElementById("oppgave-notat");
const oppgaveOmrade = document.getElementById("oppgave-omrade");
const oppgaveBrikker = document.getElementById("oppgave-brikker");
const oppgaveMateriell = document.getElementById("oppgave-materiell");
const oppgaveMateriellListe = document.getElementById("oppgave-materiell-liste");
let redigerOppgaveId = null;   // null = ny oppgave
let arkMateriell = [];         // linjene i arket, lagres først når oppgaven lagres
kobleBrikker(oppgaveBrikker, oppgaveOmrade, oppgaveOmrade);

function apneOppgave(oppgaveId) {
  const o = oppgaveId && finnJobb(aktivJobbId).oppgaver.find(function (x) { return x.id === oppgaveId; });
  apneArk(oppgaveArk, o ? oppgaveNotat : oppgaveNavn);
  redigerOppgaveId = o ? o.id : null;
  document.getElementById("oppgave-etikett").textContent = o ? "Oppgave" : "Ny oppgave";
  document.getElementById("oppgave-lagre").textContent = o ? "Lagre" : "Legg til";
  document.getElementById("slett-oppgave").hidden = !o;
  if (o) {
    oppgaveNavn.value = o.tekst;
    oppgaveNotat.value = o.notat;
    oppgaveOmrade.value = o.omrade;
  }
  arkMateriell = o ? o.materiell : [];
  tegnArkMateriell();
  tegnBrikker(oppgaveBrikker, oppgaveOmrade);
  oppgaveArk.scrollTop = 0;
}

// Linjene under materiellfeltet: antall (kan endres), navn og kryss
function tegnArkMateriell() {
  oppgaveMateriellListe.innerHTML = arkMateriell.map(function (m) {
    return '<li data-id="' + m.id + '">' +
      '<input class="felt ark-antall" inputmode="decimal" enterkeyhint="done" aria-label="Antall" value="' + m.antall.toLocaleString("nb-NO") + '">' +
      '<span class="ark-enhet">' + trygg(m.enhet) + "</span>" +
      '<span class="ark-navn">' + trygg(m.navn) + "</span>" +
      '<button type="button" class="ikonknapp" aria-label="Slett ' + trygg(m.navn) + '">' + ikon("kryss") + "</button></li>";
  }).join("");
}

// Det som står i feltet blir en linje. Gir false hvis feltet er tomt.
function leggTilArkMateriell() {
  if (!oppgaveMateriell.value.trim()) return false;
  arkMateriell.push(tolkMateriell(oppgaveMateriell.value));
  oppgaveMateriell.value = "";
  tegnArkMateriell();
  return true;
}

// Enter i materiellfeltet lager en linje. Er feltet tomt, lagrer Enter oppgaven som ellers.
oppgaveMateriell.addEventListener("keydown", function (hendelse) {
  if (hendelse.key === "Enter" && leggTilArkMateriell()) hendelse.preventDefault();
});
document.getElementById("oppgave-materiell-pluss").addEventListener("click", function () {
  leggTilArkMateriell();
  oppgaveMateriell.focus();
});

oppgaveMateriellListe.addEventListener("input", function (hendelse) {
  const id = hendelse.target.closest("li").dataset.id;
  arkMateriell.find(function (m) { return m.id === id; }).antall = lesAntall(hendelse.target.value);
});
oppgaveMateriellListe.addEventListener("keydown", function (hendelse) {
  if (hendelse.key !== "Enter" || !hendelse.target.matches("input")) return;
  hendelse.preventDefault();   // Enter i antall skal ikke lagre hele oppgaven
  hendelse.target.blur();
});
oppgaveMateriellListe.addEventListener("click", function (hendelse) {
  if (!hendelse.target.closest(".ikonknapp")) return;
  const id = hendelse.target.closest("li").dataset.id;
  arkMateriell = arkMateriell.filter(function (m) { return m.id !== id; });
  tegnArkMateriell();
});

oppgaveArk.addEventListener("submit", function (hendelse) {
  hendelse.preventDefault();
  if (arkLukkes()) return;
  if (!oppgaveNavn.value.trim()) return oppgaveNavn.focus();
  leggTilArkMateriell();   // ta med det som står i feltet, selv om man glemte Enter

  const felter = {
    tekst: oppgaveNavn.value,
    notat: oppgaveNotat.value,
    omrade: oppgaveOmrade.value,
    materiell: arkMateriell
  };
  if (redigerOppgaveId) endreOppgave(aktivJobbId, redigerOppgaveId, felter);
  else lagOppgave(aktivJobbId, felter);
  lukkArk();
  visJobb(false);
});

document.getElementById("slett-oppgave").addEventListener("click", function () {
  visAngre("Oppgave slettet", slettOppgave(aktivJobbId, redigerOppgaveId));
  lukkArk();
  visJobb(false);
});

// ----- Område: gi nytt navn eller slette -----
// Åpnes med de tre prikkene, eller ved å holde inne områdenavnet.
const omradeArk = document.getElementById("omrade-ark");
const omradeNavn = document.getElementById("omrade-navn");
let valgtOmrade = "";

// Arket har tre deler: "valg", "navn" og "slett". Bare én vises om gangen.
function visOmradeDel(del) {
  omradeArk.querySelectorAll("[data-del]").forEach(function (d) { d.hidden = d.dataset.del !== del; });
}

function apneOmrade(omrade) {
  valgtOmrade = omrade;
  visOmradeDel("valg");
  document.getElementById("omrade-etikett").textContent = omrade;
  apneArk(omradeArk, document.getElementById("omrade-nytt-navn"));
}

document.getElementById("omrade-nytt-navn").addEventListener("click", function () {
  visOmradeDel("navn");
  omradeNavn.value = valgtOmrade;
  omradeNavn.focus();
  omradeNavn.select();
});

omradeArk.addEventListener("submit", function (hendelse) {
  hendelse.preventDefault();
  if (arkLukkes()) return;
  const navn = omradeNavn.value.trim();
  if (!navn) return omradeNavn.focus();
  if (navn !== valgtOmrade) visAngre("Område endret", byttOmrade(aktivJobbId, valgtOmrade, navn));
  lukkArk();
  visJobb(false);
});

function antallIValgtOmrade() {
  const n = finnJobb(aktivJobbId).oppgaver.filter(function (o) { return o.omrade === valgtOmrade; }).length;
  return n + (n === 1 ? " oppgave" : " oppgaver");
}

document.getElementById("omrade-slett").addEventListener("click", function () {
  document.getElementById("omrade-sporsmal").textContent = "Hva skal skje med " + antallIValgtOmrade() + " i området?";
  visOmradeDel("slett");
});

document.getElementById("omrade-flytt").addEventListener("click", function () {
  if (arkLukkes()) return;
  visAngre("Område slettet", byttOmrade(aktivJobbId, valgtOmrade, ""));
  lukkArk();
  visJobb(false);
});

document.getElementById("omrade-slett-alt").addEventListener("click", function () {
  if (arkLukkes()) return;
  const antall = antallIValgtOmrade();
  if (!confirm("Slette «" + valgtOmrade + "» og " + antall + "?")) return;
  visAngre("Område og " + antall + " slettet", slettOmrade(aktivJobbId, valgtOmrade));
  lukkArk();
  visJobb(false);
});

// Hold inne områdenavnet et halvt sekund
let holdTimer = null;
let holdStart = null;
let nettoppHoldt = false;   // så det å slippe ikke også folder området

function avbrytHold() { clearTimeout(holdTimer); }

oppgaveBoks.addEventListener("pointerdown", function (hendelse) {
  nettoppHoldt = false;
  const knapp = hendelse.target.closest(".omrade-knapp");
  if (!knapp || hendelse.button > 0) return;
  holdStart = { x: hendelse.clientX, y: hendelse.clientY };
  avbrytHold();
  holdTimer = setTimeout(function () {
    nettoppHoldt = true;
    if (navigator.vibrate) navigator.vibrate(8);
    apneOmrade(knapp.dataset.navn);
  }, 500);
});
oppgaveBoks.addEventListener("pointermove", function (hendelse) {
  if (holdStart && Math.hypot(hendelse.clientX - holdStart.x, hendelse.clientY - holdStart.y) > 10) avbrytHold();
});
window.addEventListener("pointerup", avbrytHold);
window.addEventListener("pointercancel", avbrytHold);
oppgaveBoks.addEventListener("contextmenu", function (hendelse) {
  if (hendelse.target.closest(".omrade-knapp")) hendelse.preventDefault();
});

// Materiell: samme ark brukes til nytt og til å endre
const materiellArk = document.getElementById("materiell-ark");
const materiellNavn = document.getElementById("materiell-navn");
const materiellAntall = document.getElementById("materiell-antall");
const materiellEnheter = document.getElementById("materiell-enheter");
let valgtEnhet = "stk";
let redigerMateriellId = null;   // null = nytt materiell

function velgEnhet(enhet) {
  valgtEnhet = enhet;
  materiellEnheter.querySelectorAll(".brikke").forEach(function (b) {
    b.classList.toggle("valgt", b.dataset.enhet === enhet);
  });
}

materiellEnheter.addEventListener("click", function (hendelse) {
  const brikke = hendelse.target.closest(".brikke");
  if (brikke) velgEnhet(brikke.dataset.enhet);
});

function apneMateriell(materiellId) {
  const m = materiellId && finnJobb(aktivJobbId).materiell.find(function (x) { return x.id === materiellId; });
  apneArk(materiellArk, materiellNavn);
  redigerMateriellId = m ? m.id : null;
  document.getElementById("materiell-etikett").textContent = m ? "Materiell" : "Nytt materiell";
  document.getElementById("materiell-lagre").textContent = m ? "Lagre" : "Legg til";
  document.getElementById("slett-materiell").hidden = !m;
  if (m) {
    materiellNavn.value = m.navn;
    materiellAntall.value = m.antall.toLocaleString("nb-NO");
  }
  velgEnhet(m ? m.enhet : "stk");
}

materiellArk.addEventListener("submit", function (hendelse) {
  hendelse.preventDefault();
  if (arkLukkes()) return;
  if (!materiellNavn.value.trim()) return materiellNavn.focus();
  const antall = lesAntall(materiellAntall.value);

  if (redigerMateriellId) {
    endreMateriell(aktivJobbId, redigerMateriellId, materiellNavn.value, antall, valgtEnhet);
  } else {
    lagMateriell(aktivJobbId, materiellNavn.value, antall, valgtEnhet);
  }
  lukkArk();
  visJobb(false);
});

document.getElementById("slett-materiell").addEventListener("click", function () {
  visAngre("Materiell slettet", slettMateriell(aktivJobbId, redigerMateriellId));
  lukkArk();
  visJobb(false);
});

document.getElementById("materialliste").addEventListener("click", function (hendelse) {
  const rad = hendelse.target.closest(".materialrad");
  if (!rad) return;
  if (rad.dataset.oppgave) apneOppgave(rad.dataset.oppgave);
  else apneMateriell(rad.dataset.id);
});

// + knappen: inne i en jobb legger den til på fanen du står på, ellers ny jobb
document.querySelector(".pluss").addEventListener("click", function () {
  if (!aktivJobbId) {
    apneJobbArk(null);
  } else if (document.getElementById("fane-materiell").checked) {
    apneMateriell(null);
  } else {
    apneOppgave(null);
  }
});


// ===== Backup =====

const eksporterKnapp = document.getElementById("eksporter");
const importerKnapp = document.getElementById("importer");
const velgBackup = document.getElementById("velg-backup");

eksporterKnapp.addEventListener("click", async function () {
  eksporterKnapp.disabled = true;
  try {
    const innhold = await lagBackup();
    const dato = new Date().toLocaleDateString("sv-SE");   // 2026-12-23
    await lagreFil(new File([innhold], "jobb-backup-" + dato + ".json", { type: "application/json" }));
  } catch (feil) {
    alert("Kunne ikke lage backup.");
    console.error(feil);
  }
  eksporterKnapp.disabled = false;
});

// På telefon åpnes delingsmenyen ("Arkiver i Filer", AirDrop, e-post ...). På PC lastes filen ned.
async function lagreFil(fil) {
  const mobil = matchMedia("(pointer: coarse)").matches;
  if (mobil && navigator.canShare && navigator.canShare({ files: [fil] })) {
    try {
      return await navigator.share({ files: [fil] });
    } catch (feil) {
      if (feil.name === "AbortError") return;   // brukeren lukket menyen
      // Ellers: prøv vanlig nedlasting
    }
  }
  const lenke = document.createElement("a");
  lenke.href = URL.createObjectURL(fil);
  lenke.download = fil.name;
  document.body.appendChild(lenke);
  lenke.click();
  lenke.remove();
  setTimeout(function () { URL.revokeObjectURL(lenke.href); }, 60000);
}

importerKnapp.addEventListener("click", function () { velgBackup.click(); });
velgBackup.addEventListener("change", async function () {
  const fil = velgBackup.files[0];
  velgBackup.value = "";
  if (!fil) return;

  let backup;
  try {
    backup = lesBackup(await fil.text());
  } catch (feil) {
    console.error(feil);
    return alert("Dette er ikke en backup fra denne appen.");
  }
  const antall = backup.jobber.length + (backup.jobber.length === 1 ? " jobb" : " jobber");
  if (!confirm("Importere " + antall + "? Jobber som også finnes her, blir som i backupen. Resten beholdes.")) return;

  importerKnapp.disabled = true;
  try {
    const angre = await importerBackup(backup);
    vistGrid = "";
    oppdaterAlt();
    visAngre(antall + " importert", angre);
  } catch (feil) {
    alert("Importen feilet. Jobbene dine er ikke endret.");
    console.error(feil);
  }
  importerKnapp.disabled = false;
});


// ===== Start =====
visSkjerm();
ryddBilder().catch(function (feil) { console.error("Kunne ikke rydde bilder:", feil); });

// ===== Oppdateringer =====
// Service worker (sw.js) gjør at appen virker uten nett. En ny versjon lastes ned i
// bakgrunnen og venter der til man trykker "Oppdater". Jobber og bilder røres ikke.
// Virker bare når appen kjøres fra en server (http/https), ikke ved dobbeltklikk på filen.

const nyVersjon = document.getElementById("ny-versjon");

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  const sw = navigator.serviceWorker;
  let registrering = null;
  let oppdaterer = false;

  // Er en ny versjon lastet ned og klar? (Uten controller er det første gang appen åpnes.)
  function visHvisKlar() {
    if (registrering.waiting && sw.controller) nyVersjon.hidden = false;
  }

  function sjekkOppdatering() {
    if (!registrering || document.visibilityState !== "visible") return;
    visHvisKlar();
    registrering.update().catch(function () { /* uten nett: prøv igjen neste gang */ });
  }

  // updateViaCache "none": spør alltid nettet, ikke nettleserens egen cache
  sw.register("sw.js", { updateViaCache: "none" }).then(function (r) {
    registrering = r;
    function folgMed(ny) {
      if (ny) ny.addEventListener("statechange", visHvisKlar);
    }
    folgMed(r.installing);
    r.addEventListener("updatefound", function () { folgMed(r.installing); });
    sjekkOppdatering();
  }).catch(function (feil) { console.error("Service worker feilet:", feil); });

  // Appen åpnes igjen eller kommer tilbake i forgrunnen
  document.addEventListener("visibilitychange", sjekkOppdatering);
  window.addEventListener("pageshow", sjekkOppdatering);

  document.getElementById("oppdater").addEventListener("click", function () {
    oppdaterer = true;
    nyVersjon.hidden = true;
    if (registrering.waiting) registrering.waiting.postMessage("aktiver");
    setTimeout(function () { location.reload(); }, 3000);   // i tilfelle beskjeden under uteblir
  });

  // Versjonen vises nederst på Fullført. Den som svarer, er den som leverte filene til appen.
  function hentVersjon() {
    if (sw.controller) sw.controller.postMessage("versjon");
  }
  sw.addEventListener("message", function (hendelse) {
    if (hendelse.data && hendelse.data.versjon) document.getElementById("versjon").textContent = hendelse.data.versjon;
  });
  hentVersjon();

  sw.addEventListener("controllerchange", function () {
    if (oppdaterer) location.reload();
    else hentVersjon();
  });
}
