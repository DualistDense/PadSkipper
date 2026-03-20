/**
 * Client-side RSS parse (DOMParser). Omny and most feeds work; use /api/rss proxy for CORS.
 */
window.PadSkipperRss = {
  parse(xmlText) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, 'text/xml');
    const err = doc.querySelector('parsererror');
    if (err) throw new Error('RSS parse error');

    let items = [...doc.getElementsByTagName('item')];
    if (!items.length) items = [...doc.getElementsByTagName('entry')];
    const episodes = [];

    for (const item of items) {
      const title =
        item.querySelector('title')?.textContent?.trim() ||
        item.querySelector('*|title')?.textContent?.trim() ||
        'Untitled';

      let guid =
        item.querySelector('guid')?.textContent?.trim() ||
        item.querySelector('id')?.textContent?.trim() ||
        title;

      let audioUrl = item.querySelector('enclosure[url]')?.getAttribute('url') || '';
      if (!audioUrl) {
        const link = item.querySelector('link[href]');
        if (link) audioUrl = link.getAttribute('href') || '';
      }
      if (!audioUrl) {
        const media = item.querySelector('content[url], *|content[url]');
        if (media) audioUrl = media.getAttribute('url') || '';
      }
      if (!audioUrl && item.localName === 'entry') {
        for (const l of item.getElementsByTagName('link')) {
          const rel = (l.getAttribute('rel') || '').toLowerCase();
          const type = (l.getAttribute('type') || '').toLowerCase();
          if (rel === 'enclosure' || type.startsWith('audio/')) {
            audioUrl = l.getAttribute('href') || '';
            if (audioUrl) break;
          }
        }
      }

      const pubDate =
        item.querySelector('pubDate')?.textContent?.trim() ||
        item.querySelector('published')?.textContent?.trim() ||
        item.querySelector('updated')?.textContent?.trim() ||
        '';

      if (audioUrl) episodes.push({ title, guid, audioUrl, pubDate });
    }

    return episodes.sort((a, b) => {
      const da = Date.parse(a.pubDate) || 0;
      const db = Date.parse(b.pubDate) || 0;
      return db - da;
    });
  },
};
