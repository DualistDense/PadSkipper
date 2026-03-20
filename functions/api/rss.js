function bad(msg, status = 400) {
  return new Response(JSON.stringify({ error: msg }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const feed = url.searchParams.get('url');
  if (!feed) return bad('Missing url parameter');

  let u;
  try {
    u = new URL(feed);
  } catch {
    return bad('Invalid URL');
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return bad('Only http(s) feeds allowed');
  if (u.username || u.password) return bad('URL must not contain credentials');

  const upstream = await fetch(u.toString(), {
    headers: {
      'User-Agent': 'PadSkipper/1.0 RSS proxy',
      Accept: 'application/rss+xml, application/xml, text/xml, */*',
    },
  });

  if (!upstream.ok) {
    return bad(`Upstream feed error: ${upstream.status}`, 502);
  }

  const text = await upstream.text();
  return new Response(text, {
    headers: {
      'Content-Type': upstream.headers.get('Content-Type') || 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
}
