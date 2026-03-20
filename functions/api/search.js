import { podcastIndexHeaders } from '../lib/podcastindex.js';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function onRequestGet({ request, env }) {
  if (!env.PODCASTINDEX_KEY || !env.PODCASTINDEX_SECRET) {
    return json({ error: 'Podcast Index is not configured on the server' }, 503);
  }

  const url = new URL(request.url);
  const q = (url.searchParams.get('q') || '').trim();
  if (!q || q.length > 200) {
    return json({ error: 'Query q required (max 200 chars)' }, 400);
  }

  let headers;
  try {
    headers = await podcastIndexHeaders(env);
  } catch (e) {
    return json({ error: e.message }, 500);
  }

  const piUrl = new URL('https://api.podcastindex.org/api/1.0/search/byterm');
  piUrl.searchParams.set('q', q);

  const res = await fetch(piUrl.toString(), { headers });
  if (!res.ok) {
    const t = await res.text();
    return json({ error: 'Podcast Index error', detail: t.slice(0, 500) }, 502);
  }

  const body = await res.json();
  return json(body, 200);
}
