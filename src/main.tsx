import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './design';
import Portfolio from './Portfolio';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Portfolio />
  </StrictMode>,
);
