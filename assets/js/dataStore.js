// Warstwa danych na etap bez backendu — trzyma wszystko w localStorage, ale każda
// funkcja jest async i zwraca dokładnie taki kształt danych, jaki docelowo zwróci
// prawdziwy endpoint. Dzięki temu podmiana na fetch() później nie zmieni wywołań
// w auditFlow.js / auditHistory.js — zmieni się tylko treść tego pliku.

import { CHECKLISTS, LEVELS, QUESTIONS } from "./checklistCatalog.js";

const STORAGE_KEYS = {
  clients: "five_s.clients",
  areas: "five_s.areas",
  people: "five_s.people",
  assignments: "five_s.assignments",
  audits: "five_s.audits",
  migrations: "five_s.migrations",
};

// Dane startowe odtworzone ze zrzutu arkusza Excel przekazanego przez użytkownika —
// wyłącznie po to, żeby formularz miał czym się wypełnić podczas budowy UI. Docelowo
// klienci/obszary/osoby i bieżące przypisania będą edytowalne (ekran admina), więc
// nieścisłości w tym seedzie (np. dokładne nazwiska pod konkretnym obszarem) nie są
// krytyczne — łatwo je poprawić bez zmiany struktury.
const SEED_CLIENTS = [
  { id: "3m", name: "3M" },
  { id: "solventum", name: "Solventum" },
  { id: "fujitsu", name: "Fujitsu" },
];

const SEED_AREAS = [
  { id: "vas-cp", clientId: "3m", name: "VAS/CP", active: true },
  {
    id: "kitting-converting",
    clientId: "3m",
    name: "Kitting & Converting",
    active: true,
  },
  {
    id: "tory-regaly",
    clientId: "3m",
    name: "Tory, tory pod AS, regały do pickingu",
    active: true,
  },
  { id: "foliowanie", clientId: "3m", name: "Foliowanie", active: true },
  {
    id: "rampy",
    clientId: "3m",
    name: "Rampy rozładunkowe / załadunkowe",
    active: true,
  },
  {
    id: "temperatura",
    clientId: "3m",
    name: "Temperatura kontrolowana",
    active: true,
  },
  {
    id: "przepakowywanie",
    clientId: "3m",
    name: "Przepakowanie uszkodzeń",
    active: true,
  },
  {
    id: "parking-wozki",
    clientId: "3m",
    name: "Parking dla wózków, akumulatorownia",
    active: true,
  },
  { id: "kontrola", clientId: "3m", name: "Kontrola", active: true },
  {
    id: "sortowanie-odpadow",
    clientId: "3m",
    name: "Sortowanie odpadów",
    active: true,
  },
  { id: "cross-dock", clientId: "3m", name: "Cross-dock", active: true },
  { id: "sortowanie-m3", clientId: "3m", name: "Sortowanie M3", active: true },
  {
    id: "robieznosci-kz",
    clientId: "3m",
    name: "Rozbieżności",
    active: true,
  },
  {
    id: "skladowanie-palet",
    clientId: "3m",
    name: "Składowanie pustych palet",
    active: true,
  },
  {
    id: "materialy-koloryt",
    clientId: "3m",
    name: "Materiały magazynowe + Koloryt",
    active: true,
  },
  // Antresola i Zwroty + kreowanie doszły z arkusza kryteriów 5S. Razem 3M ma 17 stref —
  // dokładnie tyle, ile list kontrolnych w checklistCatalog.js.
  { id: "antresola", clientId: "3m", name: "Antresola", active: true },
  {
    id: "zwroty-kreowanie",
    clientId: "3m",
    name: "Zwroty + kreowanie",
    active: true,
  },
  {
    id: "steri-gas",
    clientId: "solventum",
    name: "Steri Gas",
    active: true,
  },
  {
    id: "solventum-magazyn",
    clientId: "solventum",
    name: "Solventum",
    active: true,
  },
  {
    id: "fujitsu-akumulatorownia",
    clientId: "fujitsu",
    name: "Akumulatorownia",
    active: true,
  },
  { id: "fujitsu-inbound", clientId: "fujitsu", name: "Inbound", active: true },
  {
    id: "fujitsu-spare-parts",
    clientId: "fujitsu",
    name: "Spare parts",
    active: true,
  },
  {
    id: "fujitsu-klimatherm",
    clientId: "fujitsu",
    name: "Klimatherm",
    active: true,
  },
  { id: "fujitsu-outbound", clientId: "fujitsu", name: "Outbound", active: true },
  {
    id: "fujitsu-dystrybucja",
    clientId: "fujitsu",
    name: "Dystrybucja",
    active: true,
  },
];

