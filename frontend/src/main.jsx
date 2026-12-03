import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './MainApp.jsx';
import './styles.css';
import './admin.css';

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);

