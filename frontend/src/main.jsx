import React, { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './MainApp.jsx';
import InterfaceIcon from './components/InterfaceIcon.jsx';
import './styles.css';
import './admin.css';
import './theme.css';

const savedTheme = localStorage.getItem('gym-theme');
const initialTheme = savedTheme === 'dark' || savedTheme === 'light'
  ? savedTheme : 'light';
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
    }}><InterfaceIcon name={dark ? 'sun' : 'moon'} /></button>;
}

createRoot(document.getElementById('root')).render(<StrictMode><App /><ThemeToggle /></StrictMode>);

