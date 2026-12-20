import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles.css';
import { setupPwa } from './pwa';
import { installAudioUnlock } from './audio/sfx';

setupPwa();
installAudioUnlock();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><App /></React.StrictMode>
);
