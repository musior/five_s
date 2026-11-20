// Poza hostem cloud.fiege (np. przy lokalnym developmencie przez Live Server)
// window.xcloud w ogóle nie istnieje, więc odczyt musi mieć bezpieczny fallback.
export function getCurrentUsername() {
  try {
    return window.xcloud?.account?.username ?? 'lokalny-test-user';
  } catch {
    return 'lokalny-test-user';
  }
}
