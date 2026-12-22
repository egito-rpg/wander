import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { savedAppearance, showAppearance } from '@wander/ui';
import '@wander/ui/base.css';
import { App } from './App.tsx';
import './global.css';

showAppearance(savedAppearance());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
