export function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

// Poniedziałek jako 0, w przeciwieństwie do Date.getDay() (niedziela=0) —
// potrzebne do wyznaczenia granic tygodnia audytowego (pon–nd, jak w arkuszu Excel).
export function mondayIndexedDayOfWeek(date) {
  return (date.getDay() + 6) % 7;
}

export function startOfWeek(date) {
  return addDays(date, -mondayIndexedDayOfWeek(date));
}

export function endOfWeek(date) {
  return addDays(startOfWeek(date), 6);
}

export function startOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function endOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0);
}

export function formatDatePl(date) {
  if (!date) return '—';
  return date.toLocaleDateString('pl-PL');
}

// Konwersja do/z formatu, jakiego oczekuje <input type="date"> ("YYYY-MM-DD") — to samo
// jest używane jako klucz porównań dat w dataStore.js (proste porównanie stringów).
export function toDateInputValue(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function fromDateInputValue(value) {
  if (!value) return null;
  const [y, m, d] = value.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}
