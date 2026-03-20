import { getEpisodeDoc } from '../lib/kvEpisode.js';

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

export async function onRequestGet({ request, env }) {
  if (!env.MARKERS) {
    return json({ error: 'KV MARKERS binding missing' }, 503);
  }

  const url = new URL(request.url);
  const guid = (url.searchParams.get('guid') || '').trim();
  if (!guid) return json({ error: 'guid required' }, 400);

  const doc = await getEpisodeDoc(env, guid);
  const mv = minVotes(env);

  const segments = (doc.segments || []).map((s) => ({
    start: s.start,
    end: s.end,
    votes: s.votes,
    firstMarkerId: s.firstMarkerId,
    updatedAt: s.updatedAt,
    consensus: s.votes >= mv,
  }));

  const strongest = segments.reduce((m, s) => Math.max(m, s.votes), 0);
  const totalVotes = segments.reduce((a, s) => a + s.votes, 0);

  return json({
    guid,
    minVotes: mv,
    segments,
    meta: {
      strongest,
      totalVotes,
      segmentCount: segments.length,
    },
  });
}
