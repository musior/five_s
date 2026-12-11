// Listy kontrolne 5S przepisane z arkusza "Arkusz 5S - Kryteria" (3M: PDF + poprawki
// ze zrzutów; Solventum i Fujitsu: zrzuty arkusza). Pytania wspólne
// dla wielu stref trzymamy raz w QUESTIONS i odwołujemy się do nich po kluczu — dzięki
// temu przy późniejszym liczeniu KPI da się porównywać to samo pytanie między strefami.
// Kolejność pytań w każdej strefie jest dokładnie taka jak w arkuszu.

export const LEVELS = [
  { id: '1S', label: '1S', name: 'Sortowanie', weight: 20 },
  { id: '2S', label: '2S', name: 'Systematyka', weight: 40 },
  { id: '3S', label: '3S', name: 'Sprzątanie', weight: 60 },
  { id: '4S', label: '4S', name: 'Standaryzacja', weight: 80 },
  { id: '5S', label: '5S', name: 'Samodyscyplina', weight: 100 },
];

export const QUESTIONS = {
  visualStandard: 'Czy obszar jest zgodny ze standardami wizualnymi? Zbędne elementy zostały usunięte?',
  designatedPlace: 'Czy wszystkie przedmioty posiadają swoje wyznaczone miejsce i czy znajdują się w tych miejscach?',
  zoneLines: 'Czy linie strefowe (brązowe, żółte, białe) nie są przekroczone?',
  shadowBoards: 'Czy tablice cieni są kompletne i posiadają „swoje” elementy?',
  personalItems: 'Czy rzeczy osobiste znajdują się w wyznaczonych miejscach/pojemnikach?',
  minMaxLevels: 'Czy wszystkie materiały magazynowe mają zachowany poziom minimalny i czy nie jest przekroczony poziom maksymalny?',
  fireRoutes: 'Czy sprzęt p. poż. / drzwi ewakuacyjne / drogi komunikacyjne / ścieżki piesze nie są zastawione?',
  cleanFloor: 'Czy podłoga jest czysta? (Nie ma odpadów po etykietach, folii, złomu paletowego). Czy nie ma kurzu na biurkach, szafkach?',
  mapping: 'Czy mapping jest w dobrym stanie (linie nie są częściowo usunięte lub potargane)?',
  wasteBins: 'Czy kosze na odpady nie są przepełnione?',
  cleaningPlan: 'Czy istnieją instrukcje sprzątania i plan sprzątania jest przestrzegany?',
  screenLocked: 'Czy ekran komputera jest zablokowany podczas gdy nie ma przy nim operatora?',
  desksOrder: 'Czy na biurkach i stanowiskach komputerowych panuje porządek?',
  documentsShredded: 'Czy w koszach nie znajdują się dokumenty zawierające informacje? Czy dokumenty są niszczone w niszczarce?',
  lastAuditVisualized: 'Czy wyniki ostatniego audytu 5S są zwizualizowane?',
  actionPlanDone: 'Czy podjęto plan działań dla niezgodności i zrealizowano zadania wynikające z poprzedniego audytu?',

  // Pytania specyficzne dla pojedynczych stref
  maintenanceMaterials: 'Czy jest zachowany porządek w strefie materiałów konserwatorskich i widlatex?',
  palletsOnTracks: 'Czy palety oraz regały nie wychodzą poza wyznaczone tory?',
  noEmptyPalletsPicking: 'Czy w strefie regałów do pickingu nie są składowane puste palety?',
  mezzanineMaterials: 'Czy na strefie materiałów magazynowych przed antresolą panuje porządek?',
  wrapperLabels: 'Czy etykiety z foliarki zostały usunięte?',
  desksOnly: 'Czy na biurkach panuje porządek?',
  forkliftsParked: 'Czy wózki są zaparkowane na miejscach parkingowych?',
  batteriesInPlace: 'Czy baterie i prostowniki znajdują się na swoim miejscu?',
  batteriesSecured: 'Czy baterie podłączone do ładowania są poprawnie zabezpieczone?',
  locationCards: 'Czy karty lokalizacji znajdują się w wyznaczonych miejscach?',
  palletStorage: 'Czy strefa składowania palet jest uporządkowana? Brak złomu paletowego.',
  recoveredPalletStorage: 'Czy strefa składowania palet z odzysku jest uporządkowana? Brak złomu paletowego.',
  printerTable: 'Czy na stoliku z drukarką panuje porządek?',
  rampsOrder: 'Czy na rampach panuje porządek?',
  styrofoamContainer: 'Czy pojemnik ze styropianem nie jest przepełniony?',
  workbenchOrder: 'Czy w strefie roboczej (stół roboczy) panuje porządek?',
  printZoneOrder: 'Czy strefa wydruku jest uporządkowana? Brak przesypujących się śmieci w kontenerze.',
  discrepancyRepackOrder: 'Czy na strefie rozbieżności i strefach przepakowania panuje porządek?',
  discrepancyZoneOffice: 'Czy na strefie rozbieżności przed biurem panuje ład i porządek?',
  returnsDiscrepancyOrder: 'Czy na strefie zwrotów i rozbieżności panuje porządek?',
  wasteContainersEmptied: 'Czy kontenery na śmieci są opróżniane na bieżąco? Brak przesypujących się śmieci.',
  // Inne brzmienie niż forkliftsParked (3M), więc osobny klucz — nie scalamy bez decyzji.
  forkliftsInZones: 'Czy wózki widłowe znajdują się w swoich strefach na parkingu?',
};

