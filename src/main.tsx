import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { StoreProvider } from './context/StoreContext';
import { CustomerProvider } from './context/CustomerContext';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <StoreProvider>
          <CustomerProvider>
            <App />
          </CustomerProvider>
        </StoreProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>
);
