/**
 * Resolves an API endpoint path against an optional base URL.
 * Keeps paths relative on web/Vite proxy and absolute inside native Capacitor builds.
 */
export function resolveApiUrl(path: string, baseUrl: string = ''): string {
  const cleanBase = baseUrl.trim().replace(/\/+$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${cleanBase}${cleanPath}`;
}

/**
 * Returns the full API URL using VITE_API_BASE_URL when configured.
 */
export function apiUrl(path: string): string {
  const base = import.meta.env?.VITE_API_BASE_URL ?? '';
  return resolveApiUrl(path, base);
}
