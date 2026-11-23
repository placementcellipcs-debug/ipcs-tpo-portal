import axios from 'axios';

// Automatically selects backend URL:
// 1. If VITE_API_BASE environment variable is set, use it.
// 2. If running locally (localhost), use localhost:5000.
// 3. In Production, point directly to your main live API domain.

const hostname = typeof window !== 'undefined' ? window.location.hostname.toLowerCase() : '';
const isLocal = ['localhost', '127.0.0.1', '::1'].includes(hostname);
const isKnownProductionPortal = [
  'placement.ipcstalenzo.com',
  'talenzo.ipcsglobal.info',
  'ipcs-tpo-portal.vercel.app'
].includes(hostname);
const isPortalVercelPreview = hostname.startsWith('ipcs-tpo-portal-') && hostname.endsWith('.vercel.app');

export const API_BASE = 
  import.meta.env.VITE_API_BASE || 
  (isLocal 
    ? 'http://localhost:5000' 
    : isKnownProductionPortal || isPortalVercelPreview ? 'https://api-placement.ipcstalenzo.com' : '');

if (typeof window !== 'undefined' && !window.__ipcsSessionInterceptorInstalled) {
  const getPortalVisitorId = () => {
    const storageKey = 'ipcs:portal-audit-visitor-id';
    try {
      let visitorId = window.localStorage.getItem(storageKey);
      if (!visitorId) {
        visitorId = window.crypto?.randomUUID?.() || `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
        window.localStorage.setItem(storageKey, visitorId);
      }
      return visitorId;
    } catch {
      if (!window.__ipcsAuditVisitorId) window.__ipcsAuditVisitorId = `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      return window.__ipcsAuditVisitorId;
    }
  };

  axios.interceptors.request.use((config) => {
    try {
      const apiOrigin = new URL(API_BASE, window.location.origin).origin;
      const requestOrigin = new URL(config.url || '', config.baseURL || window.location.origin).origin;
      if (requestOrigin !== apiOrigin) return config;

      config.headers = config.headers || {};
      config.headers['x-portal-visitor-id'] = getPortalVisitorId();
      const account = JSON.parse(window.localStorage.getItem('tpoData') || 'null');
      if (account?.email && account?.sessionToken) {
        config.headers['x-ipcs-email'] = account.email;
        config.headers['x-ipcs-session-token'] = account.sessionToken;
      }
    } catch {
      // Malformed local session data is handled by the login and layout screens.
    }
    return config;
  });
  window.__ipcsSessionInterceptorInstalled = true;
}
