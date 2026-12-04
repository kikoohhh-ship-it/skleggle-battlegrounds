import { createClient } from '@base44/sdk';
import { appParams } from '@/lib/app-params';

const { appId, token, functionsVersion, appBaseUrl } = appParams;

// Base44's own preview and hosting proxy /api on the same domain, so calls stay
// relative there. Anywhere else (Netlify, another host) the relative path would
// 404, so calls go to Base44's API directly with this app's id.
const host = typeof window === 'undefined' ? '' : window.location.hostname;
const appHost = (() => {
  try {
    return new URL(appBaseUrl).hostname;
  } catch (e) {
    return '';
  }
})();
const onBase44 = !host || host === 'localhost' || host === appHost || /(^|\.)base44\.(app|com)$/.test(host);
const serverUrl = onBase44 ? '' : 'https://base44.app';

export const base44 = createClient({
  appId,
  token,
  functionsVersion,
  serverUrl,
  appBaseUrl
});