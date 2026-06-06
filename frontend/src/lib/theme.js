// Theme manager. Switches BOTH layers:
//  1. Tailwind's `dark` class on <html> (our own components)
//  2. The PrimeReact theme stylesheet (DataTable, Dialog, inputs, etc.)
// PrimeReact ships separate light/dark CSS, so we hot-swap a <link> href.
// Vite resolves `?url` imports to the final asset path.
import lightUrl from 'primereact/resources/themes/lara-light-indigo/theme.css?url';
import darkUrl from 'primereact/resources/themes/lara-dark-indigo/theme.css?url';

const LINK_ID = 'prime-theme';

export function getInitialTheme() {
  const saved = localStorage.getItem('theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applyTheme(theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');

  let link = document.getElementById(LINK_ID);
  if (!link) {
    link = document.createElement('link');
    link.id = LINK_ID;
    link.rel = 'stylesheet';
    document.head.appendChild(link);
  }
  link.href = theme === 'dark' ? darkUrl : lightUrl;
  localStorage.setItem('theme', theme);
}
