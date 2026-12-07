// Crisp geometric inline SVG sprite — zero network/font dependency, zero emoji.
const plannerIconPaths = Object.freeze({
  calendar: 'M5 5h14a1.5 1.5 0 0 1 1.5 1.5v13a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5v-13A1.5 1.5 0 0 1 5 5z M8 3v4m8-4v4M3.5 10h17M8 14h2m4 0h2m-8 3.5h2',
  today: 'M5 5h14a1.5 1.5 0 0 1 1.5 1.5v13a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5v-13A1.5 1.5 0 0 1 5 5z M8 3v4m8-4v4M3.5 10h17m-10 4h3v3h-3z',
  week: 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z M3 10h18M9 10v9M15 10v9',
  history: 'M3.5 12a8.5 8.5 0 1 1 2.5 6M3.5 5.5V11H9m3-3.5V12l3 1.8',
  refresh: 'M19.5 5v4.5H15m4.5 0a8 8 0 0 0-13.6-2.5M4.5 19v-4.5H9m-4.5 0a8 8 0 0 0 13.6 2.5',
  plus: 'M12 5v14M5 12h14',
  left: 'm14.5 6-6 6 6 6',
  right: 'm9.5 6 6 6-6 6',
  down: 'm6.5 9.5 5.5 5.5 5.5-5.5',
  arrow: 'M4.5 12h14.5m-5.5-5.5L19 12l-5.5 5.5',
  close: 'M6 6l12 12M6 18 18 6',
  trash: 'M4 7h16M9.5 7V4.5h5V7M6.5 7l.9 13h9.2l.9-13M10 11v5.5m4-5.5v5.5',
  more: 'M5 12h.1m6.9 0h.1m6.9 0h.1',
  undo: 'M8.5 5 3.5 9.5l5 4.5M4.5 9.5H14a5.5 5.5 0 0 1 0 11H11',
  book: 'M4 5.5c2.8-.9 5.5-.4 8 1 2.5-1.4 5.2-1.9 8-1v13c-2.8-.9-5.5-.4-8 1-2.5-1.4-5.2-1.9-8-1z M12 6.5v13',
  edit: 'm14 6 4 4M4.5 19.5l1-4.8L15.8 4.4a1.8 1.8 0 0 1 2.5 0l1.3 1.3a1.8 1.8 0 0 1 0 2.5L9.3 18.5z',
  image: 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z M3.5 17l4.8-4.8 3.7 3.7 3.8-4.5 4.7 5.6M8.5 9h.1',
  help: 'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0z M9.6 9.3a2.4 2.4 0 1 1 3.9 1.9c-.9.6-1.5 1.2-1.5 2.3m0 3h.1',
  chat: 'M20 5.5v11H9l-4.5 3.5v-3.5H4v-11z M8 9.5h8m-8 3.5h5',
  user: 'M15.5 8.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0z M4.5 20v-1.5a5.5 5.5 0 0 1 5.5-5.5h4a5.5 5.5 0 0 1 5.5 5.5V20',
  users: 'M12.5 8.5a3.2 3.2 0 1 1-6.4 0 3.2 3.2 0 1 1 6.4 0z M2.5 19.5v-1.5c0-5 13.5-5 13.5 0v1.5m-1-14c4.2 0 4.2 6.2 0 6.2m2.2 1.8c2.6.2 4.3 1.8 4.3 4.5v1.5',
  shield: 'm12 3.5 7.5 2.8v5.5c0 4.6-4.4 7.4-7.5 9.2-3.1-1.8-7.5-4.6-7.5-9.2V6.3z M8.5 12l2.5 2.5 4.8-5',
  exit: 'M10 4.5H5v15h5m5-12 4.5 4.5L15 16.5M9 12h10.5',
  attach: 'm8.5 13.5 5.5-5.5a2 2 0 0 1 2.8 2.8l-7.5 7.5a3.8 3.8 0 0 1-5.4-5.4L12.5 4.3a5 5 0 0 1 7.1 7.1l-8.4 8.4',
  link: 'm10 14 4-4m-1.5-2.5 2.8-2.8a3.8 3.8 0 0 1 5.4 5.4l-2.8 2.8m-5.4 1.6-2.8 2.8a3.8 3.8 0 0 1-5.4-5.4l2.8-2.8',
  file: 'M5.5 3.5h8.5l4.5 4.5v12.5h-13z M14 3.5V8h4.5M8.5 13h7m-7 3.5h5',
  cloud: 'M6.5 18a4.5 4.5 0 0 1-.5-9 6.5 6.5 0 0 1 12.6-1A4.2 4.2 0 0 1 18 18z',
  download: 'M12 4v11m-4.5-4.5L12 15l4.5-4.5M4.5 16.5V20h15v-3.5',
  upload: 'M12 15V4m-4.5 4.5L12 4l4.5 4.5M4.5 16.5V20h15v-3.5',
  mail: 'M3.5 5.5h17v13h-17z M3.5 6.5 12 13l8.5-6.5',
  copy: 'M8.5 8.5h11v12h-11z M15.5 8.5V3.5h-11v12h4',
  forward: 'M3.5 18.5c0-5.5 3-9.5 11.5-9.5V4.5l6.5 6.5-6.5 6.5V13c-4.8 0-7.8 1-11.5 5.5z',
  pin: 'M18.5 10c0 4.8-6.5 10.5-6.5 10.5S5.5 14.8 5.5 10a6.5 6.5 0 1 1 13 0z M14 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0z',
  lock: 'M5.5 10.5h13v10h-13z M8.5 10.5V7.5a3.5 3.5 0 1 1 7 0v3M12 14.5v2.5',
  clock: 'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0z M12 7v5l3.5 2',
  check: 'm4.5 12.5 4.8 4.8L19.5 7',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0z M12 2.5v2m0 15v2M2.5 12h2m15 0h2M5.3 5.3l1.4 1.4m10.6 10.6 1.4 1.4M5.3 18.7l1.4-1.4m10.6-10.6 1.4-1.4',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4a8.2 8.2 0 1 0 10.5 10.5z',
  folder: 'M3.5 5.5h6.5l2 2.5h8.5v11.5h-17z',
  bell: 'M5.5 17h13l-1.8-2.8v-3.7a4.7 4.7 0 0 0-9.4 0v3.7z M10 20a2 2 0 0 0 4 0',
  list: 'M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.1M4.5 12h.1M4.5 17.5h.1',
  alert: 'M12 4 3.5 19h17z M12 10v4m0 2.8h.1'
});

const plannerSymbols = Object.entries(plannerIconPaths).map(([name, path]) =>
  `<symbol id="ui-${name}" viewBox="0 0 24 24"><path d="${path}" fill="none" stroke="currentColor" stroke-width="${name === 'more' ? 3.2 : 1.75}" stroke-linecap="round" stroke-linejoin="round"/></symbol>`
).join('');
document.body.insertAdjacentHTML(
  'afterbegin',
  `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute;overflow:hidden;pointer-events:none" aria-hidden="true" focusable="false">${plannerSymbols}</svg>`
);

function uiIcon(name) {
  if (!Object.hasOwn(plannerIconPaths, name)) return '';
  return `<svg class="ui-icon" width="18" height="18" aria-hidden="true" focusable="false"><use href="#ui-${name}"></use></svg>`;
}

function setIconLabel(element, icon, text) {
  element.innerHTML = uiIcon(icon);
  element.append(document.createTextNode(' ' + text));
}
