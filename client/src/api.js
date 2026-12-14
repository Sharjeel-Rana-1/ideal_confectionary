// Every call goes to the Node API (/api/...) and sends the session cookie automatically.
export async function api(url, method = 'GET', body) {
  const r = await fetch(url, {
    method, headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' },
    body: body ? JSON.stringify(body) : undefined
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    if (r.status === 401 && url !== '/api/login' && url !== '/api/me') window.dispatchEvent(new Event('unauth'));
    throw new Error(j.error || 'Something went wrong');
  }
  return j;
}
