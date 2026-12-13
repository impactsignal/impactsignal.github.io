// Keep direct audio links and the complete archive available when JavaScript is off.
const link = document.querySelector("#briefing");
if (link && window.ResizeObserver) {
  const audio = new Audio();
  audio.preload = "none";
  window.impactAudience?.measure(audio);
  const controls = document.querySelector("#console");
  const play = controls.querySelector(".play");
  const speed = controls.querySelector(".speed");
  const seek = controls.querySelector("input");
  const clock = controls.querySelector("output");
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  seek.before(canvas);
  const ctx = canvas.getContext("2d");
  const format = seconds => Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
  function draw() {
    const width = canvas.clientWidth;
    canvas.width = width * 2;
    canvas.height = 84;
    ctx.scale(2, 2);
    // A fixed signal motif doubles as the playback position indicator.
    for (let x = 0; x < width; x += 4) {
      const height = 5 + Math.abs(Math.sin(x * .61) * (17 + 13 * Math.cos(x * .1)));
      ctx.fillStyle = x < width * seek.value / seek.max ? "#8fffd5" : "#8597aa";
      ctx.fillRect(x, (42 - height) / 2, 2.4, height);
    }
  }
  function update() {
    const ready = Number.isFinite(audio.duration) && audio.duration > 0;
    seek.disabled = !ready;
    seek.value = ready ? Math.round(audio.currentTime * seek.max / audio.duration) : 0;
    clock.textContent = format(audio.currentTime) + (ready ? " / " + format(audio.duration) : "");
    seek.setAttribute("aria-valuetext", clock.textContent);
    play.classList.toggle("playing", !audio.paused);
    play.setAttribute("aria-label", audio.paused ? "Play latest episode" : "Pause latest episode");
    draw();
  }
  play.onclick = async () => {
    if (!audio.paused) return audio.pause();
    const error = document.querySelector("#audio-error");
    error.hidden = true;
    if (!audio.src) audio.src = link.href;
    try { await audio.play(); } catch { error.hidden = false; }
  };
  speed.onclick = () => {
    const rates = [1, 1.25, 1.5, 1.75, 2, .75];
    audio.playbackRate = rates[(rates.indexOf(audio.playbackRate) + 1) % rates.length];
    speed.textContent = audio.playbackRate + "×";
    speed.setAttribute("aria-label", "Playback speed " + speed.textContent);
  };
  seek.oninput = () => { audio.currentTime = audio.duration * seek.value / seek.max; draw(); };
  for (const name of ["play", "pause", "timeupdate", "durationchange", "ended"]) {
    audio.addEventListener(name, update);
  }
  const hear = document.querySelector("#hear");
  hear.hidden = false;
  hear.onclick = () => play.click();
  for (const event of ["play", "pause"]) audio.addEventListener(event, () => {
    hear.textContent = audio.paused ? "▶ Listen" : "Ⅱ Pause";
  });
  controls.hidden = false;
  new ResizeObserver(draw).observe(canvas);
  update();
  link.hidden = true;
}

const archive = document.querySelector("#archive");
const list = archive.querySelector("ul");
const form = archive.querySelector("form");
const search = form.querySelector("input");
const order = form.querySelector("select");
const more = archive.querySelector(".more");
const statusLine = archive.querySelector("#results");
const entries = Array.from(list.children, row => ({
  row, text: (row.textContent + " " + row.querySelector("time").dateTime).toLowerCase()
}));
const month = form.querySelector("#month");
const monthKey = item => item.row.querySelector("time").dateTime.slice(0, 7);
for (const key of new Set(entries.map(monthKey))) {
  if (!/^\d{4}-\d{2}$/.test(key)) continue;
  const label = new Date(key + "-01T12:00:00Z").toLocaleDateString("en-US", {month:"short",year:"numeric",timeZone:"UTC"});
  month.add(new Option(label, key));
}
let limit = 10;
function filter() {
  const terms = search.value.toLowerCase().trim().split(/\s+/);
  const matches = entries.filter(entry => (!month.value || monthKey(entry) === month.value) && terms.every(term => entry.text.includes(term)));
  if (order.value === "old") matches.reverse();
  list.replaceChildren(...matches.slice(0, limit).map(entry => entry.row));
  more.hidden = matches.length <= limit;
  statusLine.textContent = !matches.length ? "No episodes found. Try another topic or date." :
    search.value ? matches.length + (matches.length === 1 ? " match" : " matches") : "";
}
form.hidden = false;
form.onsubmit = event => event.preventDefault();
month.onchange = search.oninput = order.onchange = () => { limit = 10; filter(); };
more.onclick = () => {
  const next = limit;
  limit += 10;
  filter();
  list.children[next]?.querySelector("h3 a").focus({preventScroll: true});
};
filter();

