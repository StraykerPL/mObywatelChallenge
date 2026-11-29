"use strict";

const main = document.querySelector("#main");
const profile = document.querySelector("#profile");
const scenario = document.querySelector("#scenario");
const settingsDialog = document.querySelector("#settings-dialog");
const dialog = document.querySelector("#district-dialog");
const districtNumber = document.querySelector("#district-number");
const municipality = document.querySelector("#municipality");
const municipalityResults = document.querySelector("#municipality-results");
const dateLabel = new Intl.DateTimeFormat("pl-PL", { dateStyle: "long", timeZone: "UTC" });
const retrievalLabel = new Intl.DateTimeFormat("pl-PL", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Warsaw" });

const htmlEntities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (letter) => htmlEntities[letter]);
const normalize = (value) => value.toLocaleLowerCase("pl").normalize("NFD").replace(/\p{Diacritic}/gu, "").replaceAll("ł", "l").trim();
const formatDate = (value) => dateLabel.format(new Date(`${value.slice(0, 10)}T00:00:00Z`));
const voteHref = (vote) => `#glosowanie/${voteKey(vote)}`;
const button = (label, action, style = "button") => `<button class="${style}" type="button" data-action="${action}">${label}</button>`;

profile.value = readSession("profile", "13");
scenario.value = readSession("scenario", "normal");
let manualDistrict = readSession("district", null);
let sittingFilter = "";
let subjectFilter = "";
let activeVote = null;
let catalog = [];
let municipalityMatches = [];

function defaultDistrict() {
  return voterRegister.constituency(profile.value);
}

function backLink(href, label) {
  return `<a class="back-link" href="${href}">${label}</a>`;
}

function servicesView() {
  return `<div class="title-block"><h1>Usługi</h1></div>
    <ul class="list service-list">
      <li><a class="service-row" href="#glosowania">
        <span class="service-icon"><span class="icon icon-parliament" aria-hidden="true"></span></span>
        <div><h2>Głosowania Sejmu</h2><p>Sprawdź wyniki i głosy posłów z Twojego okręgu.</p></div>
      </a></li>
      <li><a class="service-row" href="#wybory">
        <span class="service-icon elections"><span class="icon icon-ballot" aria-hidden="true"></span></span>
        <div><h2>Wybory</h2><p>Sprawdź okręg Sejmu w przykładowym profilu.</p></div>
      </a></li>
    </ul>`;
}

function electionsView() {
  const district = districtByNumber.get(defaultDistrict());
  const status = district ? `Okręg ${district.number} · ${escapeHtml(district.name)}` : "Brak przypisanego okręgu Sejmu.";
  return `${backLink("#uslugi", "Usługi")}
    <div class="title-block"><h1>Wybory</h1></div>
    <section class="panel stack">
      <h2>Przykładowy profil w Centralnym Rejestrze Wyborców</h2>
      <p>${status}</p>
    </section>`;
}

function documentsView() {
  return `<div class="title-block"><h1>Dokumenty</h1></div>
    <section class="panel"><h2>mDowód</h2><p class="lede">Przykładowa karta dokumentu.</p></section>`;
}

function notice(message, timestamp) {
  const saved = timestamp ? ` <span class="records-date">Pobrano ${retrievalLabel.format(new Date(timestamp))}.</span>` : "";
  return `<div class="notice"><p role="status">${message}${saved}</p>${button("Spróbuj ponownie", "retry", "text-button")}</div>`;
}

function catalogView() {
  const result = refreshCatalog(scenario.value === "catalog");
  catalog = result.data ?? [];
  const sittings = [...new Set(catalog.map(({ sitting }) => sitting))].sort((a, b) => b - a);
  return `${backLink("#uslugi", "Usługi")}
    <div class="title-block">
      <p class="eyebrow">Sejm · 10. kadencja</p>
      <h1>Głosowania Sejmu</h1>
      <p class="lede">Wyniki wybranych głosowań plenarnych oraz głosy posłów z Twojego okręgu.</p>
    </div>
    <div class="stack">
      ${result.stale ? notice(result.data ? "Wyświetlamy zapisaną listę głosowań." : "Lista głosowań jest chwilowo niedostępna.", result.retrievedAt) : ""}
      ${result.data ? `<div class="panel filters">
        <div>
          <label for="subject-filter">Temat głosowania</label>
          <input id="subject-filter" type="search" placeholder="Wpisz temat głosowania" value="${escapeHtml(subjectFilter)}" aria-controls="vote-items">
        </div>
        <div>
          <label for="sitting-filter">Posiedzenie</label>
          <select id="sitting-filter" aria-controls="vote-items">
            <option value="">Wszystkie posiedzenia</option>
            ${sittings.map((number) => `<option value="${number}" ${String(number) === sittingFilter ? "selected" : ""}>Posiedzenie nr ${number}</option>`).join("")}
          </select>
        </div>
      </div>
      <section aria-labelledby="vote-list-title">
        <div class="results-head">
          <h2 id="vote-list-title">Wyniki głosowań</h2>
          <span id="vote-count" class="muted" role="status"></span>
        </div>
        <div id="vote-items"></div>
        <p class="records-date">Migawka danych z ${formatDate(retrievedAt)}.</p>
      </section>` : ""}
    </div>`;
}

