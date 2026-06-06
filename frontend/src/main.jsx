import React from 'react';
import ReactDOM from 'react-dom/client';
import { ClerkProvider } from '@clerk/clerk-react';
import { PrimeReactProvider } from 'primereact/api';
import App from './App.jsx';

import 'primereact/resources/themes/lara-light-indigo/theme.css';
import 'primereact/resources/primereact.min.css';
import 'primeicons/primeicons.css';
import './index.css';

const key = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
if (!key) console.warn('Missing VITE_CLERK_PUBLISHABLE_KEY');

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ClerkProvider publishableKey={key} afterSignOutUrl="/">
      <PrimeReactProvider>
        <App />
      </PrimeReactProvider>
    </ClerkProvider>
  </React.StrictMode>
);
