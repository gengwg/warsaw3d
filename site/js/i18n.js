// interface text is keyed by its English form; place cards carry both languages (see places.js)
const PL = {
  'Warsaw in 3D': 'Warszawa w 3D', 'Warsaw': 'Warszawa', 'The Polish capital on the Vistula, rebuilt from the real map. How do you want to see it?': 'Stolica nad Wisłą odtworzona na podstawie prawdziwej mapy. Jak chcesz ją zwiedzić?',
  'Ride': 'Rower', 'Cycle through the streets': 'Przejedź się ulicami', 'Fly': 'Lot', 'See the city from above the roofs': 'Zobacz miasto z góry', 'Tram': 'Tramwaj', 'Cross the Vistula by tram': 'Przez Wisłę tramwajem', 'Tour': 'Wycieczka', 'Sit back and be shown around': 'Usiądź wygodnie i oglądaj',
  'Day': 'Dzień', 'Dusk': 'Zmierzch', 'Night': 'Noc', 'Clear': 'Pogodnie', 'Rain': 'Deszcz', 'Snow': 'Śnieg', 'Fireworks': 'Fajerwerki', 'Sound': 'Dźwięk', 'Places': 'Miejsca', 'About': 'O stronie', 'City centre': 'Centrum', 'Whole map': 'Cała mapa',
  'Left': 'W lewo', 'Right': 'W prawo', 'Brake': 'Hamuj', 'Pedal': 'Jedź', 'Go': 'Naprzód', 'Back': 'Wstecz', 'Up': 'W górę', 'Down': 'W dół', 'steer': 'skręcanie', 'faster': 'szybciej', 'bell': 'dzwonek', 'forward': 'naprzód', 'up, down': 'góra, dół', 'look around': 'rozglądanie się', 'next place': 'następne miejsce', 'Drag': 'Przeciągnij', 'Space': 'Spacja', 'pedal': 'jazda', 'brake': 'hamulec',
  'Map data ©': 'Dane mapy ©', 'OpenStreetMap contributors': 'autorzy OpenStreetMap', 'km/h': 'km/h', 'Where to? You can click the map too': 'Dokąd? Możesz też kliknąć mapę', 'About and sources': 'O stronie i źródłach', 'Sources': 'Źródła', 'Note: ': 'Uwaga: ', 'Close': 'Zamknij', 'Open the map': 'Otwórz mapę', 'Controls': 'Sterowanie', '3D scene of Warsaw': 'Trójwymiarowa Warszawa',
  'Loading the map': 'Wczytywanie mapy', 'Laying out the ground': 'Wyrównywanie terenu', 'Paving streets, painting zebra crossings': 'Układanie ulic, malowanie pasów', 'Laying tram tracks': 'Układanie torów tramwajowych', 'Plastering the walls': 'Tynkowanie ścian', 'Building 35,000 houses': 'Budowa 35 tysięcy domów', 'Building the landmarks': 'Budowa najważniejszych obiektów', 'Planting trees, lighting lamps, starting the trams': 'Sadzenie drzew, zapalanie latarni, uruchamianie tramwajów', 'Almost there': 'Już prawie', 'Ready': 'Gotowe',
  'Something went wrong while loading. Refresh the page to try again.': 'Coś poszło nie tak podczas wczytywania. Odśwież stronę i spróbuj ponownie.', 'This browser cannot show 3D (WebGL is unavailable). Try another browser or turn on hardware acceleration.': 'Ta przeglądarka nie pokaże grafiki 3D (brak WebGL). Spróbuj innej albo włącz akcelerację sprzętową.',
};
let saved = null; try { saved = localStorage.getItem('warsaw-lang'); } catch { }
export const i18n = { lang: saved === 'en' || saved === 'pl' ? saved : (navigator.languages || [navigator.language || 'en']).some(l => /^pl/i.test(l)) ? 'pl' : 'en' };
const pl = () => i18n.lang === 'pl';
export const t = s => pl() ? PL[s] ?? s : s;
export const mapName = s => t(s);
export const placeText = p => pl() ? { n: p.pl[0], t: p.pl[1], approx: p.approx && p.pl[2] } : p;
export const loadingKB = n => pl() ? `Wczytywanie mapy, pobrano ${n} KB` : `Loading the map, ${n} KB received`;
export function applyStatic() {
  document.documentElement.lang = i18n.lang; document.title = t('Warsaw in 3D');
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t);
  for (const e of document.querySelectorAll('[data-a]')) e.setAttribute('aria-label', t(e.dataset.a));
  for (const e of document.querySelectorAll('[data-only]')) e.hidden = e.dataset.only !== i18n.lang;
  for (const e of document.querySelectorAll('.lang')) { e.textContent = pl() ? 'English' : 'Polski'; e.lang = pl() ? 'en' : 'pl'; }
}
export function toggleLang() { i18n.lang = pl() ? 'en' : 'pl'; try { localStorage.setItem('warsaw-lang', i18n.lang); } catch { } applyStatic(); }
