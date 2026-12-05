import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    try {
      navigator.serviceWorker.register('/sw.js', {scope: '/'}).catch(() => {
        // Ignore registration issues inside restricted preview iframes
      });
    } catch {
      // Ignore environments where serviceWorker registration throws synchronously
    }
  });
}

createRoot(document.getElementById('root')!).render(<App />);