const SEED_PEOPLE = [
  { id: "lukasz-palka", name: "Łukasz Pałka", active: true },
  { id: "olga-foltyn", name: "Olga Foltyn", active: true },
  { id: "grzegorz-szatan", name: "Grzegorz Szatan", active: true },
  { id: "michal-kisiel", name: "Michał Kisiel", active: true },
  { id: "rafal-skowron", name: "Rafał Skowron", active: true },
];

// Bieżące przypisania obszar → osoba (obowiazujeDo: null = wciąż aktualne). To jedyna
// tabela, którą przyszły ekran admina będzie modyfikował przy każdej roszadzie —
// zapisy w five_s.audits mają własny, niezależny snapshot personId.
const SEED_ASSIGNMENTS = [
  {
    areaId: "vas-cp",
    personId: "lukasz-palka",
    obowiazujeOd: null,
    obowiazujeDo: null,
  },
  {
    areaId: "kitting-converting",
    personId: "olga-foltyn",
    obowiazujeOd: null,
    obowiazujeDo: null,
  },
  {
    areaId: "tory-regaly",
    personId: "lukasz-palka",
    obowiazujeOd: null,
    obowiazujeDo: null,
  },
  {
    areaId: "foliowanie",
    personId: "grzegorz-szatan",
    obowiazujeOd: null,
    obowiazujeDo: null,
  },
  {
    areaId: "rampy",
    personId: "lukasz-palka",
    obowiazujeOd: null,
    obowiazujeDo: null,
  },
  {
    areaId: "temperatura",
    personId: "lukasz-palka",
    obowiazujeOd: null,
    obowiazujeDo: null,
  },
  {
    areaId: "przepakowywanie",
    personId: "michal-kisiel",
    obowiazujeOd: null,
    obowiazujeDo: null,
  },
  {
    areaId: "parking-wozki",
    personId: "lukasz-palka",
    obowiazujeOd: null,
    obowiazujeDo: null,
  },
  {
    areaId: "kontrola",
    personId: "grzegorz-szatan",
    obowiazujeOd: null,
    obowiazujeDo: null,
  },
  {
    areaId: "sortowanie-odpadow",
    personId: "grzegorz-szatan",
    obowiazujeOd: null,
    obowiazujeDo: null,
  },
  {
    areaId: "cross-dock",
    personId: "michal-kisiel",
    obowiazujeOd: null,
    obowiazujeDo: null,
  },
  {
    areaId: "sortowanie-m3",
    personId: "michal-kisiel",
    obowiazujeOd: null,
    obowiazujeDo: null,
  },
  {
    areaId: "robieznosci-kz",
    personId: "michal-kisiel",
    obowiazujeOd: null,
    obowiazujeDo: null,
  },
  {
    areaId: "skladowanie-palet",
    personId: "grzegorz-szatan",
    obowiazujeOd: null,
    obowiazujeDo: null,
  },
  {
    areaId: "materialy-koloryt",
    personId: "rafal-skowron",
    obowiazujeOd: null,
    obowiazujeDo: null,
  },
  {
    areaId: "steri-gas",
    personId: "michal-kisiel",
    obowiazujeOd: null,
    obowiazujeDo: null,
  },
  {
    areaId: "solventum-magazyn",
    personId: "lukasz-palka",
    obowiazujeOd: null,
    obowiazujeDo: null,
  },
];

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function seedIfEmpty(key, seedValue) {
  if (localStorage.getItem(key) === null) {
    writeJson(key, seedValue);
  }
}

