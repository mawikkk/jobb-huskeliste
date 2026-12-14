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
  return div.innerHTML;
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


// ===== Jobbliste =====

let forsteTegning = true;

function visJobber() {
  const jobber = aktiveJobber();
  const liste = document.getElementById("jobbliste");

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

  // Ingen glid-inn-animasjon på alle radene når lista tegnes på nytt
  const gamleIder = Array.from(liste.children).map(function (li) { return li.dataset.id; });
  liste.classList.toggle("rolig", !forsteTegning);
  forsteTegning = false;

  liste.innerHTML = jobber.map(function (jobb) {
    const f = fremdrift(jobb);
    const prosjekt = erProsjekt(jobb);

    let detalj;
    if (prosjekt) {
      detalj = "Prosjekt · " + antallOmrader(jobb) + " områder";
    } else {
      detalj = "Service" + (jobb.adresse ? " · " + trygg(jobb.adresse) : "");
    }

    let pille = "";
    if (f.total > 0 && f.gjort === f.total) {
      pille = '<span class="pille ferdig" aria-label="Alt gjort">' + ikon("hake") + "</span>";
    } else if (f.total > 0) {
      pille = '<span class="pille">' + f.gjort + "/" + f.total + "</span>";
    }

    const ny = gamleIder.indexOf(jobb.id) === -1 ? " ny" : "";

    // Jobbsiden er fortsatt fake data til steg 5
    return '<li class="' + ny + '" data-id="' + jobb.id + '">' +
      '<a class="jobbrad jf-' + jobb.farge + '" href="#jobb">' +
        '<span class="jobbikon">' + ikon(prosjekt ? "bygg" : "hus") + "</span>" +
        '<span class="rad-tekst">' +
          '<span class="tittel">' + trygg(jobb.navn) + "</span>" +
          '<span class="detalj">' + detalj + "</span>" +
        "</span>" +
        pille +
      "</a></li>";
  }).join("");
}


// ===== Ny jobb (arket som glir opp) =====

const arkBakgrunn = document.getElementById("ark-bakgrunn");
const nyJobbArk = document.getElementById("ny-jobb");
const navnFelt = document.getElementById("ny-jobb-navn");
const adresseFelt = document.getElementById("ny-jobb-adresse");

function apneNyJobb() {
  arkBakgrunn.hidden = false;
  nyJobbArk.hidden = false;
  navnFelt.focus();  // tastaturet kommer opp med en gang
}

function lukkNyJobb() {
  arkBakgrunn.hidden = true;
  nyJobbArk.hidden = true;
  nyJobbArk.reset();
}

// Enter eller "Legg til": lagre, tøm feltene, klar for neste jobb
nyJobbArk.addEventListener("submit", function (hendelse) {
  hendelse.preventDefault();  // ikke last siden på nytt
  const navn = navnFelt.value.trim();
  if (!navn) {
    navnFelt.focus();
    return;
  }
  lagJobb(navn, adresseFelt.value);
  nyJobbArk.reset();
  navnFelt.focus();
  visJobber();
});

document.getElementById("ny-jobb-lukk").addEventListener("click", lukkNyJobb);
arkBakgrunn.addEventListener("click", lukkNyJobb);
document.addEventListener("keydown", function (hendelse) {
  if (hendelse.key === "Escape" && !nyJobbArk.hidden) lukkNyJobb();
});

// + knappen: på Jobber-skjermen lager den ny jobb
document.querySelector(".pluss").addEventListener("click", function () {
  const paJobbsiden = location.hash === "#jobb";
  if (!paJobbsiden) apneNyJobb();
  // (+ inne i en jobb kommer i steg 5)
});


// ===== Start =====
visJobber();
