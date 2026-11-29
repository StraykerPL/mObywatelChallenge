"use strict";

const TERM = 10;
const voteKey = ({ term, sitting, votingNumber }) => `${term}/${sitting}/${votingNumber}`;
const voteSubject = ({ topic, description, title }) => topic?.trim() || description?.trim() || title?.trim() || "Głosowanie bez tytułu";
const isStandardVote = (vote) => vote.kind === "ELECTRONIC";
const districtByNumber = new Map(snapshot.districts.map((district) => [district.number, district]));
const clubByMemberId = new Map(snapshot.roster.map(({ id, club }) => [id, club]));
const { retrievedAt } = snapshot;
const cache = new Map();

function readSession(key, fallback) {
  try {
    return JSON.parse(sessionStorage.getItem(`sejm:${key}`)) ?? fallback;
  } catch {
    return fallback;
  }
}

function writeSession(key, value) {
  try {
    sessionStorage.setItem(`sejm:${key}`, JSON.stringify(value));
  } catch {
    // The app still works when the browser disables session storage.
  }
}

function refresh(key, unavailable, load) {
  if (!unavailable) {
    const data = load();
    if (data != null) {
      const saved = { data, retrievedAt };
      cache.set(key, saved);
      writeSession(`saved/${key}`, saved);
      return { ...saved, stale: false };
    }
  }

  return { ...(cache.get(key) ?? readSession(`saved/${key}`, null)), stale: true };
}

// These adapters emulate the public endpoint boundaries using bundled data.
// Public reads accept only term, sitting and vote identifiers.
const sejm = {
  proceedings(term) {
    return term === TERM ? snapshot.proceedings : [];
  },
  votings(term, sitting) {
    return term === TERM ? snapshot.catalog[sitting] ?? [] : [];
  },
  voting(term, sitting, number) {
    return snapshot.details[voteKey({ term, sitting, votingNumber: number })];
  },
  members(term) {
    return term === TERM ? snapshot.roster : [];
  },
};

const voterRegister = {
  constituency(profile) {
    return districtByNumber.has(Number(profile)) ? Number(profile) : null;
  },
};

const municipalDirectory = {
  list() {
    return snapshot.municipalities;
  },
};

const countyLookup = new Map(snapshot.districts.flatMap((district) =>
  district.countyCodes.map((teryt) => [teryt, district.number])));

function districtForMunicipality(term, teryt) {
  if (term !== TERM || !/^\d{7}$/.test(teryt)) return null;
  // PKW's Sejm constituencies are made up of whole counties or cities with county rights.
  return districtByNumber.get(countyLookup.get(teryt.slice(0, 4))) ?? null;
}

function refreshCatalog(unavailable) {
  return refresh(`catalog/${TERM}`, unavailable, () => {
    const votes = sejm.proceedings(TERM).flatMap(({ number }) => sejm.votings(TERM, number));
    return votes.sort((a, b) => b.date.localeCompare(a.date) || b.sitting - a.sitting || b.votingNumber - a.votingNumber);
  });
}

function refreshResult(vote, unavailable) {
  return refresh(voteKey(vote), unavailable, () => {
    const result = sejm.voting(vote.term, vote.sitting, vote.votingNumber);
    if (!result) return null;
    const { votes, ...publishedResult } = result;
    return publishedResult;
  });
}

function refreshLocal(vote, scenario) {
  const local = refresh(`local/${voteKey(vote)}`, scenario === "detail" || scenario === "local", () => {
    const result = sejm.voting(vote.term, vote.sitting, vote.votingNumber);
    if (!Array.isArray(result?.votes)) return null;
    const { votes, ...published } = result;
    return { votes, roster: sejm.members(vote.term), published };
  });

  if (!local.data || scenario !== "partial") return local;
  // Simulate dropping a cast ballot for each demo district. Keep explicit absences.
  const missing = new Set([1, 13]); // Kraków and Warszawa public roster IDs
  return {
    ...local,
    data: { ...local.data, votes: local.data.votes.filter(({ MP, vote }) =>
      !missing.has(MP) || (vote !== "YES" && vote !== "NO" && vote !== "ABSTAIN")) },
  };
}