// seedIfEmpty nie ruszy już zapisanej listy, więc klienci/strefy dopisane do seeda
// później (np. z arkusza kryteriów) trzeba dołożyć osobno — tylko brakujące id, bez
// nadpisywania nazw/statusów zmienionych w panelu admina.
function addMissingSeedRecords(key, seedValue) {
  const records = readJson(key, []);
  const known = new Set(records.map((r) => r.id));
  const missing = seedValue.filter((r) => !known.has(r.id));
  if (missing.length > 0) {
    writeJson(key, [...records, ...missing]);
  }
}

// Jednorazowe poprawki danych już zapisanych w localStorage (każda wykonuje się raz,
// id trafia do five_s.migrations). Kolejne dopisujemy na końcu listy, nigdy nie edytujemy
// już wypuszczonych.
const MIGRATIONS = [
  {
    // Lista stref 3M wyrównana do arkusza kryteriów 5S (17 stref). "AS" nie jest osobną
    // strefą (wchodzi w "Tory, tory pod AS…") — dezaktywacja zamiast usunięcia, bo mogą
    // się do niej odwoływać stare wpisy audytu.
    id: "2026-09-24-strefy-3m-wg-arkusza",
    run() {
      const renames = {
        przepakowywanie: "Przepakowanie uszkodzeń",
        "robieznosci-kz": "Rozbieżności",
      };
      const areas = readJson(STORAGE_KEYS.areas, []).map((area) => {
        if (area.id === "as") return { ...area, active: false };
        if (renames[area.id]) return { ...area, name: renames[area.id] };
        return area;
      });
      writeJson(STORAGE_KEYS.areas, areas);
    },
  },
];

function runMigrations() {
  const applied = new Set(readJson(STORAGE_KEYS.migrations, []));
  MIGRATIONS.filter((m) => !applied.has(m.id)).forEach((m) => {
    m.run();
    applied.add(m.id);
  });
  writeJson(STORAGE_KEYS.migrations, [...applied]);
}

function seedAll() {
  seedIfEmpty(STORAGE_KEYS.clients, SEED_CLIENTS);
  seedIfEmpty(STORAGE_KEYS.areas, SEED_AREAS);
  seedIfEmpty(STORAGE_KEYS.people, SEED_PEOPLE);
  seedIfEmpty(STORAGE_KEYS.assignments, SEED_ASSIGNMENTS);
  seedIfEmpty(STORAGE_KEYS.audits, []);
  addMissingSeedRecords(STORAGE_KEYS.clients, SEED_CLIENTS);
  addMissingSeedRecords(STORAGE_KEYS.areas, SEED_AREAS);
  runMigrations();
}

seedAll();

