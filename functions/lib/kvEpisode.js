const KEY = (guid) => `episode:${guid}`;

export async function getEpisodeDoc(env, guid) {
  if (!guid || typeof guid !== 'string' || guid.length > 512) return null;
  const raw = await env.MARKERS.get(KEY(guid));
  if (!raw) return { segments: [], updatedAt: 0 };
  try {
    const doc = JSON.parse(raw);
    if (!Array.isArray(doc.segments)) doc.segments = [];
    return doc;
  } catch {
    return { segments: [], updatedAt: 0 };
  }
}

export async function putEpisodeDoc(env, guid, doc) {
  doc.updatedAt = Date.now();
  await env.MARKERS.put(KEY(guid), JSON.stringify(doc));
}

const WINDOW_MS = 60 * 60 * 1000;

export async function checkMarkRateLimit(env, deviceId, maxPerHour) {
  if (!deviceId || maxPerHour <= 0) return true;
  const rk = `rl:mark:${deviceId}`;
  const raw = await env.MARKERS.get(rk);
  const now = Date.now();
  let state = { count: 0, windowStart: now };
  if (raw) {
    try {
      state = JSON.parse(raw);
    } catch {
      state = { count: 0, windowStart: now };
    }
  }
  if (now - state.windowStart >= WINDOW_MS) {
    state = { count: 0, windowStart: now };
  }
  if (state.count >= maxPerHour) return false;
  state.count += 1;
  await env.MARKERS.put(rk, JSON.stringify(state), { expirationTtl: 7200 });
  return true;
}
