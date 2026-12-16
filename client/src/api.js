const API_BASE_URL =
  'https://ideal-confectionery-api.onrender.com';

export async function api(url, method = 'GET', body) {
  const r = await fetch(`${API_BASE_URL}${url}`, {
    method,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'fetch'
    },
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  const j = await r.json().catch(() => ({}));

  if (!r.ok) {
    if (r.status === 401 && url !== '/api/login' && url !== '/api/me') {
      window.dispatchEvent(new Event('unauth'));
    }
    throw new Error(j.error || 'Something went wrong');
  }

  return j;
}