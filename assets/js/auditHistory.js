import * as dataStore from './dataStore.js';
import { LEVELS } from './checklistCatalog.js';
import { scoreTone } from './scoring.js';
import {
  startOfToday, addDays, toDateInputValue, fromDateInputValue, formatDatePl,
} from './dateUtils.js';

// Zakładka "Historia audytów": lista zapisanych audytów z filtrami i rozwijanymi
// szczegółami odpowiedzi. Wpisy sprzed formularza pytań (ręczne, bez `answers`) też się
// pokazują — tylko bez szczegółów. Renderowana od nowa przy każdym wejściu w zakładkę.

const DEFAULT_RANGE_DAYS = 30;
const COLUMN_COUNT = 9;

let clients = [];
let areas = [];
let clientsById = new Map();
let areasById = new Map();
let peopleById = new Map();
let expandedIds = new Set();
let wired = false;

export async function renderAuditHistory() {
  const [clientList, areaList, people] = await Promise.all([
    dataStore.getClients(),
    dataStore.getAreas(),
    dataStore.getPeople(),
  ]);
  clients = clientList;
  areas = areaList;
  clientsById = new Map(clients.map((c) => [c.id, c]));
  areasById = new Map(areas.map((a) => [a.id, a]));
  peopleById = new Map(people.map((p) => [p.id, p]));

  if (!wired) {
    wireFilters();
    wired = true;
  }
  renderClientOptions();
  renderAreaOptions();
  await renderList();
}

function wireFilters() {
  const today = startOfToday();
  document.getElementById('historyFromInput').value = toDateInputValue(addDays(today, -(DEFAULT_RANGE_DAYS - 1)));
  document.getElementById('historyToInput').value = toDateInputValue(today);

  ['historyFromInput', 'historyToInput', 'historyAreaSelect', 'historyIssuesOnly'].forEach((id) => {
    document.getElementById(id).addEventListener('change', () => renderList());
  });
  document.getElementById('historyClientSelect').addEventListener('change', () => {
    renderAreaOptions();
    renderList();
  });
}

// Opcje odtwarzane przy każdym wejściu (admin mógł dodać strefę), z zachowaniem wyboru.
function renderClientOptions() {
  const select = document.getElementById('historyClientSelect');
  const selected = select.value;
  select.replaceChildren(new Option('Wszyscy', ''));
  clients.forEach((client) => select.appendChild(new Option(client.name, client.id)));
  select.value = clientsById.has(selected) ? selected : '';
}

function renderAreaOptions() {
  const select = document.getElementById('historyAreaSelect');
  const selected = select.value;
  const clientId = document.getElementById('historyClientSelect').value;
  const scoped = areas.filter((area) => !clientId || area.clientId === clientId);
  select.replaceChildren(new Option('Wszystkie', ''));
  scoped.forEach((area) => select.appendChild(new Option(area.name, area.id)));
  select.value = scoped.some((area) => area.id === selected) ? selected : '';
}

async function renderList() {
  const from = document.getElementById('historyFromInput').value;
  const to = document.getElementById('historyToInput').value;
  const clientId = document.getElementById('historyClientSelect').value;
  const areaId = document.getElementById('historyAreaSelect').value;
  const issuesOnly = document.getElementById('historyIssuesOnly').checked;

  const entries = (await dataStore.getAuditEntries({ from, to, areaId: areaId || undefined }))
    .filter((entry) => !clientId || entryClientId(entry) === clientId)
    .filter((entry) => !issuesOnly || issueCount(entry) > 0)
    .sort((a, b) => b.date.localeCompare(a.date) || (b.enteredAt ?? '').localeCompare(a.enteredAt ?? ''));

  renderStats(entries);

  const tbody = document.getElementById('historyTableBody');
  tbody.innerHTML = '';
  if (entries.length === 0) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = COLUMN_COUNT;
    cell.className = 'empty-row';
    cell.textContent = 'Brak audytów w wybranym zakresie';
    row.appendChild(cell);
    tbody.appendChild(row);
    return;
  }
  entries.forEach((entry) => {
    const detailRow = buildDetailRow(entry);
    tbody.append(buildSummaryRow(entry, detailRow), detailRow);
  });
}

