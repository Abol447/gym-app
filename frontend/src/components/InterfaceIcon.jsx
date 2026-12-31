import React from 'react';

const paths = {
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.5 1.5 M17.5 17.5 19 19 M19 5l-1.5 1.5 M6.5 17.5 5 19',
  moon: 'M20.9 13.3A9 9 0 1 1 10.7 3.1a7 7 0 0 0 10.2 10.2Z',
  feedback: 'M4 4h16v12H9l-5 4V4 M8 8h8 M8 12h5',
  nutrition: 'M4 3v5a3 3 0 0 0 6 0V3 M7 3v18 M19 21V3c-3 2-5 5-5 9h5',
  capsule: 'M8 5a5 5 0 0 1 7 0l4 4a5 5 0 0 1 0 7l-3 3a5 5 0 0 1-7 0l-4-4a5 5 0 0 1 0-7z M7 17L17 7',
  menu: 'M4 6h16 M4 12h16 M4 18h16',
  dashboard: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  program: 'M6 3h9l4 4v14H5V3h1 M14 3v5h5 M12 11v6 M9 14h6',
  library: 'M3 8v8 M7 5v14 M17 5v14 M21 8v8 M7 12h10',
  reports: 'M4 3v17h17 M8 16v-4 M13 16V8 M18 16V5',
  lock: 'M6 10h12v10H6z M8 10V7a4 4 0 0 1 8 0v3 M12 14v2',
  logout: 'M10 4H4v16h6 M9 12h12 M17 8l4 4-4 4',
  phone: 'M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M11 17h2',
  telegram: 'M21 3 3 11l7 2 2 7 3-5 4 3 2-15Z M10 13 21 3',
  eye: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  eyeOff: 'M3 3l18 18 M10 6.2C16 5 20 9 22 12a17 17 0 0 1-3 3.4 M6 7.5A18 18 0 0 0 2 12s4 6 10 6c1.4 0 2.7-.3 3.8-.8',
  arrow: 'M20 12H4 M10 6l-6 6 6 6',
  chevronDown: 'M6 9l6 6 6-6',
  chevronRight: 'M9 6l6 6-6 6',
  chevronLeft: 'M15 6l-6 6 6 6',
  calendar: 'M4 5h16v16H4z M8 3v4 M16 3v4 M4 10h16 M8 14h2 M14 14h2 M8 17h2',
  person: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z M12 7v5l3 2',
  check: 'M5 12l4 4L19 6',
  close: 'M6 6l12 12 M18 6L6 18',
};

export default function InterfaceIcon({ name }) {
  return <svg className="interface-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={paths[name]} />
  </svg>;
}
