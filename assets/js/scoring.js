// Zasady liczenia i kolorowania wyniku 5S — w jednym miejscu, żeby formularz audytu
// i dashboard nie rozjechały się przy zmianie progów.

// Progi kolorowania (good/warn/bad) dopasowane do skali wyniku 0/20/40/60/80/100 —
// punkt startowy do skorygowania przez użytkownika, gdy pozna realne rozkłady wyników.
export const GOOD_THRESHOLD = 80;
export const WARN_THRESHOLD = 60;

export function scoreTone(score) {
  if (score >= GOOD_THRESHOLD) return 'good';
  if (score >= WARN_THRESHOLD) return 'warn';
  return 'bad';
}

// Wynik kaskadowy: strefa osiąga poziom nS tylko wtedy, gdy WSZYSTKIE pytania z poziomów
// 1S…nS mają "Tak". Wynik = waga najwyższego takiego poziomu (1S = 20% … 5S = 100%);
// "Nie" już w 1S daje 0%. Pierwszy niezaliczony poziom przerywa kaskadę, nawet jeśli
// wyższe poziomy są w komplecie.
//
// levelResults: [{ levelId, weight, total, yes }] w kolejności 1S → 5S.
export function computeCascadeScore(levelResults) {
  let achieved = null;
  for (const level of levelResults) {
    if (level.yes < level.total) {
      return { score: achieved ? achieved.weight : 0, achievedLevelId: achieved?.levelId ?? null, failedLevelId: level.levelId };
    }
    achieved = level;
  }
  return { score: achieved ? achieved.weight : 0, achievedLevelId: achieved?.levelId ?? null, failedLevelId: null };
}
