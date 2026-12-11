import * as dataStore from './dataStore.js';
import { startOfToday, toDateInputValue, fromDateInputValue, formatDatePl } from './dateUtils.js';

let clients = [];
let areas = [];
let people = [];
let clientsById = new Map();
let wired = false;

export async function renderAdminPanel() {
  [clients, areas, people] = await Promise.all([
    dataStore.getClients(),
    dataStore.getAreas(),
    dataStore.getPeople(),
  ]);
  clientsById = new Map(clients.map((c) => [c.id, c]));

  renderAreaClientOptions();
  renderAreasTable();
  renderPeopleTable();
  await renderAssignmentsTable();

  if (!wired) {
    wireForms();
    wired = true;
  }
}

function wireForms() {
  document.getElementById('adminAreaForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const clientId = document.getElementById('adminAreaClientSelect').value;
    const nameInput = document.getElementById('adminAreaNameInput');
    const name = nameInput.value.trim();
    if (!clientId || !name) return;
    await dataStore.addArea({ clientId, name });
    nameInput.value = '';
    await renderAdminPanel();
  });

  document.getElementById('adminPersonForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const nameInput = document.getElementById('adminPersonNameInput');
    const name = nameInput.value.trim();
    if (!name) return;
    await dataStore.addPerson({ name });
    nameInput.value = '';
    await renderAdminPanel();
  });
}

function renderAreaClientOptions() {
  const select = document.getElementById('adminAreaClientSelect');
  select.innerHTML = '';
  clients.forEach((client) => {
    const option = document.createElement('option');
    option.value = client.id;
    option.textContent = client.name;
    select.appendChild(option);
  });
}

function textCell(text) {
  const td = document.createElement('td');
  td.textContent = text;
  return td;
}

function statusCell(isActive) {
  const td = document.createElement('td');
  const span = document.createElement('span');
  span.className = `status-dot ${isActive ? 'status-dot--active' : 'status-dot--inactive'}`;
  span.textContent = isActive ? 'Aktywny' : 'Nieaktywny';
  td.appendChild(span);
  return td;
}

function actionCell(isActive, onToggle) {
  const td = document.createElement('td');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'link-btn';
  btn.textContent = isActive ? 'Dezaktywuj' : 'Aktywuj';
  btn.addEventListener('click', onToggle);
  td.appendChild(btn);
  return td;
}

function renderAreasTable() {
  const tbody = document.getElementById('adminAreasBody');
  tbody.innerHTML = '';
  areas.forEach((area) => {
    const isActive = area.active !== false;
    const tr = document.createElement('tr');
    tr.appendChild(textCell(clientsById.get(area.clientId)?.name ?? area.clientId));
    tr.appendChild(textCell(area.name));
    tr.appendChild(statusCell(isActive));
    tr.appendChild(
      actionCell(isActive, async () => {
        await dataStore.setAreaActive(area.id, !isActive);
        await renderAdminPanel();
      }),
    );
    tbody.appendChild(tr);
  });
}

function renderPeopleTable() {
  const tbody = document.getElementById('adminPeopleBody');
  tbody.innerHTML = '';
  people.forEach((person) => {
    const isActive = person.active !== false;
    const tr = document.createElement('tr');
    tr.appendChild(textCell(person.name));
    tr.appendChild(statusCell(isActive));
    tr.appendChild(
      actionCell(isActive, async () => {
        await dataStore.setPersonActive(person.id, !isActive);
        await renderAdminPanel();
      }),
    );
    tbody.appendChild(tr);
  });
}

async function renderAssignmentsTable() {
  const assignments = await dataStore.getCurrentAssignments();
  const byArea = new Map(assignments.map((a) => [a.areaId, a]));

  const tbody = document.getElementById('adminAssignmentsBody');
  tbody.innerHTML = '';

  areas
    .filter((area) => area.active !== false)
    .forEach((area) => {
      const current = byArea.get(area.id);
      const person = current ? people.find((p) => p.id === current.personId) : null;

      const tr = document.createElement('tr');
      tr.appendChild(textCell(area.name));
      tr.appendChild(textCell(person ? person.name : '— brak —'));
      tr.appendChild(
        textCell(current?.obowiazujeOd ? formatDatePl(fromDateInputValue(current.obowiazujeOd)) : '—'),
      );

      const actionTd = document.createElement('td');
      actionTd.appendChild(buildReassignForm(area.id, current?.personId));
      tr.appendChild(actionTd);

      tbody.appendChild(tr);
    });
}

// Narzędzie do roszady: wybór nowej osoby + data "obowiązuje od" (domyślnie dziś).
// Stare wpisy audytu mają własny snapshot osoby, więc zmiana tu ich nie dotyczy —
// patrz dataStore.setCurrentAssignment.
function buildReassignForm(areaId, currentPersonId) {
  const form = document.createElement('form');
  form.className = 'admin-form';
  form.style.padding = '0';
  form.style.margin = '0';

  const select = document.createElement('select');
  people
    .filter((person) => person.active !== false)
    .forEach((person) => {
      const option = document.createElement('option');
      option.value = person.id;
      option.textContent = person.name;
      if (person.id === currentPersonId) option.selected = true;
      select.appendChild(option);
    });

  const dateInput = document.createElement('input');
  dateInput.type = 'date';
  dateInput.value = toDateInputValue(startOfToday());

  const submitBtn = document.createElement('button');
  submitBtn.type = 'submit';
  submitBtn.className = 'btn btn--sm';
  submitBtn.textContent = 'Zmień';

  form.appendChild(select);
  form.appendChild(dateInput);
  form.appendChild(submitBtn);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!select.value) return;
    await dataStore.setCurrentAssignment(areaId, select.value, dateInput.value || toDateInputValue(startOfToday()));
    await renderAdminPanel();
  });

  return form;
}
