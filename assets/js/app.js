import { initAuditFlow } from './auditFlow.js';
import { renderAuditHistory } from './auditHistory.js';
import { renderDashboard } from './dashboard.js';
import { renderAdminPanel } from './adminPanel.js';

// Wspólny z aplikacją-hostem klucz localStorage — motyw ma być jeden dla całej aplikacji,
// nie osobny dla tego modułu. Wartość początkowa jest już ustawiona synchronicznie przez
// inline <script> w <head> (index.html), więc tutaj tylko piszemy zmiany i nasłuchujemy
// zmian z zewnątrz.
const THEME_STORAGE_KEY = 'cp-theme';

function currentTheme() {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(THEME_STORAGE_KEY, theme);
}

function wireTheme() {
  const toggleBtn = document.getElementById('themeToggle');

  // W Fiege Cloud appka żyje w iframe hosta, który ma własny, zawsze widoczny przełącznik
  // motywu (współdzielący z nami "cp-theme") — nasz byłby zdublowanym UI, więc go chowamy.
  // Przy standalone developmencie (Live Server, bez hosta) window.self === window.top,
  // więc przycisk zostaje widoczny i działa.
  const isEmbedded = window.self !== window.top;
  if (isEmbedded) {
    toggleBtn.hidden = true;
  } else {
    toggleBtn.addEventListener('click', () => {
      setTheme(currentTheme() === 'dark' ? 'light' : 'dark');
    });
  }

  window.addEventListener('storage', (e) => {
    if (e.key === THEME_STORAGE_KEY && (e.newValue === 'dark' || e.newValue === 'light')) {
      document.documentElement.setAttribute('data-theme', e.newValue);
    }
  });
}

function wireTabs() {
  const tabs = document.querySelectorAll('.tab');
  const views = {
    audit: document.getElementById('view-audit'),
    history: document.getElementById('view-history'),
    dashboard: document.getElementById('view-dashboard'),
  };
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      tabs.forEach((t) => t.setAttribute('aria-selected', t === tab ? 'true' : 'false'));
      Object.entries(views).forEach(([key, el]) => {
        el.hidden = key !== tab.dataset.tab;
      });
      // Historia i dashboard nie mają własnego systemu zdarzeń — odświeżamy je za każdym
      // wejściem, żeby zawsze pokazywały świeże dane po zapisie audytu / zmianie w adminie.
      if (tab.dataset.tab === 'history') {
        renderAuditHistory();
      } else if (tab.dataset.tab === 'dashboard') {
        renderDashboard();
      }
    });
  });
}

// Panel admina to "cichy" widok — nie wchodzi w skład .tabs (Audyt / Historia audytów /
// Dashboard), więc chowa je razem z aktywnym widokiem zamiast przełączać między nimi.
// "Wróć" przywraca dokładnie tę zakładkę, która była aktywna przed wejściem do admina.
function wireAdminToggle() {
  const toggleBtn = document.getElementById('adminToggle');
  const backBtn = document.getElementById('adminBackBtn');
  const tabsNav = document.querySelector('.tabs');
  const adminView = document.getElementById('view-admin');

  toggleBtn.addEventListener('click', () => {
    tabsNav.hidden = true;
    document.getElementById('view-audit').hidden = true;
    document.getElementById('view-history').hidden = true;
    document.getElementById('view-dashboard').hidden = true;
    adminView.hidden = false;
    renderAdminPanel();
  });

  backBtn.addEventListener('click', () => {
    adminView.hidden = true;
    tabsNav.hidden = false;
    const activeTab = document.querySelector('.tab[aria-selected="true"]');
    const tabKey = activeTab ? activeTab.dataset.tab : 'audit';
    document.getElementById(`view-${tabKey}`).hidden = false;
  });
}

wireTheme();
wireTabs();
wireAdminToggle();
initAuditFlow();
