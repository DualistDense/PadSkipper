document.addEventListener('alpine:init', () => {
  Alpine.data('padskipper', () => ({
    view: 'feeds',
    loading: false,
    error: '',

    deviceId: '',

    presets: [
      {
        id: 'ag-od',
        title: 'Armstrong & Getty — On Demand',
        feedUrl:
          'https://www.omnycontent.com/d/playlist/e73c998e-6e60-432f-8610-ae210140c5b1/0516ff28-c0d6-492a-b264-ae3900375fc8/4db37684-c7ed-4964-843c-ae3900375fd7/podcast.rss',
      },
      {
        id: 'ag-omt',
        title: 'Armstrong & Getty — One More Thing',
        feedUrl:
          'https://www.omnycontent.com/d/playlist/e73c998e-6e60-432f-8610-ae210140c5b1/8317c406-21df-47d1-8683-ae280172b35e/537548d1-1ab8-48db-9a44-ae280172b371/podcast.rss',
      },
    ],

    currentFeedTitle: '',
    currentFeedUrl: '',
    episodes: [],

    bucketSize: 10,
    queue: [],
    queueIndex: 0,

    searchQuery: '',
    searchResults: [],

    playingEpisode: null,
    rawMode: false,
    consensus: null,
    markModal: null,

    _audio: null,
    _seekOrigin: 0,
    suppressSeekPrompt: false,
    JUMP_THRESHOLD: 30,

    async init() {
      let id = localStorage.getItem('padskipper-did');
      if (!id) {
        id = crypto.randomUUID();
        localStorage.setItem('padskipper-did', id);
      }
      this.deviceId = id;

      await new Promise((r) => queueMicrotask(r));
      this._audio = document.getElementById('player-audio');
      if (this._audio) this.attachAudioListeners(this._audio);

      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
      }
    },

    attachAudioListeners(audio) {
      audio.addEventListener('seeking', () => {
        this._seekOrigin = audio.currentTime;
      });

      audio.addEventListener('seeked', () => {
        if (this.suppressSeekPrompt) {
          this.suppressSeekPrompt = false;
          return;
        }
        const from = this._seekOrigin;
        const to = audio.currentTime;
        const delta = Math.abs(to - from);
        if (delta <= this.JUMP_THRESHOLD) return;
        if (to <= from) return;
        if (!this.playingEpisode) return;
        this.markModal = {
          start: Math.min(from, to),
          end: Math.max(from, to),
          label: `Jumped ${delta.toFixed(0)}s forward — mark this as an ad?`,
        };
      });

      audio.addEventListener('timeupdate', () => {
        this.applyAutoSkip(audio);
      });

      audio.addEventListener('ended', () => {
        this.playNextInQueue();
      });
    },

    applyAutoSkip(audio) {
      if (this.rawMode || !this.consensus || !this.playingEpisode) return;
      const segs = this.consensus.segments || [];
      const t = audio.currentTime;
      for (const seg of segs) {
        if (!seg.consensus) continue;
        if (t >= seg.start && t < seg.end) {
          this.suppressSeekPrompt = true;
          audio.currentTime = seg.end;
          break;
        }
      }
    },

    confidenceClass() {
      if (!this.consensus || !this.consensus.segments?.length) return 'bg-slate-600';
      const mv = this.consensus.minVotes || 3;
      const strong = (this.consensus.segments || []).filter((s) => s.votes >= mv).length;
      if (strong >= 2) return 'bg-emerald-600';
      if (strong === 1) return 'bg-amber-600';
      return 'bg-rose-700';
    },

    confidenceLabel() {
      if (!this.consensus) return 'No crowd data yet';
      const m = this.consensus.meta || {};
      const mv = this.consensus.minVotes || 3;
      const strong = (this.consensus.segments || []).filter((s) => s.votes >= mv).length;
      if (strong >= 2) return `Strong signal — ${m.totalVotes || 0} votes, auto-skip on`;
      if (strong === 1) return `Building — ${m.totalVotes || 0} votes (≥${mv} locks a segment)`;
      return `New — submit skips to build the map`;
    },

    popNav() {
      if (location.hash === '#search') this.view = 'search';
      else if (location.hash === '#episodes' && this.currentFeedUrl) this.view = 'episodes';
      else this.view = 'feeds';
    },

    goFeeds() {
      this.view = 'feeds';
      this.error = '';
      history.replaceState({ ps: 'feeds' }, '', location.pathname);
    },

    goEpisodes() {
      this.view = 'episodes';
    },

    openSearch(push = true) {
      this.searchQuery = '';
      this.searchResults = [];
      this.view = 'search';
      if (push) history.pushState({ ps: 'search' }, '', '#search');
    },

    historyBack() {
      history.back();
    },

    async pickPreset(p) {
      this.currentFeedTitle = p.title;
      this.currentFeedUrl = p.feedUrl;
      this.view = 'episodes';
      history.pushState({ ps: 'episodes', feed: p.id }, '', '#episodes');
      await this.loadFeed(this.currentFeedUrl);
      await this.restoreBucketIfAny();
    },

    async restoreBucketIfAny() {
      try {
        const saved = await window.PadSkipperPlaylistDB.load(this.currentFeedUrl);
        if (saved && saved.bucketSize) this.bucketSize = saved.bucketSize;
      } catch (_) {}
    },

    async loadFeed(url) {
      this.loading = true;
      this.error = '';
      this.episodes = [];
      try {
        const res = await fetch('/api/rss?url=' + encodeURIComponent(url));
        if (!res.ok) throw new Error('Feed request failed');
        const xml = await res.text();
        this.episodes = window.PadSkipperRss.parse(xml);
      } catch (e) {
        this.error = e.message || 'Failed to load feed';
      } finally {
        this.loading = false;
      }
    },

    async selectSearchFeed(feedUrl, title) {
      this.currentFeedTitle = title || 'Podcast';
      this.currentFeedUrl = feedUrl;
      this.view = 'episodes';
      history.pushState({ ps: 'episodes' }, '', '#episodes');
      await this.loadFeed(feedUrl);
    },

    async runSearch() {
      const q = this.searchQuery.trim();
      if (!q) return;
      this.loading = true;
      this.error = '';
      this.searchResults = [];
      try {
        const res = await fetch('/api/search?q=' + encodeURIComponent(q));
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Search failed');
        this.searchResults = data.feeds || [];
      } catch (e) {
        this.error = e.message || 'Search failed';
      } finally {
        this.loading = false;
      }
    },

    bucketEpisodes() {
      const n = Number(this.bucketSize) || 10;
      const sorted = [...this.episodes].sort((a, b) => {
        const da = Date.parse(a.pubDate) || 0;
        const db = Date.parse(b.pubDate) || 0;
        return db - da;
      });
      const slice = sorted.slice(0, n);
      return slice.reverse();
    },

    async playBucket() {
      const list = this.bucketEpisodes();
      if (!list.length) return;
      try {
        await window.PadSkipperPlaylistDB.save(this.currentFeedUrl, Number(this.bucketSize) || 10, list);
      } catch (_) {}
      this.queue = list;
      this.queueIndex = 0;
      await this.playEpisode(this.queue[0]);
    },

    playOne(ep) {
      this.queue = [ep];
      this.queueIndex = 0;
      this.playEpisode(ep);
    },

    async playEpisode(ep) {
      this.playingEpisode = ep;
      if (!this._audio) this._audio = document.getElementById('player-audio');
      if (!this._audio) return;
      this._audio.src = ep.audioUrl;
      try {
        await this._audio.play();
      } catch (_) {}
      this.updateMediaSession(ep);
      await this.loadConsensus(ep.guid);
    },

    async playNextInQueue() {
      if (!this.queue.length) return;
      if (this.queueIndex >= this.queue.length - 1) return;
      this.queueIndex += 1;
      await this.playEpisode(this.queue[this.queueIndex]);
    },

    async loadConsensus(guid) {
      this.consensus = null;
      try {
        const res = await fetch('/api/consensus?guid=' + encodeURIComponent(guid));
        const data = await res.json();
        if (res.ok) this.consensus = data;
      } catch (_) {}
    },

    updateMediaSession(ep) {
      if (!('mediaSession' in navigator)) return;
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: ep.title,
          artist: this.currentFeedTitle || 'PadSkipper',
          album: 'PadSkipper',
        });
        navigator.mediaSession.setActionHandler('play', () => this._audio?.play());
        navigator.mediaSession.setActionHandler('pause', () => this._audio?.pause());
      } catch (_) {}
    },

    dismissMarkModal() {
      this.markModal = null;
    },

    async submitMarkModal() {
      if (!this.markModal || !this.playingEpisode) return;
      const body = {
        episodeGuid: this.playingEpisode.guid,
        start: this.markModal.start,
        end: this.markModal.end,
        deviceId: this.deviceId,
      };
      try {
        const res = await fetch('/api/mark', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Mark failed');
        await this.loadConsensus(this.playingEpisode.guid);
      } catch (e) {
        this.error = e.message || 'Mark failed';
      } finally {
        this.markModal = null;
      }
    },
  }));
});