const voteCategories = [
  { id: "yes", label: "Za", field: "yes" },
  { id: "no", label: "Przeciw", field: "no" },
  { id: "abstain", label: "Wstrzymało się", field: "abstain" },
  { id: "absent", label: "Nie głosowało", field: "notParticipating" },
  { id: "unknown", label: "Brak danych" },
];

const categoryByStatus = new Map([
  ["YES", "yes"], ["NO", "no"], ["ABSTAIN", "abstain"],
  ["ABSENT", "absent"], ["NO_VOTE", "absent"],
]);

function eligibility(mp, vote, cast) {
  const date = vote.date.slice(0, 10);
  const start = mp.oathDate;
  const end = mp.mandateExpiryDate;
  if ((start && date < start) || (end && date > end)) return false;

  // The first day's bundled votes followed the swearing-in at the opening sitting.
  const inauguralOath = start === "2023-11-13" && vote.sitting === 1;
  const boundaryUnknown = !start || (!end && mp.active === false) ||
    (date === start && !inauguralOath) || date === end;
  return boundaryUnknown && !cast ? null : true;
}

function localBreakdown(vote, district, { votes, roster, published }) {
  const rosterById = new Map();
  const duplicateIds = new Set();
  for (const mp of roster) {
    if (rosterById.has(mp.id)) duplicateIds.add(mp.id);
    rosterById.set(mp.id, mp);
  }

  const statuses = new Map();
  for (const { MP, vote: status } of votes) {
    const category = categoryByStatus.get(status) ?? "unknown";
    const previous = statuses.get(MP);
    statuses.set(MP, previous == null || previous === category ? category : "unknown");
  }

  const members = [];
  const confirmedCounts = Object.fromEntries(voteCategories.map(({ id }) => [id, 0]));
  let rosterIncomplete = !roster.length || [...statuses.keys()].some((id) => !rosterById.has(id));
  let eligibleCountKnown = !rosterIncomplete;
  for (const mp of rosterById.values()) {
    const status = statuses.get(mp.id) ?? "unknown";
    const cast = status === "yes" || status === "no" || status === "abstain";
    const eligible = eligibility(mp, vote, cast);
    const validDistrict = districtByNumber.has(mp.districtNum);
    if (!validDistrict || duplicateIds.has(mp.id) || (eligible === false && cast)) {
      rosterIncomplete = true;
      if (!validDistrict || mp.districtNum === district.number || duplicateIds.has(mp.id)) eligibleCountKnown = false;
      continue;
    }
    if (mp.districtNum !== district.number) continue;
    if (eligible === null) {
      eligibleCountKnown = false;
      continue;
    }
    if (eligible) {
      // Saved sessions from older snapshots can lack the roster's club field.
      const club = mp.club ?? clubByMemberId.get(mp.id);
      members.push({ name: mp.firstLastName, sortName: mp.lastFirstName, club, status });
      confirmedCounts[status]++;
    }
  }

  if (members.length > district.seats) eligibleCountKnown = false;
  const recordCounts = Object.fromEntries(voteCategories.map(({ id }) => [id, 0]));
  for (const status of statuses.values()) recordCounts[status]++;
  const recordsIncomplete = voteCategories.some(({ id, field }) =>
    field && Number.isInteger(published[field]) && recordCounts[id] !== published[field]);
  members.sort((a, b) => a.sortName.localeCompare(b.sortName, "pl"));

  return {
    members,
    counts: confirmedCounts,
    eligible: eligibleCountKnown ? members.length : null,
    recorded: members.length - confirmedCounts.unknown,
    partial: rosterIncomplete || !eligibleCountKnown || recordsIncomplete || confirmedCounts.unknown > 0,
  };
}
