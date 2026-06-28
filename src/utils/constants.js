// In dev mode, Vite proxies /ws to the backend (port from .env).
// In production, the WS connects to the same host that serves the app.
// Using a relative path means the client never hardcodes the backend port.
const isDev = import.meta.env.DEV;

const SERVER_URL = isDev ? '' : window.location.origin;
const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
const WS_URL = `${wsProtocol}//${window.location.host}/ws`;

export { SERVER_URL, WS_URL };
