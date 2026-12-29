let inMemoryToken = '';
let unauthorizedHandler: (() => void) | null = null;

export function setAuthToken(token: string): void {
  inMemoryToken = token;
}

export function getAuthToken(): string {
  return inMemoryToken;
}

export function clearAuthToken(): void {
  inMemoryToken = '';
}

export function setUnauthorizedHandler(fn: (() => void) | null): void {
  unauthorizedHandler = fn;
}

export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (response.status === 401 && inMemoryToken && unauthorizedHandler) {
    clearAuthToken();
    unauthorizedHandler();
  }

  if (!response.ok) {
    const msg = (data && typeof data.error === 'string' && data.error) || `Request failed (HTTP ${response.status})`;
    const error = new Error(msg) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }

  return data as T;
}

export async function downloadWithAuth(url: string, filename: string): Promise<void> {
  const headers = new Headers();
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  const response = await fetch(url, { headers });
  if (response.status === 401 && inMemoryToken && unauthorizedHandler) {
    clearAuthToken();
    unauthorizedHandler();
  }
  if (!response.ok) {
    throw new Error(`Download failed (HTTP ${response.status})`);
  }
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}
