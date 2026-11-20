import * as dataStore from './dataStore.js';
import {
  startOfToday, startOfWeek, endOfWeek, startOfMonth, endOfMonth,
  toDateInputValue, fromDateInputValue, formatDatePl,
} from './dateUtils.js';
import { GOOD_THRESHOLD, WARN_THRESHOLD } from './scoring.js';

const CHART_WIDTH = 640;
const CHART_HEIGHT = 200;
const CHART_PAD = { top: 16, right: 16, bottom: 24, left: 34 };

let clients = [];
let areas = [];
let people = [];
let areasById = new Map();
let peopleById = new Map();
let clientsById = new Map();
let wired = false;

// Dashboard doliczany leniwie — app.js wywołuje to przy każdym wejściu w zakładkę,
// więc zawsze widać świeże dane po zapisie w formularzu albo zmianie w adminie.
export async function renderDashboard() {
  [clients, areas, people] = await Promise.all([
    dataStore.getClients(),
    dataStore.getAreas(),
    dataStore.getPeople(),
  ]);
  areasById = new Map(areas.map((a) => [a.id, a]));
  peopleById = new Map(people.map((p) => [p.id, p]));
  clientsById = new Map(clients.map((c) => [c.id, c]));

  renderClientOptions();
  renderAreaOptionsForFilter();
  renderPersonOptions();

  if (!wired) {
    wireFilters();
    wired = true;
    setRangeInputs(startOfMonth(startOfToday()), endOfMonth(startOfToday()));
  }

  await refresh();
}

function wireFilters() {
  document.getElementById('dashClientSelect').addEventListener('change', () => {
    renderAreaOptionsForFilter();
    refresh();
  });
  document.getElementById('dashAreaSelect').addEventListener('change', refresh);
  document.getElementById('dashPersonSelect').addEventListener('change', refresh);
  document.getElementById('dashFromInput').addEventListener('change', refresh);
  document.getElementById('dashToInput').addEventListener('change', refresh);
  document.getElementById('dashWeekBtn').addEventListener('click', () => {
    setRangeInputs(startOfWeek(startOfToday()), endOfWeek(startOfToday()));
    refresh();
  });
  document.getElementById('dashMonthBtn').addEventListener('click', () => {
    setRangeInputs(startOfMonth(startOfToday()), endOfMonth(startOfToday()));
    refresh();
  });
}

function setRangeInputs(from, to) {
  document.getElementById('dashFromInput').value = toDateInputValue(from);
  document.getElementById('dashToInput').value = toDateInputValue(to);
}

function renderClientOptions() {
  const select = document.getElementById('dashClientSelect');
  const current = select.value;
  select.innerHTML = '<option value="">Wszyscy</option>';
  clients.forEach((client) => {
    const option = document.createElement('option');
    option.value = client.id;
    option.textContent = client.name;
    select.appendChild(option);
  });
  select.value = current;
}

function renderAreaOptionsForFilter() {
  const clientId = document.getElementById('dashClientSelect').value;
  const select = document.getElementById('dashAreaSelect');
  const current = select.value;
  select.innerHTML = '<option value="">Wszystkie</option>';
  areas
    .filter((area) => !clientId || area.clientId === clientId)
    .forEach((area) => {
      const option = document.createElement('option');
      option.value = area.id;
      option.textContent = area.name;
      select.appendChild(option);
    });
  select.value = [...select.options].some((o) => o.value === current) ? current : '';
}

function renderPersonOptions() {
  const select = document.getElementById('dashPersonSelect');
  const current = select.value;
  select.innerHTML = '<option value="">Wszystkie</option>';
  people.forEach((person) => {
    const option = document.createElement('option');
    option.value = person.id;
    option.textContent = person.name;
    select.appendChild(option);
  });
  select.value = current;
}

async function refresh() {
  const from = document.getElementById('dashFromInput').value;
  const to = document.getElementById('dashToInput').value;
  const clientId = document.getElementById('dashClientSelect').value;
  const areaId = document.getElementById('dashAreaSelect').value;
  const personId = document.getElementById('dashPersonSelect').value;

  // Compliance liczymy z zakresu "tylko klient" (bez filtra obszaru/osoby) — inaczej
  // przy wybranej konkretnej osobie WSZYSTKIE inne obszary wyglądałyby na zaniedbane.
  const rangeEntries = await dataStore.getAuditEntries({ from, to });
  const clientScoped = clientId
    ? rangeEntries.filter((entry) => areasById.get(entry.areaId)?.clientId === clientId)
    : rangeEntries;
  const filtered = clientScoped.filter(
    (entry) => (!areaId || entry.areaId === areaId) && (!personId || entry.personId === personId),
  );

  renderKpiCards(filtered);
  renderTrendChart(filtered);
  renderAreaRanking(filtered);
  renderPersonRanking(filtered);
  renderCompliance(clientScoped, { clientId });
}