function voteListTitle(vote) {
  const description = vote.description?.trim();
  const agendaTitle = vote.title?.trim().replace(/^Pkt\.\s*\d+\s+/i, "");
  const genericDescription = /^wniosek z druku\b/i.test(description ?? "");
  const title = vote.motion?.trim() || (genericDescription ? agendaTitle : description) || voteSubject(vote);
  return title.charAt(0).toLocaleUpperCase("pl") + title.slice(1);
}

function renderVoteItems() {
  const container = document.querySelector("#vote-items");
  if (!container) return;
  const query = normalize(subjectFilter);
  const results = catalog.map((vote) => ({ vote, title: voteListTitle(vote) })).filter(({ vote, title }) =>
    (!sittingFilter || String(vote.sitting) === sittingFilter) &&
    [title, voteSubject(vote), vote.title, vote.description].some((text) => text && normalize(text).includes(query)));
  document.querySelector("#vote-count").textContent = `Liczba głosowań: ${results.length}`;
  container.innerHTML = results.length ? `<ul class="list vote-list">
    ${results.map(({ vote, title }) => `<li><a href="${voteHref(vote)}">
        <div><strong>${escapeHtml(title)}</strong>
        <span class="vote-meta">Posiedzenie nr ${vote.sitting} · Głosowanie nr ${vote.votingNumber}</span>
        <time class="vote-date" datetime="${vote.date}">${formatDate(vote.date)}</time></div>
      </a></li>`).join("")}
  </ul>` : '<p class="panel">Brak głosowań pasujących do wyszukiwania.</p>';
}

function countsView(values, getValue, includeUnknown = false) {
  const categories = includeUnknown ? voteCategories : voteCategories.slice(0, 4);
  return `<dl class="counts">${categories.map(({ id, label, field }) =>
    `<div class="count ${id}"><dt>${label}</dt><dd>${getValue(values, id, field)}</dd></div>`).join("")}</dl>`;
}

function nationalView(vote) {
  const result = refreshResult(vote, scenario.value === "detail");
  const published = result.data;
  const display = published && voteCategories.slice(0, 4).every(({ field }) => Number.isInteger(published[field])) &&
    Number.isInteger(published.totalVoted);
  return `<section class="panel" aria-labelledby="national-title">
    <div class="heading-row">
      <h2 id="national-title">Wynik Sejmu</h2>
      ${published?.decision ? `<span class="tag">${escapeHtml(published.decision)}</span>` : ""}
    </div>
    ${result.stale || !display ? notice(display ? "Wyświetlamy zapisany wynik Sejmu." : "Wynik Sejmu jest chwilowo niedostępny.", display ? result.retrievedAt : null) : ""}
    ${display ? countsView(published, (values, id, field) => values[field]) : ""}
    ${display ? `<p class="summary-line">Oddano głosów <strong>${published.totalVoted}</strong></p>` : ""}
  </section>`;
}