// Read the same public edition linked by the static lead. Keep that link
// usable when JavaScript, the episode page, or the dialog API is unavailable.
async function briefing() {
  const lead = document.querySelector("#lead");
  const reader = document.querySelector("#reader");
  if (!lead || !reader?.showModal || lead.origin !== location.origin) return;
  const response = await fetch(lead.href);
  if (!response.ok) return;
  const page = new DOMParser().parseFromString(await response.text(), "text/html");
  let stories = [...page.querySelectorAll(".stories .story")].map(node => ({
    title: node.querySelector("h3")?.textContent.trim(),
    body: [...node.querySelectorAll("p")].map(p => p.textContent.trim()).filter(Boolean),
    references: [...node.querySelectorAll("a")].filter(a => /^https?:$/.test(a.protocol))
  })).filter(item => item.title && item.body.length);
  if (!stories.length) return;
  const add = (parent, tag, text) => {
    const element = document.createElement(tag);
    element.textContent = text;
    parent.append(element);
    return element;
  };
  const firstSentence = text => text.match(/^.{45,200}?[.!?](?=\s|$)/u)?.[0] || "";
  if (lead.pathname.startsWith("/episodes/10159-")) {
    // Curated launch edition. Subsequent days always use their own notes.
    const curated = await fetch("/briefing-10159.json");
    if (curated.ok) stories = await curated.json();
  } else {
    // A short editorial headline survives progressive enhancement.
    if (lead.textContent.trim().length > 90) lead.textContent = stories[0].title;
    const summary = firstSentence(stories[0].body[0]);
    if (summary) document.querySelector(".deck").textContent = summary;
  }
  function openStory(index) {
    const story = stories[index];
    const article = reader.querySelector("article");
    article.replaceChildren();
    add(article, "h2", story.title).id = "story-title";
    story.body.forEach(text => add(article, "p", text));
    for (const source of story.references) {
      if (!/^https?:\/\//i.test(source.href)) continue;
      const a = add(article, "a", source.textContent + " ↗");
      a.href = source.href;
      a.target = "_blank";
      a.rel = "noopener";
    }
    add(article, "a", "Full edition and sources →").href = lead.href;
    window.impactAudience?.event("story_open", {story_index:index+1});
    const last = index === stories.length - 1;
    add(article, "button", last ? "Back to briefing" : "Next story →").onclick =
      () => last ? reader.close() : openStory(index + 1);
    window.impactAudience?.share(article, "Share story", story.title, index+1);
    if (!reader.open) reader.showModal();
    reader.scrollTop = 0;
    reader.querySelector("form button").focus();
  }
  document.querySelector(".read").onclick = event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openStory(0);
  };
  const section = document.querySelector("#rundown");
  stories.slice(1).forEach((item, i) => {
    const button = add(section.querySelector(".rest"), "button", "");
    if (item.icon) {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 60 60");
      svg.setAttribute("aria-hidden", "true");
      const path = document.createElementNS(svg.namespaceURI, "path");
      path.setAttribute("d", item.icon);
      svg.append(path);
      button.append(svg);
    }
    add(button, "small", "STORY " + String(i + 2).padStart(2, "0"));
    add(button, "b", item.teaser || item.title);
    const intro = item.summary || firstSentence(item.body[0]);
    if (intro) add(button, "p", intro);
    add(button, "span", "Read story →");
    button.onclick = () => openStory(i + 1);
  });
  const event = page.querySelector(".events .event");
  if (event?.querySelector("h3") && event.querySelector("li")) {
    const calendar = add(section, "div", "");
    calendar.className = "calendar";
    add(calendar, "strong", "On the calendar");
    add(calendar, "h3", event.querySelector("h3").textContent);
    add(calendar, "p", event.querySelector("li").textContent);
    add(calendar, "a", "Read the details →").href = lead.href;
  }
  section.hidden = stories.length < 2;
}
briefing().catch(() => { /* The ordinary episode links remain available. */ });
