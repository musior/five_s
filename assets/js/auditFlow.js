import * as dataStore from './dataStore.js';
import { getCurrentUsername } from './currentUser.js';
import { startOfToday, toDateInputValue } from './dateUtils.js';
import { computeCascadeScore, scoreTone } from './scoring.js';

// Widok "Audyt" w trzech krokach: kafelki klientów → kafelki stref wybranego klienta →
// formularz pytań 1S–5S, w którym pytania pojawiają się pojedynczo. Po ostatnim pytaniu
// podsumowanie z wynikiem kaskadowym (scoring.js) i zapis do five_s.audits — w tym samym
// kształcie co wpisy ręczne, więc dashboard liczy je bez zmian. Na tym etapie pokazujemy
// wszystkie aktywne strefy — filtr po loginie kierownika dojdzie później.

// "Tak" przechodzi dalej sam, po krótkiej pauzie, żeby było widać zaznaczony wybór.
// "Nie" zatrzymuje się na pytaniu, bo audytor może chcieć opisać niezgodność.
const AUTO_ADVANCE_DELAY_MS = 220;
const CARD_ANIMATION_MS = 260;

// Kafelki klientów pojawiają się "po chwili" od załadowania — opóźnienie startu plus
// kaskada między kafelkami. Strefy wchodzą tą samą animacją, tylko bez opóźnienia startu.
const CLIENT_TILES_START_DELAY_MS = 250;
const TILE_STAGGER_MS = 90;
const ZONE_TILE_STAGGER_MS = 35;

const STEPS = ['clientPicker', 'zonePicker', 'auditFormView'];

// Stan bieżącego audytu — trzymany w module, bo formularz jest jeden naraz.
let activeClient = null;
let activeArea = null;
let activeChecklist = null;
let questions = []; // płaska lista pytań wszystkich poziomów, w kolejności arkusza
let currentIndex = 0; // questions.length = ekran podsumowania
let isAnimating = false;
let advanceTimer = null;
let answers = new Map(); // questionId -> { answer: 'yes'|'no', comment: string }
let auditComment = ''; // komentarz ogólny do audytu (pole na karcie podsumowania)
let auditSaved = false; // po zapisie formularz jest zamknięty — brak nawigacji wstecz

export async function initAuditFlow() {
  document.getElementById('zoneBackBtn').addEventListener('click', () => {
    showClientPicker();
  });
  document.getElementById('auditBackBtn').addEventListener('click', () => {
    if (answers.size > 0 && !confirm('Porzucić rozpoczęty audyt? Odpowiedzi nie zostaną zapisane.')) {
      return;
    }
    clearTimeout(advanceTimer);
    activeChecklist = null;
    answers = new Map();
    showStep('zonePicker');
  });
  wireKeyboard();
  await showClientPicker();
}

