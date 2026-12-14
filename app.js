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
