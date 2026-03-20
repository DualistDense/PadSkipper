import { getEpisodeDoc, putEpisodeDoc, checkMarkRateLimit } from '../lib/kvEpisode.js';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function minVotes(env) {
  const v = parseInt(env.CONSENSUS_MIN_VOTES || '3', 10);
  return Number.isFinite(v) && v > 0 ? v : 3;
}

function markRateCap(env) {
  const v = parseInt(env.MARK_RATE_LIMIT_PER_HOUR || '30', 10);
  return Number.isFinite(v) && v > 0 ? v : 30;
}

const MERGE_TOLERANCE = 15;

export async function onRequestPost({ request, env }) {
  if (!env.MARKERS) {
    return json({ error: 'KV MARKERS binding missing' }, 503);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }

  const episodeGuid = (body.episodeGuid || '').trim();
  let start = Number(body.start);
  let end = Number(body.end);
  const deviceId = (body.deviceId || request.headers.get('X-Device-Id') || '').trim().slice(0, 64);

  if (!episodeGuid || episodeGuid.length > 512) return json({ error: 'episodeGuid required' }, 400);
  if (!deviceId) return json({ error: 'deviceId required' }, 400);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return json({ error: 'start and end must be numbers (seconds)' }, 400);
  if (start < 0 || end < 0) return json({ error: 'negative times not allowed' }, 400);
  if (end - start < 2) return json({ error: 'segment too short' }, 400);
  if (end - start > 600) return json({ error: 'segment too long' }, 400);
  if (start > end) [start, end] = [end, start];

  const allowed = await checkMarkRateLimit(env, deviceId, markRateCap(env));
  if (!allowed) return json({ error: 'Rate limit exceeded' }, 429);

  const doc = await getEpisodeDoc(env, episodeGuid);
  const segments = doc.segments || [];

  let merged = false;
  for (const seg of segments) {
    if (Math.abs(seg.start - start) <= MERGE_TOLERANCE && Math.abs(seg.end - end) <= MERGE_TOLERANCE) {
      seg.votes = (seg.votes || 0) + 1;
      seg.updatedAt = Date.now();
      if (!seg.firstMarkerId) seg.firstMarkerId = deviceId;
      merged = true;
      break;
    }
  }

  if (!merged) {
    segments.push({
      start,
      end,
      votes: 1,
      firstMarkerId: deviceId,
      updatedAt: Date.now(),
    });
  }

  segments.sort((a, b) => a.start - b.start);
  doc.segments = segments;
  await putEpisodeDoc(env, episodeGuid, doc);

  const mv = minVotes(env);
  return json({
    ok: true,
    merged,
    minVotes: mv,
    segments: segments.map((s) => ({
      start: s.start,
      end: s.end,
      votes: s.votes,
      consensus: s.votes >= mv,
    })),
  });
}