// Skróty w formularzu: T = Tak, N = Nie, ← poprzednie, → dalej. Nie działają podczas
// pisania komentarza (textarea) ani w polu daty.
function wireKeyboard() {
  document.addEventListener('keydown', (e) => {
    if (document.getElementById('auditFormView').hidden || auditSaved) return;
    if (e.target.closest('textarea, input, select')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (currentIndex < questions.length && (key === 't' || key === 'n')) {
      e.preventDefault();
      const selector = key === 't' ? '.q-answer--yes' : '.q-answer--no';
      document.querySelector(`#questionStage ${selector}`)?.click();
    } else if (e.key === 'ArrowLeft') {
      goTo(currentIndex - 1);
    } else if (e.key === 'ArrowRight' && answers.has(questions[currentIndex]?.id)) {
      goTo(currentIndex + 1);
    }
  });
}

function showStep(stepId) {
  STEPS.forEach((id) => {
    document.getElementById(id).hidden = id !== stepId;
  });
  window.scrollTo({ top: 0 });
}

// Wspólne źródło dla obu siatek — czytane przy każdym wejściu, bo panel admina mógł
// w międzyczasie dodać/dezaktywować strefę.
async function loadAuditableData() {
  const [clients, areas, checklistAreaIds] = await Promise.all([
    dataStore.getClients(),
    dataStore.getAreas(),
    dataStore.getChecklistAreaIds(),
  ]);
  return {
    clients,
    activeAreas: areas.filter((a) => a.active !== false),
    withChecklist: new Set(checklistAreaIds),
  };
}

function animateIn(tile, index, stepMs, startMs = 0) {
  tile.classList.add('tile-enter');
  tile.style.setProperty('--enter-delay', `${startMs + index * stepMs}ms`);
}

async function showClientPicker() {
  activeClient = null;
  showStep('clientPicker');

  const { clients, activeAreas, withChecklist } = await loadAuditableData();
  const grid = document.getElementById('clientGrid');
  grid.innerHTML = '';

  clients
    .map((client) => ({
      client,
      areas: activeAreas.filter((a) => a.clientId === client.id && withChecklist.has(a.id)),
    }))
    .filter(({ areas }) => areas.length > 0)
    .forEach(({ client, areas }, index) => {
      const tile = buildClientTile(client, areas.length);
      animateIn(tile, index, TILE_STAGGER_MS, CLIENT_TILES_START_DELAY_MS);
      grid.appendChild(tile);
    });
}

function buildClientTile(client, zoneCount) {
  const tile = document.createElement('button');
  tile.type = 'button';
  tile.className = 'client-tile';

  const monogram = document.createElement('span');
  monogram.className = 'client-tile-monogram';
  monogram.setAttribute('aria-hidden', 'true');
  monogram.textContent = client.name.slice(0, 2).toUpperCase();

  const name = document.createElement('span');
  name.className = 'client-tile-name';
  name.textContent = client.name;

  const meta = document.createElement('span');
  meta.className = 'client-tile-meta';
  meta.textContent = `${zoneCount} ${pluralStrefa(zoneCount)} do audytu`;

  tile.append(monogram, name, meta, buildTileArrow());
  tile.addEventListener('click', () => showZonePicker(client));
  return tile;
}

function buildTileArrow() {
  const arrow = document.createElement('span');
  arrow.className = 'tile-arrow';
  arrow.setAttribute('aria-hidden', 'true');
  arrow.textContent = '→';
  return arrow;
}

async function showZonePicker(client) {
  activeClient = client;
  document.getElementById('zonePickerClient').textContent = client.name;
  showStep('zonePicker');

  const { activeAreas, withChecklist } = await loadAuditableData();
  const clientAreas = activeAreas.filter((a) => a.clientId === client.id);
  // Strefy z listą pytań najpierw, bez listy na końcu — i tak nie da się ich audytować.
  clientAreas.sort((a, b) => Number(withChecklist.has(b.id)) - Number(withChecklist.has(a.id))
    || a.name.localeCompare(b.name, 'pl'));

  document.getElementById('zonePickerCount').textContent =
    `${clientAreas.length} ${pluralStrefa(clientAreas.length)}`;

  const grid = document.getElementById('zoneGrid');
  grid.innerHTML = '';
  clientAreas.forEach((area, index) => {
    const tile = buildZoneTile(area, withChecklist.has(area.id));
    animateIn(tile, index, ZONE_TILE_STAGGER_MS);
    grid.appendChild(tile);
  });
}

function buildZoneTile(area, hasChecklist) {
  const tile = document.createElement('button');
  tile.type = 'button';
  tile.className = 'zone-tile';
  tile.disabled = !hasChecklist;

  const name = document.createElement('span');
  name.className = 'zone-tile-name';
  name.textContent = area.name;

  const meta = document.createElement('span');
  meta.className = 'zone-tile-meta';
  meta.textContent = hasChecklist ? '…' : 'Brak listy pytań';

  tile.append(name, meta);

  if (hasChecklist) {
    tile.appendChild(buildTileArrow());
    dataStore.getChecklist(area.id).then((checklist) => {
      const total = checklist.levels.reduce((sum, level) => sum + level.questions.length, 0);
      meta.textContent = `${total} pytań · 1S–5S`;
    });
    tile.addEventListener('click', () => openAudit(area));
  }
  return tile;
}

// --- Formularz: jedno pytanie naraz ---

async function openAudit(area) {
  activeArea = area;
  activeChecklist = await dataStore.getChecklist(area.id);
  questions = activeChecklist.levels.flatMap((level) =>
    level.questions.map((question, i) => ({
      id: `${level.id}-${i + 1}`,
      key: question.key,
      number: `${level.label}.${i + 1}`,
      level,
      text: question.text,
    })),
  );
  currentIndex = 0;
  isAnimating = false;
  clearTimeout(advanceTimer);
  answers = new Map();
  auditComment = '';
  auditSaved = false;

  document.getElementById('auditZoneName').textContent = area.name;
  document.getElementById('auditZoneClient').textContent = activeClient.name;
  const dateInput = document.getElementById('auditDateInput');
  dateInput.value = toDateInputValue(startOfToday());
  dateInput.disabled = false;
  document.getElementById('auditAuditor').textContent = getCurrentUsername();

  renderProgressSegments();
  showStep('auditFormView');
  renderStage();
  playCardEnter(document.getElementById('questionStage').firstElementChild, 1);
}

// Pasek postępu podzielony na 1S–5S: szerokość segmentu ∝ liczbie pytań poziomu,
// wypełnienie ∝ udzielonym odpowiedziom — od razu widać, na którym "S" jest audytor.
function renderProgressSegments() {
  const container = document.getElementById('flowSegments');
  container.innerHTML = '';
  activeChecklist.levels.forEach((level) => {
    const segment = document.createElement('div');
    segment.className = `flow-segment lvl-${level.id.toLowerCase()}`;
    segment.dataset.level = level.id;
    segment.style.flexGrow = String(level.questions.length);
    segment.title = `${level.label} · ${level.name}`;
    const fill = document.createElement('div');
    fill.className = 'flow-segment-fill';
    const label = document.createElement('span');
    label.className = 'flow-segment-label';
    label.textContent = level.label;
    segment.append(fill, label);
    container.appendChild(segment);
  });
}

function updateProgress() {
  const currentLevelId = questions[currentIndex]?.level.id;
  document.querySelectorAll('#flowSegments .flow-segment').forEach((segment) => {
    const levelQuestions = questions.filter((q) => q.level.id === segment.dataset.level);
    const answered = levelQuestions.filter((q) => answers.has(q.id)).length;
    segment.querySelector('.flow-segment-fill').style.width =
      `${(answered / levelQuestions.length) * 100}%`;
    segment.classList.toggle('is-current', segment.dataset.level === currentLevelId);
  });
  document.getElementById('flowProgressText').textContent =
    `Odpowiedzi: ${answers.size} / ${questions.length}`;
}

function renderStage() {
  const stage = document.getElementById('questionStage');
  stage.replaceChildren(
    currentIndex < questions.length ? buildQuestionCard(questions[currentIndex]) : buildSummaryCard(),
  );
  updateProgress();
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function playCardEnter(card, direction) {
  if (prefersReducedMotion()) return Promise.resolve();
  return card.animate(
    [
      { opacity: 0, transform: `translateX(${48 * direction}px)` },
      { opacity: 1, transform: 'none' },
    ],
    { duration: CARD_ANIMATION_MS, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' },
  ).finished;
}

function playCardLeave(card, direction) {
  if (prefersReducedMotion()) return Promise.resolve();
  return card.animate(
    [
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: `translateX(${-48 * direction}px)` },
    ],
    { duration: CARD_ANIMATION_MS * 0.75, easing: 'ease-in', fill: 'forwards' },
  ).finished;
}

// Przejście między kartami: bieżąca wyjeżdża w stronę ruchu, nowa wjeżdża z drugiej
// strony (dalej = w lewo, wstecz = w prawo). isAnimating blokuje podwójne kliknięcia.
async function goTo(index) {
  if (auditSaved || isAnimating || index < 0 || index > questions.length || index === currentIndex) return;
  clearTimeout(advanceTimer);
  await swapCard(index > currentIndex ? 1 : -1, () => {
    currentIndex = index;
    renderStage();
  });
}

// render() podmienia zawartość sceny między animacją wyjścia starej karty a wejściem nowej.
async function swapCard(direction, render) {
  const stage = document.getElementById('questionStage');
  isAnimating = true;
  try {
    await playCardLeave(stage.firstElementChild, direction);
    render();
    const card = stage.firstElementChild;
    // Kliknięty przycisk zniknął razem z poprzednią kartą — fokus na treść nowej karty,
    // żeby klawiatura i czytnik ekranu nie "zgubiły się" na body.
    card.querySelector('[data-autofocus]')?.focus({ preventScroll: true });
    await playCardEnter(card, direction);
  } finally {
    isAnimating = false;
  }
}

function buildQuestionCard(question) {
  const card = document.createElement('article');
  card.className = `q-card lvl-${question.level.id.toLowerCase()}`;

  const head = document.createElement('div');
  head.className = 'q-card-head';
  const badge = document.createElement('span');
  badge.className = 'level-badge';
  badge.textContent = question.level.label;
  const levelName = document.createElement('span');
  levelName.className = 'q-level-name';
  levelName.textContent = question.level.name;
  const counter = document.createElement('span');
  counter.className = 'q-counter';
  counter.textContent = `Pytanie ${currentIndex + 1} z ${questions.length}`;
  head.append(badge, levelName, counter);

  const number = document.createElement('div');
  number.className = 'q-number';
  number.textContent = question.number;

  const text = document.createElement('h3');
  text.className = 'q-text';
  text.id = `q-text-${question.id}`;
  text.tabIndex = -1;
  text.dataset.autofocus = '';
  text.textContent = question.text;

  const answerGroup = document.createElement('div');
  answerGroup.className = 'q-answers';
  answerGroup.setAttribute('role', 'group');
  answerGroup.setAttribute('aria-labelledby', text.id);
  const yesBtn = buildAnswerButton('yes', 'Tak', 'T');
  const noBtn = buildAnswerButton('no', 'Nie', 'N');
  answerGroup.append(yesBtn, noBtn);

  // Komentarz tylko przy "Nie" — to niezgodność, do której 5S wymaga planu działań.
  const commentWrap = document.createElement('label');
  commentWrap.className = 'q-comment';
  const commentLabel = document.createElement('span');
  commentLabel.className = 'field-label';
  commentLabel.textContent = 'Opis niezgodności (opcjonalnie)';
  const comment = document.createElement('textarea');
  comment.rows = 3;
  comment.placeholder = 'Np. co jest nie tak i gdzie';
  comment.value = answers.get(question.id)?.comment ?? '';
  commentWrap.append(commentLabel, comment);

  const nav = document.createElement('div');
  nav.className = 'q-nav';
  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'btn';
  prevBtn.textContent = '← Poprzednie';
  prevBtn.disabled = currentIndex === 0;
  prevBtn.addEventListener('click', () => goTo(currentIndex - 1));
  const keysHint = document.createElement('span');
  keysHint.className = 'q-keys-hint';
  keysHint.textContent = 'Klawisze: T / N, ← →';
  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'btn btn--primary';
  nextBtn.textContent = currentIndex === questions.length - 1 ? 'Podsumowanie →' : 'Dalej →';
  nextBtn.addEventListener('click', () => goTo(currentIndex + 1));
  nav.append(prevBtn, keysHint, nextBtn);

  function sync() {
    const entry = answers.get(question.id);
    yesBtn.setAttribute('aria-pressed', String(entry?.answer === 'yes'));
    noBtn.setAttribute('aria-pressed', String(entry?.answer === 'no'));
    commentWrap.hidden = entry?.answer !== 'no';
    nextBtn.hidden = !entry;
    card.dataset.answer = entry?.answer ?? '';
  }

  yesBtn.addEventListener('click', () => {
    if (isAnimating) return;
    answers.set(question.id, { answer: 'yes', comment: '' });
    comment.value = '';
    sync();
    updateProgress();
    clearTimeout(advanceTimer);
    advanceTimer = setTimeout(() => goTo(currentIndex + 1), AUTO_ADVANCE_DELAY_MS);
  });
  noBtn.addEventListener('click', () => {
    if (isAnimating) return;
    clearTimeout(advanceTimer);
    answers.set(question.id, { answer: 'no', comment: comment.value.trim() });
    sync();
    updateProgress();
    comment.focus();
  });
  comment.addEventListener('input', () => {
    const entry = answers.get(question.id);
    if (entry) answers.set(question.id, { ...entry, comment: comment.value.trim() });
  });
  // Ctrl+Enter w komentarzu = Dalej (samo Enter zostaje nową linią).
  comment.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      goTo(currentIndex + 1);
    }
  });

  sync();
  card.append(head, number, text, answerGroup, commentWrap, nav);
  return card;
}

