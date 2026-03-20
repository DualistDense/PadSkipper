/**
 * Podcast Index API auth — https://podcastindex-org.github.io/docs-api/#overview--authentication
 */
export async function podcastIndexHeaders(env) {
  const apiKey = env.PODCASTINDEX_KEY;
  const apiSecret = env.PODCASTINDEX_SECRET;
  if (!apiKey || !apiSecret) {
    throw new Error('PODCASTINDEX_KEY and PODCASTINDEX_SECRET must be set');
  }
  const apiHeaderTime = Math.floor(Date.now() / 1000);
  const str = apiKey + apiSecret + apiHeaderTime;
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(str));
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return {
    'User-Agent': 'PadSkipper/1.0 (https://github.com/padskipper)',
    'X-Auth-Key': apiKey,
    'X-Auth-Date': String(apiHeaderTime),
    Authorization: hash,
  };
}
