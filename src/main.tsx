import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
// Fonts ship with the app (works offline, including the Android app).
import '@fontsource/sarabun/400.css';
import '@fontsource/sarabun/600.css';
import '@fontsource/sarabun/700.css';
import '@fontsource/mali/600.css';
import '@fontsource/mali/700.css';
import './index.css';
import { db } from './db/db';
import { removeAutoExercises } from './logic/autoExercises';

// Ask the browser not to evict our data under storage pressure.
navigator.storage?.persist?.().catch(() => {});
// Quick exercises for banks imported before they existed (no-op when up to date).
removeAutoExercises(db).catch(() => {});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </React.StrictMode>,
);