function buildAnswerButton(value, label, shortcut) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `q-answer q-answer--${value}`;
  button.setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-keyshortcuts', shortcut);
  const icon = document.createElement('span');
  icon.className = 'q-answer-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = value === 'yes' ? '✓' : '✕';
  const text = document.createElement('span');
  text.textContent = label;
  button.append(icon, text);
  return button;
}

function computeLevelResults() {
  return activeChecklist.levels.map((level) => {
    const levelQuestions = questions.filter((q) => q.level.id === level.id);
    return {
      levelId: level.id,
      weight: level.weight,
      total: levelQuestions.length,
      yes: levelQuestions.filter((q) => answers.get(q.id)?.answer === 'yes').length,
    };
  });
}

function levelById(levelId) {
  return activeChecklist.levels.find((level) => level.id === levelId);
}

// Duży wynik + jednozdaniowe wyjaśnienie, skąd się wziął (który poziom przerwał kaskadę).
function buildScoreHero(result, levelResults) {
  const hero = document.createElement('div');
  hero.className = `score-hero score-hero--${scoreTone(result.score)}`;

  const value = document.createElement('div');
  value.className = 'score-value';
  value.textContent = `${result.score}%`;

  const desc = document.createElement('div');
  desc.className = 'score-desc';
  const headline = document.createElement('strong');
  const detail = document.createElement('span');
  const achieved = result.achievedLevelId ? levelById(result.achievedLevelId) : null;
  headline.textContent = achieved
    ? `Osiągnięty poziom ${achieved.label} · ${achieved.name}`
    : 'Nie osiągnięto poziomu 1S';
  if (result.failedLevelId) {
    const failed = levelResults.find((l) => l.levelId === result.failedLevelId);
    detail.textContent = `Kaskadę przerwał poziom ${result.failedLevelId}: ${failed.yes} / ${failed.total} „Tak”.`;
  } else {
    detail.textContent = 'Wszystkie poziomy zaliczone.';
  }
  desc.append(headline, detail);

  hero.append(value, desc);
  return hero;
}