function average(entries) {
  if (entries.length === 0) return null;
  const sum = entries.reduce((acc, entry) => acc + entry.score, 0);
  return sum / entries.length;
}

function scoreClass(avg) {
  if (avg === null) return '';
  if (avg >= GOOD_THRESHOLD) return 'kpi--good';
  if (avg >= WARN_THRESHOLD) return 'kpi--warn';
  return 'kpi--bad';
}

function dotClass(avg) {
  if (avg >= GOOD_THRESHOLD) return 'good';
  if (avg >= WARN_THRESHOLD) return 'warn';
  return 'bad';
}

function formatAvg(avg) {
  return avg === null ? '—' : `${avg.toFixed(0)}%`;
}

function groupAverage(entries, keyFn) {
  const sums = new Map();
  entries.forEach((entry) => {
    const key = keyFn(entry);
    const stat = sums.get(key) || { sum: 0, count: 0 };
    stat.sum += entry.score;
    stat.count += 1;
    sums.set(key, stat);
  });
  const result = new Map();
  sums.forEach((stat, key) => result.set(key, { avg: stat.sum / stat.count, count: stat.count }));
  return result;
}

function renderKpiCards(entries) {
  const grid = document.getElementById('kpiGrid');
  grid.innerHTML = '';

  const overallAvg = average(entries);
  grid.appendChild(
    buildKpiCard('Średnia ogólna', formatAvg(overallAvg), `${entries.length} audytów w zakresie`, scoreClass(overallAvg)),
  );

  clients.forEach((client) => {
    const clientEntries = entries.filter((entry) => areasById.get(entry.areaId)?.clientId === client.id);
    const avg = average(clientEntries);
    grid.appendChild(buildKpiCard(client.name, formatAvg(avg), `${clientEntries.length} audytów`, scoreClass(avg)));
  });
}

function buildKpiCard(label, value, subText, cssClass) {
  const card = document.createElement('div');
  card.className = `card kpi ${cssClass}`.trim();

  const text = document.createElement('div');
  text.className = 'kpi-text';

  const eyebrow = document.createElement('div');
  eyebrow.className = 'eyebrow';
  eyebrow.textContent = label;

  const valueEl = document.createElement('div');
  valueEl.className = 'value num';
  valueEl.textContent = value;

  const subEl = document.createElement('div');
  subEl.className = 'sub';
  subEl.textContent = subText;

  text.appendChild(eyebrow);
  text.appendChild(valueEl);
  text.appendChild(subEl);
  card.appendChild(text);
  return card;
}

function textCell(text) {
  const td = document.createElement('td');
  td.textContent = text;
  return td;
}

function numCell(text) {
  const td = document.createElement('td');
  td.className = 'num';
  td.textContent = text;
  return td;
}

function pctCell(avg) {
  const td = document.createElement('td');
  td.className = 'num';
  const wrap = document.createElement('span');
  wrap.className = 'pct-cell';
  const dot = document.createElement('span');
  dot.className = `pct-dot ${dotClass(avg)}`;
  const text = document.createElement('span');
  text.textContent = `${avg.toFixed(0)}%`;
  wrap.appendChild(dot);
  wrap.appendChild(text);
  td.appendChild(wrap);
  return td;
}

function emptyRow(colSpan, message) {
  const tr = document.createElement('tr');
  const td = document.createElement('td');
  td.colSpan = colSpan;
  td.className = 'empty-row';
  td.textContent = message;
  tr.appendChild(td);
  return tr;
}

function renderAreaRanking(entries) {
  const byArea = groupAverage(entries, (entry) => entry.areaId);
  const rows = [...byArea.entries()]
    .map(([areaId, stat]) => {
      const area = areasById.get(areaId);
      return {
        name: area ? area.name : areaId,
        clientName: area ? (clientsById.get(area.clientId)?.name ?? '') : '',
        avg: stat.avg,
        count: stat.count,
      };
    })
    .sort((a, b) => a.avg - b.avg);

  const tbody = document.getElementById('areaRankingBody');
  tbody.innerHTML = '';
  if (rows.length === 0) {
    tbody.appendChild(emptyRow(4, 'Brak wpisów w wybranym zakresie'));
    return;
  }
  rows.forEach((row) => {
    const tr = document.createElement('tr');
    tr.appendChild(textCell(row.name));
    tr.appendChild(textCell(row.clientName));
    tr.appendChild(numCell(String(row.count)));
    tr.appendChild(pctCell(row.avg));
    tbody.appendChild(tr);
  });
}

