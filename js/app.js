/* Prune — logica dell'app (nessuna dipendenza esterna) */

(function () {
  "use strict";

  var ETICHETTE = {
    sicura: "Sicura da togliere",
    valutare: "Da valutare",
    lasciala: "Lasciala"
  };

  var ORDINE_RISCHIO = { sicura: 0, valutare: 1, lasciala: 2 };

  var stato = {
    ricerca: "",
    rischio: "tutti",
    categoria: "tutte",
    ordine: "rischio",
    soloSicure: false,
    selezionate: []
  };

  var CHIAVE_STORAGE = "prune.selezionate.v1";

  /* ---------- riferimenti ---------- */

  var el = {
    grid: document.getElementById("grid"),
    empty: document.getElementById("empty"),
    search: document.getElementById("search"),
    searchClear: document.getElementById("search-clear"),
    chips: document.getElementById("risk-chips"),
    category: document.getElementById("category"),
    sort: document.getElementById("sort"),
    btnPrune: document.getElementById("btn-prune"),
    count: document.getElementById("result-count"),
    filterLabel: document.getElementById("result-filter"),
    clearFilters: document.getElementById("clear-filters"),
    statSafe: document.getElementById("stat-safe"),
    statSpace: document.getElementById("stat-space"),
    statSelected: document.getElementById("stat-selected"),
    resetSelection: document.getElementById("reset-selection"),
    cartbar: document.getElementById("cartbar"),
    cartValue: document.getElementById("cart-value"),
    review: document.getElementById("review-selection"),
    clearSelection: document.getElementById("clear-selection"),
    sheet: document.getElementById("sheet"),
    sheetBody: document.getElementById("sheet-body")
  };

  /* ---------- utilità ---------- */

  function normalizza(testo) {
    return String(testo)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function formattaSpazio(mb) {
    if (mb >= 1024) {
      var gb = mb / 1024;
      return gb.toFixed(1).replace(".", ",") + " GB";
    }
    return Math.round(mb) + " MB";
  }

  function app(id) {
    return APP_DATI.filter(function (a) { return a.id === id; })[0];
  }

  function caricaSelezioni() {
    try {
      var salvate = JSON.parse(localStorage.getItem(CHIAVE_STORAGE) || "[]");
      if (Array.isArray(salvate)) {
        stato.selezionate = salvate.filter(function (id) { return !!app(id); });
      }
    } catch (e) {
      stato.selezionate = [];
    }
  }

  function salvaSelezioni() {
    try {
      localStorage.setItem(CHIAVE_STORAGE, JSON.stringify(stato.selezionate));
    } catch (e) { /* modalità privata: ignora */ }
  }

  function isSelezionata(id) {
    return stato.selezionate.indexOf(id) !== -1;
  }

  function toggleSelezione(id) {
    var i = stato.selezionate.indexOf(id);
    if (i === -1) {
      stato.selezionate.push(id);
    } else {
      stato.selezionate.splice(i, 1);
    }
    salvaSelezioni();
    aggiornaContatori();
    aggiornaCard(id);
  }

  /* ---------- filtri ---------- */

  function listaFiltrata() {
    var q = normalizza(stato.ricerca.trim());

    var risultati = APP_DATI.filter(function (a) {
      if (stato.soloSicure && !(a.rischio === "sicura" && a.eliminabile)) return false;
      if (!stato.soloSicure && stato.rischio !== "tutti" && a.rischio !== stato.rischio) return false;
      if (stato.categoria !== "tutte" && a.categoria !== stato.categoria) return false;
      if (!q) return true;

      var testo = normalizza(a.nome + " " + a.categoria);
      return testo.indexOf(q) !== -1;
    });

    risultati.sort(function (a, b) {
      if (stato.ordine === "nome") return a.nome.localeCompare(b.nome, "it");
      if (stato.ordine === "spazio") return b.spazio - a.spazio || a.nome.localeCompare(b.nome, "it");
      return (ORDINE_RISCHIO[a.rischio] - ORDINE_RISCHIO[b.rischio]) ||
             b.spazio - a.spazio ||
             a.nome.localeCompare(b.nome, "it");
    });

    return risultati;
  }

  /* ---------- rendering ---------- */

  function creaCard(a) {
    var card = document.createElement("article");
    card.className = "card card--" + a.rischio + (isSelezionata(a.id) ? " is-picked" : "");
    card.dataset.id = a.id;
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", a.nome + ", " + ETICHETTE[a.rischio] + ". Apri la scheda.");

    card.innerHTML =
      '<button type="button" class="pick' + (isSelezionata(a.id) ? " is-on" : "") + '" ' +
        'data-pick="' + a.id + '" aria-pressed="' + (isSelezionata(a.id) ? "true" : "false") + '" ' +
        'aria-label="Segna ' + a.nome + ' come da togliere" title="Segna come da togliere">✓</button>' +
      '<div class="card__head">' +
        '<span class="card__icon" aria-hidden="true">' + a.icona + '</span>' +
        '<span class="card__title">' +
          '<span class="card__name">' + a.nome + '</span>' +
          '<span class="card__cat">' + a.categoria + '</span>' +
        '</span>' +
      '</div>' +
      '<p class="card__what">' + a.cosaFa + '</p>' +
      '<div class="card__foot">' +
        '<span class="badge badge--' + a.rischio + '">' + ETICHETTE[a.rischio] + '</span>' +
        '<span class="card__size">~' + formattaSpazio(a.spazio) + '</span>' +
      '</div>';

    return card;
  }

  function render() {
    var lista = listaFiltrata();
    var frammento = document.createDocumentFragment();

    el.grid.innerHTML = "";
    lista.forEach(function (a) { frammento.appendChild(creaCard(a)); });
    el.grid.appendChild(frammento);

    el.empty.hidden = lista.length > 0;
    el.count.textContent = lista.length + " app";

    var parti = [];
    if (stato.soloSicure) {
      parti.push("solo sicure da togliere");
    } else if (stato.rischio !== "tutti") {
      parti.push("rischio: " + ETICHETTE[stato.rischio].toLowerCase());
    }
    if (stato.categoria !== "tutte") parti.push("categoria: " + stato.categoria.toLowerCase());
    if (stato.ricerca.trim()) parti.push('ricerca: "' + stato.ricerca.trim() + '"');
    el.filterLabel.textContent = parti.length ? parti.join(" · ") : "tutte le app, nessun filtro";

    var filtriAttivi = stato.soloSicure || stato.rischio !== "tutti" ||
                       stato.categoria !== "tutte" || !!stato.ricerca.trim();
    el.clearFilters.hidden = !filtriAttivi;
    el.searchClear.hidden = !stato.ricerca;
    el.btnPrune.classList.toggle("is-active", stato.soloSicure);
    el.btnPrune.setAttribute("aria-pressed", stato.soloSicure ? "true" : "false");
  }

  function aggiornaCard(id) {
    var card = el.grid.querySelector('[data-id="' + id + '"]');
    if (!card) return;
    var on = isSelezionata(id);
    var bottone = card.querySelector(".pick");
    card.classList.toggle("is-picked", on);
    if (bottone) {
      bottone.classList.toggle("is-on", on);
      bottone.setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  function aggiornaContatori() {
    var sicure = APP_DATI.filter(function (a) { return a.rischio === "sicura" && a.eliminabile; });
    var spazioSicure = sicure.reduce(function (t, a) { return t + a.spazio; }, 0);
    var selezionate = stato.selezionate.map(app).filter(Boolean);
    var spazioSelezionato = selezionate.reduce(function (t, a) { return t + a.spazio; }, 0);

    el.statSafe.textContent = sicure.length;

    var statSpaceText = formattaSpazio(spazioSicure);
    el.statSpace.innerHTML = statSpaceText.replace(/(MB|GB)$/, "<small>$1</small>");

    el.statSelected.innerHTML = selezionate.length
      ? selezionate.length + " <small>app · " + formattaSpazio(spazioSelezionato) + "</small>"
      : '<small>nessuna</small>';

    el.resetSelection.hidden = selezionate.length === 0;
    el.cartbar.hidden = selezionate.length === 0;
    el.cartValue.textContent = selezionate.length + " app · " + formattaSpazio(spazioSelezionato);
  }

  /* ---------- scheda dettaglio ---------- */

  function apriScheda(id) {
    var a = app(id);
    if (!a) return;

    var on = isSelezionata(id);
    var statoEliminazione = a.eliminabile
      ? '<span class="badge badge--sicura">Si può eliminare</span>'
      : '<span class="badge badge--lasciala">Non si può eliminare</span>';

    el.sheetBody.innerHTML =
      '<div class="sheet__top">' +
        '<span class="sheet__icon" aria-hidden="true">' + a.icona + '</span>' +
        '<div>' +
          '<h2 id="sheet-title">' + a.nome + '</h2>' +
          '<p class="sheet__sub">' + a.categoria + ' · ~' + formattaSpazio(a.spazio) + ' di spazio</p>' +
        '</div>' +
        '<button type="button" class="sheet__close" data-close aria-label="Chiudi scheda">&times;</button>' +
      '</div>' +

      '<div class="sheet__verdict">' +
        '<span class="badge badge--' + a.rischio + '">' + ETICHETTE[a.rischio] + '</span>' +
        statoEliminazione +
      '</div>' +

      '<div class="block">' +
        '<div class="block__title">Cosa fa</div>' +
        '<p>' + a.cosaFa + '</p>' +
      '</div>' +

      '<div class="block">' +
        '<div class="block__title">Cosa perdi se la togli</div>' +
        '<p>' + a.cosaPerdi + '</p>' +
      '</div>' +

      '<div class="block">' +
        '<div class="block__title">App collegate</div>' +
        '<ul>' + a.collegate.map(function (c) { return "<li>" + c + "</li>"; }).join("") + '</ul>' +
      '</div>' +

      '<div class="block">' +
        '<div class="block__title">Il consiglio di Prune</div>' +
        '<p>' + a.consiglio + '</p>' +
      '</div>' +

      '<div class="sheet__actions">' +
        '<button type="button" class="btn ' + (on ? "btn--ghost" : "btn--primary") + '" data-pick="' + a.id + '" aria-pressed="' + (on ? "true" : "false") + '">' +
          (on ? "Togli dalla lista" : "Segna come da togliere") +
        '</button>' +
        '<button type="button" class="btn btn--ghost" data-close>Chiudi</button>' +
      '</div>';

    if (typeof el.sheet.showModal === "function") {
      el.sheet.showModal();
    } else {
      el.sheet.setAttribute("open", "");
    }
  }

  function chiudiScheda() {
    if (typeof el.sheet.close === "function") {
      el.sheet.close();
    } else {
      el.sheet.removeAttribute("open");
    }
  }

  /* ---------- eventi ---------- */

  el.search.addEventListener("input", function () {
    stato.ricerca = el.search.value;
    render();
  });

  el.searchClear.addEventListener("click", function () {
    el.search.value = "";
    stato.ricerca = "";
    el.search.focus();
    render();
  });

  el.chips.addEventListener("click", function (e) {
    var chip = e.target.closest(".chip");
    if (!chip) return;
    stato.rischio = chip.dataset.risk;
    stato.soloSicure = false;
    Array.prototype.forEach.call(el.chips.children, function (c) {
      c.classList.toggle("is-active", c === chip);
    });
    render();
  });

  el.category.addEventListener("change", function () {
    stato.categoria = el.category.value;
    render();
  });

  el.sort.addEventListener("change", function () {
    stato.ordine = el.sort.value;
    render();
  });

  el.btnPrune.addEventListener("click", function () {
    stato.soloSicure = !stato.soloSicure;
    if (stato.soloSicure) {
      stato.rischio = "tutti";
      Array.prototype.forEach.call(el.chips.children, function (c) {
        c.classList.toggle("is-active", c.dataset.risk === "tutti");
      });
    }
    render();

    if (stato.soloSicure) {
      window.scrollTo({
        top: el.grid.getBoundingClientRect().top + window.pageYOffset - 190,
        behavior: "smooth"
      });
    }
  });

  el.clearFilters.addEventListener("click", function () {
    stato.ricerca = "";
    stato.rischio = "tutti";
    stato.categoria = "tutte";
    stato.soloSicure = false;
    el.search.value = "";
    el.category.value = "tutte";
    Array.prototype.forEach.call(el.chips.children, function (c) {
      c.classList.toggle("is-active", c.dataset.risk === "tutti");
    });
    render();
  });

  el.grid.addEventListener("click", function (e) {
    var pick = e.target.closest("[data-pick]");
    if (pick) {
      e.stopPropagation();
      toggleSelezione(pick.dataset.pick);
      return;
    }
    var card = e.target.closest(".card");
    if (card) apriScheda(card.dataset.id);
  });

  el.grid.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    var card = e.target.closest(".card");
    if (!card || e.target.closest("[data-pick]")) return;
    e.preventDefault();
    apriScheda(card.dataset.id);
  });

  el.sheet.addEventListener("click", function (e) {
    if (e.target.closest("[data-close]")) {
      chiudiScheda();
      return;
    }
    var pick = e.target.closest("[data-pick]");
    if (pick) {
      toggleSelezione(pick.dataset.pick);
      apriScheda(pick.dataset.pick);
      return;
    }
    if (e.target === el.sheet) chiudiScheda();
  });

  el.resetSelection.addEventListener("click", function () {
    stato.selezionate = [];
    salvaSelezioni();
    aggiornaContatori();
    render();
  });

  el.clearSelection.addEventListener("click", function () {
    stato.selezionate = [];
    salvaSelezioni();
    aggiornaContatori();
    render();
  });

  el.review.addEventListener("click", function () {
    stato.ricerca = "";
    stato.rischio = "tutti";
    stato.categoria = "tutte";
    stato.soloSicure = false;
    var id = stato.selezionate[0];
    if (id) apriScheda(id);
  });

  /* ---------- avvio ---------- */

  function popolaCategorie() {
    var categorie = APP_DATI.map(function (a) { return a.categoria; })
      .filter(function (c, i, arr) { return arr.indexOf(c) === i; })
      .sort(function (a, b) { return a.localeCompare(b, "it"); });

    categorie.forEach(function (c) {
      var opzione = document.createElement("option");
      opzione.value = c;
      opzione.textContent = c;
      el.category.appendChild(opzione);
    });
  }

  caricaSelezioni();
  popolaCategorie();
  render();
  aggiornaContatori();
})();
