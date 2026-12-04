import { getAccessToken } from '@base44/sdk';

const isNode = typeof window === 'undefined';

const isClearAccessTokenRequested = () =>
	!isNode && new URLSearchParams(window.location.search).get("clear_access_token") === 'true';

const clearStoredAccessToken = () => {
	window.localStorage.removeItem('base44_access_token');
	window.localStorage.removeItem('token');
}

const getAppParams = () => {
	if (isClearAccessTokenRequested()) {
		clearStoredAccessToken();
	}
	// Deployments outside Base44 (Netlify, other hosts) do not receive the
	// platform's build variables, so the app falls back to this app's own ids.
	return {
		appId: import.meta.env.VITE_BASE44_APP_ID || "6ad6abed5cb1965e4dbd5758",
		token: getAccessToken(),
		functionsVersion: (!isNode && new URLSearchParams(window.location.search).get("functions_version")?.trim()) || import.meta.env.VITE_BASE44_FUNCTIONS_VERSION,
		appBaseUrl: import.meta.env.VITE_BASE44_APP_BASE_URL || "https://skleggletest.base44.app",
	}
}


export const appParams = {
	...getAppParams()
}