function localView(vote) {
  const assigned = defaultDistrict();
  const district = districtByNumber.get(manualDistrict ?? assigned);
  const title = `<h2 id="local-title">Posłowie z Twojego okręgu</h2>`;
  if (!district) {
    return `<section class="panel" aria-labelledby="local-title">
      <div class="heading-row">${title}${button("Wybierz okręg", "district")}</div>
      <p>Brak przypisanego okręgu Sejmu. Wybierz okręg, aby zobaczyć głosy posłów.</p>
    </section>`;
  }

  const result = refreshLocal(vote, scenario.value);
  const breakdown = result.data ? localBreakdown(vote, district, result.data) : null;
  const labels = Object.fromEntries(voteCategories.map(({ id, label }) => [id, label]));
  return `<section class="panel" aria-labelledby="local-title">
    <div class="heading-row">
      <div>
        ${title}
        <p class="district-name">Okręg ${district.number} · ${escapeHtml(district.name)}</p>
        ${manualDistrict !== null ? '<span class="tag">Wybrany okręg</span>' : ""}
      </div>
      <div class="district-actions">
        ${assigned && manualDistrict !== null ? button("Wróć do mojego okręgu", "reset-district", "text-button") : ""}
        ${button("Zmień okręg", "district")}
      </div>
    </div>
    ${result.stale ? notice(breakdown ? "Wyświetlamy zapisane głosy posłów." : "Głosy posłów z tego okręgu są chwilowo niedostępne.", result.retrievedAt) : ""}
    ${breakdown ? `
      ${countsView(breakdown.counts, (values, id) => values[id], breakdown.counts.unknown > 0)}
      <div class="summary-line">
        <p>Zapisane statusy: <strong>${breakdown.recorded}${breakdown.eligible !== null ? ` z ${breakdown.eligible}` : ""}</strong></p>
        ${breakdown.partial ? '<span class="tag warning">Dane częściowe</span>' : ""}
      </div>
      ${breakdown.members.length ? `
        <p class="muted member-list-note">Kluby i koła według wykazu posłów w migawce danych.</p>
        <ul class="list members">
          ${breakdown.members.map(({ name, club, status }) => `<li>
            <div>${escapeHtml(name)}<small>${escapeHtml(club === "niez." ? "Poza klubem i kołem" : club ?? "Brak danych o przynależności")}</small></div>
            <span class="${status}">${labels[status]}</span>
          </li>`).join("")}
        </ul>` : '<p class="lede">Brak potwierdzonych wpisów posłów z tego okręgu.</p>'}
    ` : ""}
  </section>`;
}

function voteView(vote) {
  const subject = voteSubject(vote);
  const wording = [...new Set([vote.title, vote.motion ?? vote.description].filter((text) => text && text !== subject))];
  return `${backLink("#glosowania", "Głosowania Sejmu")}
    <header class="title-block">
      <p class="eyebrow">Sejm · 10. kadencja</p>
      <p class="vote-meta vote-context">Posiedzenie nr ${vote.sitting} · Głosowanie nr ${vote.votingNumber} · <time datetime="${vote.date}">${formatDate(vote.date)}</time></p>
      <h1 class="vote-subject">${escapeHtml(subject)}</h1>
      ${wording.length ? `<div class="motion">${wording.map((text) => `<p>${escapeHtml(text)}</p>`).join("")}</div>` : ""}
    </header>
    ${isStandardVote(vote) ? `<div class="stack">${nationalView(vote)}${localView(vote)}</div>` :
      `<section class="panel stack">
        <h2>Głosowanie z listy</h2>
        <p>Migawka danych zawiera opis tego głosowania. Brak wyników poszczególnych kandydatów.</p>
      </section>`}
  `;
}

