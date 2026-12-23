const base = import.meta.env.VITE_API_URL || `http://${window.location.hostname}:5000/api`;

export async function api(path, options = {}) {
  const response = await fetch(base + path, {
    ...options,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  if (response.status === 204) return null;
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Request failed.');
  return data;
}

export const json = data => JSON.stringify(data);
