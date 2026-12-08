import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/app.css';

if (window.location.protocol === 'https:' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .then((reg) => reg.update().catch(() => undefined))
      .catch(() => {
        // En desarrollo local con certificado autofirmado se ignora silenciosamente
      });
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