function render({ focus = false } = {}) {
  const route = location.hash.slice(1);
  const parts = /^glosowanie\/(10)\/(\d+)\/(\d+)$/.exec(route);
  activeVote = parts ? sejm.votings(Number(parts[1]), Number(parts[2])).find((vote) => vote.votingNumber === Number(parts[3])) : null;
  const views = {
    uslugi: servicesView,
    dokumenty: documentsView,
    wybory: electionsView,
    glosowania: catalogView,
  };
  const missingVote = () => `${backLink("#glosowania", "Głosowania Sejmu")}
    <div class="title-block"><h1>Głosowanie niedostępne</h1></div>
    <p class="panel">Brak tego głosowania w migawce danych.</p>`;
  const view = activeVote ? () => voteView(activeVote)
    : parts ? missingVote
    : Object.hasOwn(views, route) ? views[route] : documentsView;
  const documentsNav = document.querySelector("#nav-documents");
  const servicesNav = document.querySelector("#nav-services");
  if (view === documentsView) {
    documentsNav.setAttribute("aria-current", "page");
    servicesNav.removeAttribute("aria-current");
  } else {
    documentsNav.removeAttribute("aria-current");
    servicesNav.setAttribute("aria-current", view === servicesView ? "page" : "location");
  }
  main.innerHTML = view();
  renderVoteItems();
  if (focus) {
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
}

function renderMunicipalities() {
  const query = normalize(municipality.value);
  municipalityMatches = [];
  if (!query) {
    municipalityResults.replaceChildren();
    return;
  }
  const matches = municipalDirectory.list().filter((place) => normalize(place.name).includes(query));
  matches.sort((a, b) => Number(normalize(b.name) === query) - Number(normalize(a.name) === query) ||
    a.name.localeCompare(b.name, "pl") || a.county.localeCompare(b.county, "pl") ||
    a.voivodeship.localeCompare(b.voivodeship, "pl"));
  municipalityMatches = matches.slice(0, 20);
  municipalityResults.innerHTML = matches.length ? `
    <ul class="list municipality-results">
      ${municipalityMatches.map((place, index) => {
        const district = districtForMunicipality(activeVote.term, place.teryt);
        const label = `<strong>${escapeHtml(place.name)}</strong>
          <small>${escapeHtml(place.type)} · powiat ${escapeHtml(place.county)} · woj. ${escapeHtml(place.voivodeship)}</small>
          <small>${district ? `Okręg ${district.number} · ${escapeHtml(district.name)}` : "Brak jednoznacznego okręgu. Użyj wyboru według numeru."}</small>`;
        return `<li>${district ?
          `<button class="municipality-row" type="button" data-place="${index}">${label}</button>` :
          `<span class="municipality-row">${label}</span>`}</li>`;
      }).join("")}
    </ul>
    ${matches.length > municipalityMatches.length ? '<p class="records-date">Zawęź wyszukiwanie, aby zobaczyć kolejne gminy.</p>' : ""}
  ` : '<p>Brak pasujących gmin. Sprawdź nazwę albo wybierz okręg według numeru.</p>';
}

function chooseDistrict(number) {
  if (!districtByNumber.has(number)) return;
  manualDistrict = number;
  writeSession("district", manualDistrict);
  dialog.close();
  render();
  main.querySelector('[data-action="district"]')?.focus();
}

function resetDistrict() {
  manualDistrict = null;
  writeSession("district", manualDistrict);
}

main.addEventListener("click", (event) => {
  const control = event.target.closest("button[data-action]");
  if (!control) return;
  if (control.dataset.action === "district") {
    districtNumber.value = manualDistrict ?? defaultDistrict() ?? "";
    municipality.value = "";
    renderMunicipalities();
    dialog.showModal();
    districtNumber.focus();
  }
  if (control.dataset.action === "reset-district") {
    resetDistrict();
    render();
    main.querySelector('[data-action="district"]')?.focus();
  }
  if (control.dataset.action === "retry") {
    const retryIndex = [...main.querySelectorAll('[data-action="retry"]')].indexOf(control);
    render();
    (main.querySelectorAll('[data-action="retry"]')[retryIndex] ?? main).focus({ preventScroll: true });
  }
});

main.addEventListener("input", (event) => {
  if (event.target.id !== "subject-filter") return;
  subjectFilter = event.target.value;
  renderVoteItems();
});

main.addEventListener("change", (event) => {
  if (event.target.id !== "sitting-filter") return;
  sittingFilter = event.target.value;
  renderVoteItems();
});

districtNumber.innerHTML = '<option value="">Wybierz numer okręgu</option>' +
  snapshot.districts.map(({ number, name }) => `<option value="${number}">${number} · ${escapeHtml(name)}</option>`).join("");

document.querySelector("#district-form").addEventListener("submit", (event) => {
  event.preventDefault();
  chooseDistrict(Number(districtNumber.value));
});

municipality.addEventListener("input", renderMunicipalities);
municipalityResults.addEventListener("click", (event) => {
  const control = event.target.closest("button[data-place]");
  if (!control || !activeVote) return;
  const place = municipalityMatches[Number(control.dataset.place)];
  const district = place && districtForMunicipality(activeVote.term, place.teryt);
  if (district) chooseDistrict(district.number);
});

profile.addEventListener("change", () => {
  writeSession("profile", profile.value);
  resetDistrict();
  render();
});
scenario.addEventListener("change", () => {
  writeSession("scenario", scenario.value);
  render();
});
document.querySelector("#open-settings").addEventListener("click", () => settingsDialog.showModal());
document.querySelector(".skip-link").addEventListener("click", (event) => {
  event.preventDefault();
  main.focus();
});
window.addEventListener("hashchange", () => {
  if (dialog.open) dialog.close();
  if (settingsDialog.open) settingsDialog.close();
  render({ focus: true });
});

render();
