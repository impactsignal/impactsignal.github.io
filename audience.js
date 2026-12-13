// Share the canonical edition, never a visitor's query parameters. GA4 is optional.
(() => {
  // Older episode pages predate the evidence collection.
  const nav = document.querySelector('.nav-links');
  if (nav && !nav.querySelector('a[href="/did-the-ai-help/"]')) {
    const link = document.createElement('a');
    link.href = '/did-the-ai-help/';
    link.className = 'cases-link';
    link.textContent = 'Did the AI help?';
    nav.querySelector('a[href="/about/"]')?.before(link);
  }
  const lead = document.querySelector('#lead');
  const edition = lead?.href || document.querySelector('link[rel="canonical"]')?.href;
  if (!edition) return;
  const url = new URL(edition, location.href);
  const episode = document.currentScript?.dataset.episode || /^\/episodes\/(?:episode-)?(\d+)(?:-|\/|$)/.exec(url.pathname)?.[1];
  if (!episode) return;
  const title = (lead || document.querySelector('article h1'))?.textContent.trim() || 'Impact Signals';
  function event(name, fields = {}) {
    if (location.hostname !== 'impactsignals.ai' || typeof window.gtag !== 'function') return;
    window.gtag('event', name, { episode_id: episode, surface: lead ? 'home' : 'edition', ...fields });
  }

  // Count real listening time rather than the seek position. A buffering stall,
  // playback rate change or scrub should never manufacture a milestone.
  function measure(player) {
    let active = false, started = false, completed = false;
    let lastTime = 0, lastPosition = 0, seconds = 0, next = 0;
    const marks = [30, 120];
    function reset() { lastTime = performance.now(); lastPosition = player.currentTime; }
    function tick() {
      if (active && !player.seeking && player.playbackRate > 0) {
        const elapsed = (performance.now() - lastTime) / 1000;
        const played = (player.currentTime - lastPosition) / player.playbackRate;
        seconds += Math.max(0, Math.min(elapsed, played));
        while (next < marks.length && seconds >= marks[next]) {
          event('listen_' + marks[next++] + 's');
        }
      }
      reset();
    }
    function stop() { tick(); active = false; }
    function start() {
      if (!started) { event('listen_start'); started = true; }
      active = true;
      reset();
    }
    player.addEventListener('playing', start);
    for (const name of ['pause', 'waiting', 'seeking', 'error']) player.addEventListener(name, stop);
    player.addEventListener('seeked', () => {
      if (!player.paused && player.readyState >= 3 && started) { active = true; reset(); }
    });
    player.addEventListener('ratechange', reset);
    player.addEventListener('timeupdate', tick);
    player.addEventListener('ended', () => {
      stop();
      if (started && !completed) {
        completed = true;
        event('player_ended', { listening_seconds: Math.floor(seconds) });
      }
    });
  }

  function share(parent, label, heading = title, story = 0) {
    const target = new URL(url.pathname, 'https://impactsignals.ai');
    if (story) target.hash = 'story-' + story;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'share-edition';
    button.textContent = label;
    button.setAttribute('aria-live', 'polite');
    button.onclick = async () => {
      let method = 'copy';
      try {
        if (navigator.share) {
          method = 'native';
          await navigator.share({ title: heading, text: heading, url: target.href });
        } else {
          await navigator.clipboard.writeText(target.href);
          button.textContent = 'Link copied';
          setTimeout(() => { button.textContent = label; }, 2400);
        }
        event('share', { method, content_type: story ? 'story' : 'episode', item_id: episode, story_index: story });
      } catch (error) {
        if (error.name !== 'AbortError') window.prompt('Copy the link to this edition', target.href);
      }
    };
    parent.append(button);
  }
  window.impactAudience = { event, share, measure };
  document.querySelectorAll('audio').forEach(measure);
  const actions = document.querySelector('.hero-actions, .episode-page article > header') || document.querySelector('h1')?.parentElement;
  if (actions && actions !== document.body) share(actions, 'Share episode');
  const stories = [...document.querySelectorAll('.stories .story')];
  stories.forEach((story, i) => {
    const heading = story.querySelector('h3');
    if (!heading) return;
    if (!story.id) story.id = 'story-' + (i + 1);
    else if (story.id !== 'story-' + (i + 1)) heading.id ||= 'story-' + (i + 1);
    share(story, 'Share story', heading.textContent.trim(), i + 1);
  });
  if (/^#story-\d+$/.test(location.hash)) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a) return;
    const h = a.hostname;
    if (a.dataset.segment) {
      event('story_followup', { segment: a.dataset.segment });
    } else if (h === 'impactsignalsai.substack.com' && (a.pathname === '/subscribe' || /subscribe/i.test(a.textContent))) {
      event('subscribe_click', { destination: 'substack' });
    } else if (a.closest('.story .meta, .field-note, #reader article') && h !== location.hostname) {
      event('source_click');
    } else if (a.matches('[data-short]')) {
      event('short_click');
    } else if (['open.spotify.com', 'podcasts.apple.com', 'www.youtube.com'].includes(h)) {
      event('platform_click', { destination: h, ...(a.dataset.topic ? { topic: a.dataset.topic } : {}) });
    }
  });
})();