function renderStats(entries) {
  const el = document.getElementById('historyStats');
  if (entries.length === 0) {
    el.textContent = '';
    return;
  }
  const avg = entries.reduce((sum, e) => sum + e.score, 0) / entries.length;
  el.textContent = `${entries.length} ${pluralAudyt(entries.length)} · średnia ${avg.toFixed(0)}%`;
}

// Wpisy z formularza mają clientId; ręczne — tylko areaId, więc klient z obszaru.
function entryClientId(entry) {
  return entry.clientId ?? areasById.get(entry.areaId)?.clientId ?? null;
}

function issueCount(entry) {
  return Array.isArray(entry.answers) ? entry.answers.filter((a) => a.answer === 'no').length : 0;
}

function buildSummaryRow(entry, detailRow) {
  const row = document.createElement('tr');
  row.className = 'history-row';
  const detailId = `history-detail-${entry.id}`;
  detailRow.id = detailId;

  const toggleCell = document.createElement('td');
  toggleCell.className = 'history-toggle-cell';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'history-toggle';
  toggle.setAttribute('aria-controls', detailId);
  toggle.setAttribute('aria-label', 'Pokaż szczegóły audytu');
  toggle.textContent = '›';
  toggleCell.appendChild(toggle);

  const area = areasById.get(entry.areaId);
  const person = entry.personId ? peopleById.get(entry.personId) : null;
  const client = clientsById.get(entryClientId(entry));

  const cells = [
    formatDatePl(fromDateInputValue(entry.date)),
    client ? client.name : '—',
    area ? area.name : entry.areaId,
    person ? person.name : (entry.personId ?? '—'),
  ].map((text) => {
    const td = document.createElement('td');
    td.textContent = text;
    return td;
  });
  cells[2].className = 'history-area';

  const scoreCell = document.createElement('td');
  scoreCell.className = 'num';
  const pill = document.createElement('span');
  pill.className = `score-pill score-pill--${scoreTone(entry.score)}`;
  pill.textContent = `${entry.score}%`;
  scoreCell.appendChild(pill);

  const issuesCell = document.createElement('td');
  issuesCell.className = 'num';
  if (Array.isArray(entry.answers)) {
    const count = issueCount(entry);
    issuesCell.textContent = String(count);
    if (count > 0) issuesCell.classList.add('history-issues');
  } else {
    issuesCell.textContent = '—';
  }

  const byCell = document.createElement('td');
  byCell.textContent = entry.enteredBy ?? '—';

  const actionCell = document.createElement('td');
  actionCell.className = 'num';
  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.className = 'link-btn link-btn--danger';
  deleteBtn.textContent = 'Usuń';
  deleteBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    const label = `${area ? area.name : entry.areaId}, ${formatDatePl(fromDateInputValue(entry.date))}`;
    if (!confirm(`Usunąć audyt (${label})? Tej operacji nie można cofnąć.`)) return;
    await dataStore.deleteAuditEntry(entry.id);
    expandedIds.delete(entry.id);
    await renderList();
  });
  actionCell.appendChild(deleteBtn);

  row.append(toggleCell, ...cells, scoreCell, issuesCell, byCell, actionCell);

  function setExpanded(expanded) {
    if (expanded) expandedIds.add(entry.id);
    else expandedIds.delete(entry.id);
    row.classList.toggle('is-expanded', expanded);
    toggle.setAttribute('aria-expanded', String(expanded));
    detailRow.hidden = !expanded;
  }
  // Rozwinięcie przeżywa przerysowanie listy (np. zmianę filtra).
  setExpanded(expandedIds.has(entry.id));
  toggle.addEventListener('click', (e) => {
    e.stopPropagation();
    setExpanded(!expandedIds.has(entry.id));
  });
  row.addEventListener('click', () => setExpanded(!expandedIds.has(entry.id)));

  return row;
}

