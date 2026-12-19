import React, { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './MainApp.jsx';
import './styles.css';
import './admin.css';
import './theme.css';

const savedTheme = localStorage.getItem('gym-theme');
const initialTheme = savedTheme === 'dark' || savedTheme === 'light'
  ? savedTheme : window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
document.documentElement.dataset.theme = initialTheme;

function ThemeToggle() {
  const [theme, setTheme] = useState(initialTheme);
  const dark = theme === 'dark';
  return <button type="button" className="theme-toggle" aria-label="حالت تیره" aria-pressed={dark}
    title={dark ? 'حالت روشن' : 'حالت تیره'} onClick={() => {
      const next = dark ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      localStorage.setItem('gym-theme', next);
      setTheme(next);
    }}><span aria-hidden="true">{dark ? '☀' : '☾'}</span></button>;
}

createRoot(document.getElementById('root')).render(<StrictMode><App /><ThemeToggle /></StrictMode>);