function renderPersonRanking(entries) {
  const byPerson = groupAverage(entries, (entry) => entry.personId);
  const rows = [...byPerson.entries()]
    .map(([personId, stat]) => {
      const person = peopleById.get(personId);
      // personId null = audyt strefy bez przypisanej osoby (zapisany z formularza pytań).
      const name = person ? person.name : (personId ?? 'Brak przypisanej osoby');
      return { name, avg: stat.avg, count: stat.count };
    })
    .sort((a, b) => a.avg - b.avg);

  const tbody = document.getElementById('personRankingBody');
  tbody.innerHTML = '';
  if (rows.length === 0) {
    tbody.appendChild(emptyRow(3, 'Brak wpisów w wybranym zakresie'));
    return;
  }
  rows.forEach((row) => {
    const tr = document.createElement('tr');
    tr.appendChild(textCell(row.name));
    tr.appendChild(numCell(String(row.count)));
    tr.appendChild(pctCell(row.avg));
    tbody.appendChild(tr);
  });
}

function renderCompliance(clientScopedEntries, { clientId }) {
  const areasWithEntry = new Set(clientScopedEntries.map((entry) => entry.areaId));
  const scopeAreas = areas.filter((area) => area.active !== false && (!clientId || area.clientId === clientId));
  const missing = scopeAreas.filter((area) => !areasWithEntry.has(area.id));

  const list = document.getElementById('complianceList');
  list.innerHTML = '';

  if (missing.length === 0) {
    const li = document.createElement('li');
    li.className = 'compliance-empty';
    li.textContent =
      scopeAreas.length === 0
        ? 'Brak aktywnych obszarów do sprawdzenia.'
        : 'Wszystkie obszary mają co najmniej jeden audyt w tym zakresie.';
    list.appendChild(li);
    return;
  }

  missing.forEach((area) => {
    const li = document.createElement('li');
    const clientName = clientsById.get(area.clientId)?.name ?? '';
    li.textContent = `${area.name} (${clientName})`;
    list.appendChild(li);
  });
}

const BAR_MAX_WIDTH = 24;
const BAR_GAP = 4;

// Kolor słupka wg tego samego progu good/warn/bad co karty KPI i pct-dot w rankingach —
// dla dashboardu compliance to bardziej użyteczna informacja niż jeden neutralny kolor serii.
function statusColor(avg) {
  if (avg >= GOOD_THRESHOLD) return 'var(--good)';
  if (avg >= WARN_THRESHOLD) return 'var(--warning)';
  return 'var(--critical)';
}

// Słupek z zaokrąglonym górnym brzegiem (4px) i kwadratową podstawą przy osi 0% —
// SVG <rect rx> zaokrągla wszystkie 4 rogi, więc rysujemy ręcznie tylko górne dwa.
function roundedTopRectPath(x, y, width, height, radius) {
  const r = Math.max(0, Math.min(radius, width / 2, height));
  const top = y;
  const bottom = y + height;
  return [
    `M ${x} ${bottom}`,
    `L ${x} ${top + r}`,
    `Q ${x} ${top} ${x + r} ${top}`,
    `L ${x + width - r} ${top}`,
    `Q ${x + width} ${top} ${x + width} ${top + r}`,
    `L ${x + width} ${bottom}`,
    'Z',
  ].join(' ');
}