function newId() {
  return crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export async function getClients() {
  return readJson(STORAGE_KEYS.clients, []);
}

export async function getAreas() {
  return readJson(STORAGE_KEYS.areas, []);
}

export async function getPeople() {
  return readJson(STORAGE_KEYS.people, []);
}

// Lista kontrolna strefy rozwinięta do gotowych tekstów pytań, pogrupowana po poziomach
// 1S–5S. null = strefa nie ma (jeszcze) listy pytań w arkuszu kryteriów.
export async function getChecklist(areaId) {
  const source = CHECKLISTS[areaId];
  if (!source) return null;
  return {
    areaId,
    title: source.title,
    levels: LEVELS.map((level) => ({
      ...level,
      questions: source.levels[level.id].map((key) => ({ key, text: QUESTIONS[key] })),
    })),
  };
}

export async function getChecklistAreaIds() {
  return Object.keys(CHECKLISTS);
}

export async function getCurrentAssignment(areaId) {
  const assignments = readJson(STORAGE_KEYS.assignments, []);
  const current = assignments.find(
    (a) => a.areaId === areaId && !a.obowiazujeDo,
  );
  return current ? current.personId : null;
}

// from/to to daty w formacie "YYYY-MM-DD" (włącznie) — ten sam format co pole date
// każdego wpisu, więc filtr to zwykłe porównanie stringów.
export async function getAuditEntries({ from, to, areaId, personId } = {}) {
  const audits = readJson(STORAGE_KEYS.audits, []);
  return audits.filter(
    (entry) =>
      (!from || entry.date >= from) &&
      (!to || entry.date <= to) &&
      (!areaId || entry.areaId === areaId) &&
      (!personId || entry.personId === personId),
  );
}

// Wpis audytu. Wspólne pola (czyta je dashboard): date, areaId, personId, score,
// comment, enteredBy, enteredAt. Wpis z formularza pytań (source: "checklist") ma
// dodatkowo: clientId, achievedLevelId, failedLevelId, levelResults[] i answers[]
// ({ questionKey, levelId, number, text, answer, comment }) — tekst pytania jako snapshot,
// bo katalog pytań może się później zmienić.
export async function saveAuditEntry(entry) {
  const audits = readJson(STORAGE_KEYS.audits, []);
  const record = { id: newId(), ...entry };
  audits.push(record);
  writeJson(STORAGE_KEYS.audits, audits);
  return record;
}

export async function deleteAuditEntry(id) {
  const audits = readJson(STORAGE_KEYS.audits, []);
  writeJson(
    STORAGE_KEYS.audits,
    audits.filter((entry) => entry.id !== id),
  );
}

// --- Panel admina: obszary, osoby, przypisania (roszada) ---
// Twarde usuwanie nie wchodzi w grę — istniejące wpisy audytu odwołują się do
// areaId/personId. Zamiast tego obszar/osoba dostają active:false i znikają
// tylko z wyboru stref (patrz filtr w auditFlow.js), historia zostaje nietknięta.

export async function addArea({ clientId, name }) {
  const areas = readJson(STORAGE_KEYS.areas, []);
  const record = { id: newId(), clientId, name, active: true };
  areas.push(record);
  writeJson(STORAGE_KEYS.areas, areas);
  return record;
}

export async function updateArea(id, patch) {
  const areas = readJson(STORAGE_KEYS.areas, []);
  const next = areas.map((area) => (area.id === id ? { ...area, ...patch } : area));
  writeJson(STORAGE_KEYS.areas, next);
}

export async function setAreaActive(id, active) {
  await updateArea(id, { active });
}

export async function addPerson({ name }) {
  const people = readJson(STORAGE_KEYS.people, []);
  const record = { id: newId(), name, active: true };
  people.push(record);
  writeJson(STORAGE_KEYS.people, people);
  return record;
}

export async function updatePerson(id, patch) {
  const people = readJson(STORAGE_KEYS.people, []);
  const next = people.map((person) => (person.id === id ? { ...person, ...patch } : person));
  writeJson(STORAGE_KEYS.people, next);
}

export async function setPersonActive(id, active) {
  await updatePerson(id, { active });
}

// Zwraca bieżące przypisanie dla KAŻDEGO obszaru naraz — panel admina renderuje
// tabelę roszady jednym wywołaniem zamiast odpytywać getCurrentAssignment w pętli.
export async function getCurrentAssignments() {
  const assignments = readJson(STORAGE_KEYS.assignments, []);
  return assignments
    .filter((a) => !a.obowiazujeDo)
    .map((a) => ({ areaId: a.areaId, personId: a.personId, obowiazujeOd: a.obowiazujeOd }));
}

// Narzędzie do roszady: zamyka dotychczasowe bieżące przypisanie danego obszaru
// (obowiazujeDo = effectiveDateStr) i otwiera nowe od tej samej daty. Stare wpisy
// audytu (five_s.audits) mają własny snapshot personId, więc ich to nie dotyczy.
export async function setCurrentAssignment(areaId, personId, effectiveDateStr) {
  const assignments = readJson(STORAGE_KEYS.assignments, []);
  assignments.forEach((a) => {
    if (a.areaId === areaId && !a.obowiazujeDo) {
      a.obowiazujeDo = effectiveDateStr;
    }
  });
  assignments.push({
    areaId,
    personId,
    obowiazujeOd: effectiveDateStr,
    obowiazujeDo: null,
  });
  writeJson(STORAGE_KEYS.assignments, assignments);
}