function buildDetailRow(entry) {
  const row = document.createElement('tr');
  row.className = 'history-detail';
  const cell = document.createElement('td');
  cell.colSpan = COLUMN_COUNT;
  const body = document.createElement('div');
  body.className = 'history-detail-body';

  const meta = document.createElement('div');
  meta.className = 'history-meta';
  const savedAt = entry.enteredAt
    ? new Date(entry.enteredAt).toLocaleString('pl-PL', { dateStyle: 'short', timeStyle: 'short' })
    : '—';
  meta.textContent = `Zapisano ${savedAt} · ${entry.enteredBy ?? '—'}`;
  body.appendChild(meta);

  if (entry.comment) {
    const comment = document.createElement('p');
    comment.className = 'history-comment';
    comment.textContent = entry.comment;
    body.appendChild(comment);
  }

  if (Array.isArray(entry.answers)) {
    if (Array.isArray(entry.levelResults)) body.appendChild(buildLevelChips(entry));
    body.appendChild(buildAnswersList(entry.answers));
  } else {
    const manual = document.createElement('p');
    manual.className = 'history-manual';
    manual.textContent = 'Wpis ręczny (sprzed formularza pytań) — bez szczegółów odpowiedzi.';
    body.appendChild(manual);
  }

  cell.appendChild(body);
  row.appendChild(cell);
  return row;
}

// Te same stany co w podsumowaniu formularza: zaliczony / przerwał kaskadę / nie liczy się.
function buildLevelChips(entry) {
  const failedIndex = entry.levelResults.findIndex((l) => l.levelId === entry.failedLevelId);
  const list = document.createElement('ul');
  list.className = 'summary-levels';
  entry.levelResults.forEach((levelResult, index) => {
    let state = 'is-achieved';
    if (failedIndex !== -1 && index === failedIndex) state = 'is-failed';
    else if (failedIndex !== -1 && index > failedIndex) state = 'is-blocked';
    const li = document.createElement('li');
    li.className = `lvl-${levelResult.levelId.toLowerCase()} ${state}`;
    const badge = document.createElement('span');
    badge.className = 'level-badge';
    badge.textContent = levelResult.levelId;
    const count = document.createElement('span');
    count.textContent = `${levelResult.yes} / ${levelResult.total} „Tak”`;
    li.append(badge, count);
    list.appendChild(li);
  });
  return list;
}

function buildAnswersList(answers) {
  const wrap = document.createElement('div');
  wrap.className = 'history-answers';

  LEVELS.forEach((level) => {
    const levelAnswers = answers.filter((a) => a.levelId === level.id);
    if (levelAnswers.length === 0) return;

    const group = document.createElement('section');
    group.className = `history-level lvl-${level.id.toLowerCase()}`;
    const head = document.createElement('div');
    head.className = 'history-level-head';
    const badge = document.createElement('span');
    badge.className = 'level-badge';
    badge.textContent = level.label;
    const name = document.createElement('span');
    name.textContent = level.name;
    head.append(badge, name);

    const list = document.createElement('ul');
    list.className = 'history-answer-list';
    levelAnswers.forEach((answer) => {
      const li = document.createElement('li');
      li.className = `history-answer history-answer--${answer.answer}`;
      const icon = document.createElement('span');
      icon.className = 'history-answer-icon';
      icon.textContent = answer.answer === 'yes' ? '✓' : '✕';
      icon.setAttribute('aria-label', answer.answer === 'yes' ? 'Tak' : 'Nie');
      const text = document.createElement('div');
      text.className = 'history-answer-text';
      const number = document.createElement('span');
      number.className = 'history-answer-number';
      number.textContent = answer.number;
      text.append(number, document.createTextNode(answer.text));
      if (answer.comment) {
        const comment = document.createElement('div');
        comment.className = 'issue-comment';
        comment.textContent = answer.comment;
        text.appendChild(comment);
      }
      li.append(icon, text);
      list.appendChild(li);
    });

    group.append(head, list);
    wrap.appendChild(group);
  });
  return wrap;
}

function pluralAudyt(n) {
  if (n === 1) return 'audyt';
  const lastDigit = n % 10;
  const lastTwo = n % 100;
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14)) return 'audyty';
  return 'audytów';
}