// 1S, 4S i 5S są identyczne we wszystkich strefach arkusza.
const LEVEL_1S = ['visualStandard'];
const LEVEL_4S = ['lastAuditVisualized'];
const LEVEL_5S = ['actionPlanDone'];

function checklist(title, level2S, level3S) {
  return {
    title,
    levels: {
      '1S': LEVEL_1S,
      '2S': level2S,
      '3S': level3S,
      '4S': LEVEL_4S,
      '5S': LEVEL_5S,
    },
  };
}

// Klucz = areaId z dataStore (five_s.areas). title = nazwa strefy dokładnie jak w arkuszu.
export const CHECKLISTS = {
  'vas-cp': checklist(
    'VAS/CP',
    ['designatedPlace', 'zoneLines', 'shadowBoards', 'personalItems', 'minMaxLevels', 'fireRoutes'],
    ['cleanFloor', 'mapping', 'wasteBins', 'cleaningPlan', 'screenLocked', 'desksOrder', 'documentsShredded'],
  ),
  'kitting-converting': checklist(
    'Kitting & Converting',
    ['designatedPlace', 'zoneLines', 'shadowBoards', 'personalItems', 'minMaxLevels', 'fireRoutes'],
    ['cleanFloor', 'mapping', 'wasteBins', 'cleaningPlan', 'documentsShredded'],
  ),
  'materialy-koloryt': checklist(
    'Materiały magazynowe + Koloryt',
    ['designatedPlace', 'zoneLines', 'fireRoutes', 'minMaxLevels', 'maintenanceMaterials'],
    ['cleanFloor', 'mapping', 'wasteBins', 'cleaningPlan', 'documentsShredded'],
  ),
  'tory-regaly': checklist(
    'Tory, tory pod AS, regały do pickingu',
    ['designatedPlace', 'zoneLines', 'fireRoutes', 'palletsOnTracks', 'minMaxLevels', 'noEmptyPalletsPicking', 'shadowBoards'],
    ['cleanFloor', 'mapping', 'wasteBins', 'cleaningPlan', 'documentsShredded'],
  ),
  antresola: checklist(
    'Antresola',
    ['designatedPlace', 'shadowBoards', 'minMaxLevels', 'mezzanineMaterials', 'fireRoutes'],
    ['cleanFloor', 'mapping', 'wasteBins', 'cleaningPlan', 'documentsShredded'],
  ),
  foliowanie: checklist(
    'Foliowanie',
    ['designatedPlace', 'shadowBoards', 'fireRoutes', 'minMaxLevels', 'personalItems'],
    ['cleanFloor', 'mapping', 'wrapperLabels', 'wasteBins', 'cleaningPlan', 'documentsShredded'],
  ),
  rampy: checklist(
    'Rampy załadunkowe / rozładunkowe',
    ['designatedPlace', 'zoneLines', 'fireRoutes', 'shadowBoards'],
    ['cleanFloor', 'desksOnly', 'mapping', 'wasteBins', 'cleaningPlan', 'screenLocked', 'desksOrder', 'documentsShredded'],
  ),
  temperatura: checklist(
    'Temperatura kontrolowana',
    ['designatedPlace', 'fireRoutes'],
    ['cleanFloor', 'mapping', 'wasteBins', 'cleaningPlan', 'documentsShredded'],
  ),
  przepakowywanie: checklist(
    'Przepakowanie uszkodzeń',
    ['designatedPlace', 'zoneLines', 'fireRoutes', 'minMaxLevels', 'shadowBoards'],
    ['cleanFloor', 'mapping', 'wasteBins', 'cleaningPlan', 'screenLocked', 'desksOrder', 'documentsShredded'],
  ),
  'parking-wozki': checklist(
    'Parking wózków + akumulatorownia',
    ['designatedPlace', 'fireRoutes', 'forkliftsParked', 'batteriesInPlace'],
    ['cleanFloor', 'mapping', 'wasteBins', 'batteriesSecured', 'cleaningPlan', 'documentsShredded'],
  ),
  kontrola: checklist(
    'Kontrola',
    ['designatedPlace', 'shadowBoards', 'fireRoutes', 'minMaxLevels', 'personalItems'],
    ['cleanFloor', 'mapping', 'wasteBins', 'cleaningPlan', 'screenLocked', 'desksOrder', 'documentsShredded'],
  ),
  'sortowanie-odpadow': checklist(
    'Sortowanie odpadów',
    ['designatedPlace', 'zoneLines', 'fireRoutes', 'minMaxLevels', 'shadowBoards'],
    ['cleanFloor', 'mapping', 'wasteBins', 'cleaningPlan', 'documentsShredded'],
  ),
  'cross-dock': checklist(
    'Cross dock',
    ['designatedPlace', 'zoneLines', 'fireRoutes', 'minMaxLevels', 'shadowBoards'],
    ['cleanFloor', 'mapping', 'wrapperLabels', 'wasteBins', 'cleaningPlan', 'screenLocked', 'desksOrder', 'documentsShredded'],
  ),
  'sortowanie-m3': checklist(
    'Sortowanie M3',
    ['designatedPlace', 'zoneLines', 'fireRoutes', 'minMaxLevels', 'shadowBoards', 'locationCards'],
    ['cleanFloor', 'mapping', 'wasteBins', 'cleaningPlan', 'documentsShredded'],
  ),
  'robieznosci-kz': checklist(
    'Rozbieżności',
    ['designatedPlace', 'zoneLines', 'fireRoutes', 'minMaxLevels', 'shadowBoards'],
    ['cleanFloor', 'mapping', 'wasteBins', 'cleaningPlan', 'screenLocked', 'desksOrder', 'documentsShredded'],
  ),
  'skladowanie-palet': checklist(
    'Składowanie pustych palet',
    ['designatedPlace', 'zoneLines', 'fireRoutes', 'minMaxLevels'],
    ['cleanFloor', 'mapping', 'wasteBins', 'cleaningPlan', 'documentsShredded'],
  ),
  'zwroty-kreowanie': checklist(
    'Zwroty + kreowanie',
    ['designatedPlace', 'zoneLines', 'fireRoutes', 'minMaxLevels'],
    ['cleanFloor', 'mapping', 'wasteBins', 'cleaningPlan', 'screenLocked', 'desksOrder', 'documentsShredded'],
  ),

  // --- Solventum ---
  'solventum-magazyn': checklist(
    'Solventum',
    ['designatedPlace', 'zoneLines', 'fireRoutes', 'palletsOnTracks', 'minMaxLevels', 'noEmptyPalletsPicking', 'shadowBoards'],
    ['cleanFloor', 'mapping', 'wasteBins', 'cleaningPlan', 'screenLocked', 'desksOrder', 'documentsShredded'],
  ),
  // W arkuszu Steri Gas pytanie o sprzęt p. poż. występuje dwa razy (2S.4 i 2S.6) —
  // błąd kopiowania, liczymy je raz.
  'steri-gas': checklist(
    'Steri Gas',
    ['designatedPlace', 'zoneLines', 'shadowBoards', 'fireRoutes', 'minMaxLevels'],
    ['cleanFloor', 'mapping', 'wasteBins', 'cleaningPlan', 'documentsShredded'],
  ),

  // --- Fujitsu ---
  'fujitsu-akumulatorownia': checklist(
    'Akumulatorownia',
    ['designatedPlace', 'fireRoutes', 'shadowBoards', 'zoneLines'],
    ['cleanFloor', 'wasteBins', 'cleaningPlan', 'documentsShredded'],
  ),
  'fujitsu-inbound': checklist(
    'Inbound',
    ['designatedPlace', 'fireRoutes', 'shadowBoards', 'zoneLines'],
    ['cleanFloor', 'wasteBins', 'palletStorage', 'recoveredPalletStorage', 'printerTable', 'rampsOrder', 'documentsShredded', 'cleaningPlan'],
  ),
  'fujitsu-spare-parts': checklist(
    'Spare parts',
    ['designatedPlace', 'fireRoutes', 'shadowBoards', 'zoneLines'],
    ['cleanFloor', 'wasteBins', 'styrofoamContainer', 'screenLocked', 'desksOrder', 'documentsShredded', 'cleaningPlan'],
  ),
  'fujitsu-klimatherm': checklist(
    'Klimatherm',
    ['designatedPlace', 'fireRoutes', 'shadowBoards', 'minMaxLevels', 'zoneLines'],
    ['cleanFloor', 'workbenchOrder', 'printZoneOrder', 'palletStorage', 'wasteBins', 'discrepancyRepackOrder', 'documentsShredded', 'cleaningPlan'],
  ),
  'fujitsu-outbound': checklist(
    'Outbound',
    ['designatedPlace', 'fireRoutes', 'forkliftsInZones', 'minMaxLevels', 'zoneLines', 'shadowBoards'],
    ['cleanFloor', 'printZoneOrder', 'discrepancyZoneOffice', 'rampsOrder', 'documentsShredded', 'cleaningPlan'],
  ),
  'fujitsu-dystrybucja': checklist(
    'Dystrybucja',
    ['designatedPlace', 'fireRoutes', 'shadowBoards', 'zoneLines'],
    ['cleanFloor', 'returnsDiscrepancyOrder', 'wasteContainersEmptied', 'screenLocked', 'desksOrder', 'documentsShredded', 'cleaningPlan'],
  ),
};
