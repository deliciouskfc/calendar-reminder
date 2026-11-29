// One inline sprite keeps static and dynamic controls independent of network and fonts.
const plannerIconPaths = Object.freeze({
  calendar: 'M5 5h14a1 1 0 0 1 1 1v14H4V6a1 1 0 0 1 1-1z M8 3v4m8-4v4M4 10h16m-12 4h2m4 0h2m-8 3h2',
  today: 'M5 5h14a1 1 0 0 1 1 1v14H4V6a1 1 0 0 1 1-1z M8 3v4m8-4v4M4 10h16m-10 4h4v3h-4z',
  week: 'M3 5h18v15H3z M3 10h18m-12 0v10m6-10v10',
  history: 'M3 11a9 9 0 1 1 2.6 7M3 5v6h6m3-4v5l3 2',
  refresh: 'M20 4v5h-5m5 0a8.5 8.5 0 0 0-14-3M4 20v-5h5m-5 0a8.5 8.5 0 0 0 14 3',
  plus: 'M12 5v14M5 12h14',
  left: 'm15 5-7 7 7 7', right: 'm9 5 7 7-7 7', down: 'm6 9 6 6 6-6',
  arrow: 'M4 12h15m-6-6 6 6-6 6', close: 'M6 6l12 12M6 18 18 6',
  trash: 'M3 7h18M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6',
  more: 'M4 12h.1m7.9 0h.1m7.9 0h.1', undo: 'M8 4 3 9l5 5M4 9h10a6 6 0 0 1 0 12',
  book: 'M3 5c3-1 6-.5 9 1 3-1.5 6-2 9-1v14c-3-1-6-.5-9 1-3-1.5-6-2-9-1z M12 6v14',
  edit: 'm14 6 4 4m-14 9 1-5L16 3a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L10 19l-6 1z',
  image: 'M3 4h18v16H3z M3 17l5-5 4 4 4-5 5 6M8 8h.1',
  help: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0z M9.5 9a2.5 2.5 0 1 1 4 2c-1 .7-1.5 1.3-1.5 2.5m0 3h.1',
  chat: 'M21 5v12H9l-5 4v-4H3V5z M7 9h10m-10 4h6',
  user: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0z M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2',
  users: 'M13 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0z M2 20v-2c0-6 15-6 15 0v2m-1-15c5 0 5 7 0 7m2 2c3 0 4 2 4 4v2',
  shield: 'm12 3 8 3v6c0 5-5 8-8 10-3-2-8-5-8-10V6z M8 12l3 3 5-6',
  exit: 'M10 4H4v16h6m5-13 5 5-5 5M8 12h12',
  attach: 'm8 14 6-6a2 2 0 0 1 3 3l-8 8a4 4 0 0 1-6-6L13 3a5 5 0 0 1 7 7l-9 9',
  link: 'm10 14 4-4m-2-2 3-3a4 4 0 0 1 6 6l-3 3m-6 2-3 3a4 4 0 0 1-6-6l3-3',
  file: 'M5 3h9l5 5v13H5z M14 3v6h5M8 13h8m-8 4h6',
  cloud: 'M6 18a5 5 0 0 1-.6-10A7 7 0 0 1 19 9a4.5 4.5 0 0 1-.5 9z',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5', upload: 'M12 16V4m-5 5 5-5 5 5M4 16v5h16v-5',
  mail: 'M3 5h18v14H3z M3 6l9 7 9-7',
  copy: 'M8 8h12v13H8z M16 8V3H3v14h5', forward: 'M3 19c0-6 3-10 12-10V4l7 7-7 7v-5c-5 0-8 1-12 6z',
  pin: 'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0z M14 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0z',
  lock: 'M5 10h14v11H5z M8 10V7a4 4 0 1 1 8 0v3m-4 5v2',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0z M12 6v6l4 2',
  check: 'm4 12 5 5L20 6', sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0z M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  folder: 'M3 5h7l2 3h9v12H3z', bell: 'M5 17h14l-2-3v-4a5 5 0 0 0-10 0v4z M10 20a2 2 0 0 0 4 0',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.1M4 12h.1M4 18h.1'
});

const plannerSymbols = Object.entries(plannerIconPaths).map(([name, path]) =>
  `<symbol id="ui-${name}" viewBox="0 0 24 24"><path d="${path}" fill="none" stroke="currentColor" stroke-width="${name === 'more' ? 3.6 : 1.7}" stroke-linecap="round" stroke-linejoin="round"/></symbol>`
).join('');
document.body.insertAdjacentHTML('afterbegin', `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute;overflow:hidden;pointer-events:none" aria-hidden="true" focusable="false">${plannerSymbols}</svg>`);

function uiIcon(name) {
  if (!Object.hasOwn(plannerIconPaths, name)) return '';
  return `<svg class="ui-icon" width="18" height="18" aria-hidden="true" focusable="false"><use href="#ui-${name}"></use></svg>`;
}

function setIconLabel(element, icon, text) {
  element.innerHTML = uiIcon(icon);
  element.append(document.createTextNode(' ' + text));
}