function buildSummaryCard() {
  const card = document.createElement('article');
  card.className = 'q-card q-card--summary';

  const levelResults = computeLevelResults();
  const result = computeCascadeScore(levelResults);

  const eyebrow = document.createElement('div');
  eyebrow.className = 'eyebrow';
  eyebrow.textContent = 'Podsumowanie';
  const title = document.createElement('h3');
  title.className = 'q-text';
  title.tabIndex = -1;
  title.dataset.autofocus = '';
  title.textContent = 'Wynik audytu';

  // Poziomy: zaliczone (liczą się do wyniku), niezaliczony (przerwał kaskadę) i powyżej
  // niego — nawet komplet "Tak" już się nie liczy, co warto pokazać wprost.
  const failedIndex = levelResults.findIndex((l) => l.levelId === result.failedLevelId);
  const levelList = document.createElement('ul');
  levelList.className = 'summary-levels';
  levelResults.forEach((levelResult, index) => {
    let state = 'is-achieved';
    if (failedIndex !== -1 && index === failedIndex) state = 'is-failed';
    else if (failedIndex !== -1 && index > failedIndex) state = 'is-blocked';
    const li = document.createElement('li');
    li.className = `lvl-${levelResult.levelId.toLowerCase()} ${state}`;
    if (state === 'is-blocked') {
      li.title = `Nie liczy się do wyniku — kaskadę przerwał poziom ${result.failedLevelId}`;
    }
    const badge = document.createElement('span');
    badge.className = 'level-badge';
    badge.textContent = levelResult.levelId;
    const count = document.createElement('span');
    count.textContent = `${levelResult.yes} / ${levelResult.total} „Tak”`;
    li.append(badge, count);
    levelList.appendChild(li);
  });

  const issuesTitle = document.createElement('div');
  issuesTitle.className = 'summary-subtitle';
  issuesTitle.textContent = 'Niezgodności';

  const issues = document.createElement('ul');
  issues.className = 'summary-issues';
  questions.forEach((question, index) => {
    const entry = answers.get(question.id);
    if (entry?.answer !== 'no') return;
    const item = document.createElement('li');
    const code = document.createElement('strong');
    code.textContent = `${question.number} `;
    const body = document.createElement('div');
    body.className = 'issue-body';
    body.append(code, document.createTextNode(question.text));
    if (entry.comment) {
      const commentEl = document.createElement('div');
      commentEl.className = 'issue-comment';
      commentEl.textContent = entry.comment;
      body.appendChild(commentEl);
    }
    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'link-btn';
    editBtn.textContent = 'Zmień';
    editBtn.addEventListener('click', () => goTo(index));
    item.append(body, editBtn);
    issues.appendChild(item);
  });
  if (issues.children.length === 0) {
    const item = document.createElement('li');
    item.className = 'issue-none';
    item.textContent = 'Brak niezgodności.';
    issues.appendChild(item);
  }

  const commentWrap = document.createElement('label');
  commentWrap.className = 'q-comment';
  const commentLabel = document.createElement('span');
  commentLabel.className = 'field-label';
  commentLabel.textContent = 'Komentarz do audytu (opcjonalnie)';
  const comment = document.createElement('textarea');
  comment.rows = 2;
  comment.value = auditComment;
  comment.addEventListener('input', () => {
    auditComment = comment.value.trim();
  });
  commentWrap.append(commentLabel, comment);

  const status = document.createElement('span');
  status.className = 'form-status';
  status.setAttribute('role', 'status');

  const nav = document.createElement('div');
  nav.className = 'q-nav';
  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'btn';
  prevBtn.textContent = '← Poprzednie';
  prevBtn.addEventListener('click', () => goTo(currentIndex - 1));
  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'btn btn--primary';
  saveBtn.textContent = 'Zapisz audyt';
  saveBtn.addEventListener('click', () => saveAudit({ saveBtn, prevBtn, status }));
  nav.append(prevBtn, status, saveBtn);

  card.append(
    eyebrow, title, buildScoreHero(result, levelResults), levelList,
    issuesTitle, issues, commentWrap, nav,
  );
  return card;
}

