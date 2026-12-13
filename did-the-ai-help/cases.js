(() => {
  const all = selector => Array.from(document.querySelectorAll(selector));
  const controls = document.querySelector('.controls');
  const buttons = all('[data-group]');
  const input = controls.querySelector('input');
  const tracker = document.querySelector('#tracker');
  const empty = document.querySelector('#empty');
  const cases = all('article[data-kind]');
  const event = (name, data) => {
    if (location.hostname === 'impactsignals.ai' && typeof window.gtag === 'function') {
      window.gtag('event', 'evidence_' + name, data);
    }
  };
  let group = 'all';
  function show(key) {
    group = key;
    const words = input.value.trim().toLowerCase().split(/\s+/);
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.group === group)));
    let count = 0;
    for (const article of cases) {
      const matches = words.every(word => article.textContent.toLowerCase().includes(word));
      article.hidden = !matches || (group !== 'all' && group !== article.dataset.kind);
      if (!article.hidden) count++;
    }
    tracker.textContent = count + (count === 1 ? ' case' : ' cases') + ' shown';
    empty.hidden = count > 0;
  }
  function reset() {
    input.value = '';
    show('all');
  }
  controls.hidden = false;
  buttons.forEach(b => b.onclick = () => {
    show(b.dataset.group);
    event('filter', { finding: group });
  });
  input.oninput = () => show(group);
  empty.querySelector('button').onclick = () => { reset(); input.focus(); };
  function reveal() {
    const item = document.getElementById(location.hash.slice(1));
    if (item?.matches('article[data-kind]') && item.hidden) {
      reset();
      item.scrollIntoView();
    }
  }
  window.addEventListener('hashchange', reveal);
  for (const article of cases) {
    const fields = {episode_id:article.dataset.episode, finding:article.dataset.kind};
    const detail = article.querySelector('details');
    if (detail) detail.ontoggle = () => { if (detail.open) event('expand',fields); };
    article.querySelectorAll('[data-event]').forEach(a => a.onclick = () => event(a.dataset.event,fields));
    const copy = article.querySelector('.copy');
    copy.hidden = false;
    copy.onclick = async () => {
      const url = document.querySelector('link[rel=canonical]').href + '#' + article.id;
      try {
        await navigator.clipboard.writeText(url);
        copy.textContent = 'Copied!';
        event('copy',fields);
        setTimeout(() => { copy.textContent = 'Copy link'; },2000);
      } catch { window.prompt('Copy this case link',url); }
    };
  }
  show('all');
  reveal();
})();