// Wykres słupkowy — jeden słupek na dzień (średnia). Pojedyncza seria, więc bez
// legendy w samym wykresie (legenda progów jest statycznie pod nim w index.html).
// Hover/focus są na samym słupku (mark = hit target), bez wspólnego crosshaira.
function renderTrendChart(entries) {
  const container = document.getElementById('trendChart');
  container.innerHTML = '';

  const byDate = groupAverage(entries, (entry) => entry.date);
  const dates = [...byDate.keys()].sort();

  if (dates.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'compliance-empty';
    empty.textContent = 'Brak wpisów w wybranym zakresie.';
    container.appendChild(empty);
    return;
  }

  const innerW = CHART_WIDTH - CHART_PAD.left - CHART_PAD.right;
  const innerH = CHART_HEIGHT - CHART_PAD.top - CHART_PAD.bottom;
  const baseline = CHART_PAD.top + innerH;

  const slotWidth = innerW / dates.length;
  const barWidth = Math.max(4, Math.min(BAR_MAX_WIDTH, slotWidth - BAR_GAP));

  const bars = dates.map((date, i) => {
    const avg = byDate.get(date).avg;
    const slotCenter = CHART_PAD.left + slotWidth * (i + 0.5);
    const height = Math.max(innerH * (avg / 100), 1);
    return { date, avg, x: slotCenter - barWidth / 2, y: baseline - height, width: barWidth, height };
  });

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Średni wynik audytów w czasie — wykres słupkowy');

  [0, 50, 100].forEach((tick) => {
    const y = CHART_PAD.top + innerH * (1 - tick / 100);
    const line = document.createElementNS(svgNS, 'line');
    line.setAttribute('x1', String(CHART_PAD.left));
    line.setAttribute('x2', String(CHART_WIDTH - CHART_PAD.right));
    line.setAttribute('y1', String(y));
    line.setAttribute('y2', String(y));
    line.setAttribute('stroke', 'var(--border)');
    line.setAttribute('stroke-width', '1');
    svg.appendChild(line);

    const label = document.createElementNS(svgNS, 'text');
    label.setAttribute('x', String(CHART_PAD.left - 8));
    label.setAttribute('y', String(y + 3));
    label.setAttribute('text-anchor', 'end');
    label.setAttribute('font-size', '9');
    label.setAttribute('fill', 'var(--text-muted)');
    label.textContent = `${tick}%`;
    svg.appendChild(label);
  });

  const tooltip = document.createElement('div');
  tooltip.className = 'chart-tooltip';
  tooltip.hidden = true;

  bars.forEach((bar) => {
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', roundedTopRectPath(bar.x, bar.y, bar.width, bar.height, 4));
    path.setAttribute('fill', statusColor(bar.avg));
    path.setAttribute('class', 'chart-bar');
    path.setAttribute('tabindex', '0');
    path.setAttribute('role', 'img');
    path.setAttribute('aria-label', `${formatDatePl(fromDateInputValue(bar.date))}: ${bar.avg.toFixed(0)}%`);

    const showTooltip = () => {
      const rect = svg.getBoundingClientRect();
      tooltip.hidden = false;
      tooltip.innerHTML = '';
      const valueEl = document.createElement('strong');
      valueEl.textContent = `${bar.avg.toFixed(0)}%`;
      const dateEl = document.createElement('span');
      dateEl.textContent = formatDatePl(fromDateInputValue(bar.date));
      tooltip.appendChild(valueEl);
      tooltip.appendChild(dateEl);
      tooltip.style.left = `${((bar.x + bar.width / 2) / CHART_WIDTH) * rect.width}px`;
      tooltip.style.top = `${(bar.y / CHART_HEIGHT) * rect.height}px`;
    };
    const hideTooltip = () => {
      tooltip.hidden = true;
    };

    path.addEventListener('pointerenter', showTooltip);
    path.addEventListener('pointerleave', hideTooltip);
    path.addEventListener('focus', showTooltip);
    path.addEventListener('blur', hideTooltip);

    svg.appendChild(path);
  });

  // Etykieta na ostatnim (najnowszym) słupku — "Columns -> value on the cap"; reszta
  // wartości jest dostępna w tooltipie na hover/focus każdego słupka.
  const last = bars[bars.length - 1];
  const endLabel = document.createElementNS(svgNS, 'text');
  endLabel.setAttribute('x', String(last.x + last.width / 2));
  endLabel.setAttribute('y', String(Math.max(last.y - 6, CHART_PAD.top + 10)));
  endLabel.setAttribute('text-anchor', 'middle');
  endLabel.setAttribute('font-size', '11');
  endLabel.setAttribute('font-weight', '700');
  endLabel.setAttribute('fill', 'var(--text-primary)');
  endLabel.textContent = `${last.avg.toFixed(0)}%`;
  svg.appendChild(endLabel);

  const first = bars[0];
  const firstDateLabel = document.createElementNS(svgNS, 'text');
  firstDateLabel.setAttribute('x', String(first.x + first.width / 2));
  firstDateLabel.setAttribute('y', String(CHART_HEIGHT - 6));
  firstDateLabel.setAttribute('text-anchor', 'middle');
  firstDateLabel.setAttribute('font-size', '9');
  firstDateLabel.setAttribute('fill', 'var(--text-muted)');
  firstDateLabel.textContent = formatDatePl(fromDateInputValue(first.date));
  svg.appendChild(firstDateLabel);

  if (bars.length > 1) {
    const lastDateLabel = document.createElementNS(svgNS, 'text');
    lastDateLabel.setAttribute('x', String(last.x + last.width / 2));
    lastDateLabel.setAttribute('y', String(CHART_HEIGHT - 6));
    lastDateLabel.setAttribute('text-anchor', 'middle');
    lastDateLabel.setAttribute('font-size', '9');
    lastDateLabel.setAttribute('fill', 'var(--text-muted)');
    lastDateLabel.textContent = formatDatePl(fromDateInputValue(last.date));
    svg.appendChild(lastDateLabel);
  }

  container.appendChild(svg);
  container.appendChild(tooltip);
}