async function saveAudit({ saveBtn, prevBtn, status }) {
  if (auditSaved || isAnimating) return;
  const dateInput = document.getElementById('auditDateInput');
  if (!dateInput.value) {
    status.textContent = 'Uzupełnij datę audytu.';
    status.className = 'form-status form-status--error';
    dateInput.focus();
    return;
  }

  saveBtn.disabled = true;
  prevBtn.disabled = true;
  const levelResults = computeLevelResults();
  const result = computeCascadeScore(levelResults);

  let record;
  try {
    // Osoba odpowiedzialna = bieżące przypisanie strefy w chwili zapisu (snapshot, jak
    // we wpisach ręcznych). null, jeśli strefa nie ma nikogo przypisanego w panelu admina.
    const personId = await dataStore.getCurrentAssignment(activeArea.id);
    record = await dataStore.saveAuditEntry({
      source: 'checklist',
      date: dateInput.value,
      clientId: activeClient.id,
      areaId: activeArea.id,
      personId,
      score: result.score,
      achievedLevelId: result.achievedLevelId,
      failedLevelId: result.failedLevelId,
      levelResults,
      answers: questions.map((q) => ({
        questionKey: q.key,
        levelId: q.level.id,
        number: q.number,
        text: q.text,
        answer: answers.get(q.id).answer,
        comment: answers.get(q.id).comment,
      })),
      comment: auditComment,
      enteredBy: getCurrentUsername(),
      enteredAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error(err);
    status.textContent = 'Nie udało się zapisać audytu. Spróbuj ponownie.';
    status.className = 'form-status form-status--error';
    saveBtn.disabled = false;
    prevBtn.disabled = false;
    return;
  }

  // Od tej chwili audyt jest zamknięty: bez nawigacji wstecz i bez pytania o porzucenie
  // przy powrocie do stref.
  auditSaved = true;
  answers = new Map();
  dateInput.disabled = true;
  await swapCard(1, () => {
    document.getElementById('questionStage').replaceChildren(buildSavedCard(record));
  });
}

function buildSavedCard(record) {
  const card = document.createElement('article');
  card.className = `q-card q-card--saved score-tone--${scoreTone(record.score)}`;

  const icon = document.createElement('div');
  icon.className = 'saved-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = '✓';

  const title = document.createElement('h3');
  title.className = 'q-text';
  title.tabIndex = -1;
  title.dataset.autofocus = '';
  title.textContent = 'Audyt zapisany';

  const detail = document.createElement('p');
  detail.className = 'saved-detail';
  const achieved = record.achievedLevelId ? levelById(record.achievedLevelId) : null;
  detail.textContent = `${activeArea.name} · wynik ${record.score}%`
    + (achieved ? ` (poziom ${achieved.label})` : '');

  const nav = document.createElement('div');
  nav.className = 'saved-actions';
  const clientsBtn = document.createElement('button');
  clientsBtn.type = 'button';
  clientsBtn.className = 'btn';
  clientsBtn.textContent = 'Zmień klienta';
  clientsBtn.addEventListener('click', () => showClientPicker());
  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'btn btn--primary';
  nextBtn.textContent = 'Audytuj kolejną strefę →';
  nextBtn.addEventListener('click', () => showZonePicker(activeClient));
  nav.append(clientsBtn, nextBtn);

  card.append(icon, title, detail, nav);
  return card;
}

function pluralStrefa(n) {
  if (n === 1) return 'strefa';
  const lastDigit = n % 10;
  const lastTwo = n % 100;
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14)) return 'strefy';
  return 'stref';
}
