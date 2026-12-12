// Keep direct audio links and the complete archive available when JavaScript is off.
const link = document.querySelector("#briefing");
if (link && window.ResizeObserver) {
  const audio = new Audio();
  audio.preload = "none";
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
      ctx.fillStyle = x < width * seek.value / seek.max ? "#dc4913" : "#556572";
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
let limit = 10;
function filter() {
  const terms = search.value.toLowerCase().trim().split(/\s+/);
  const matches = entries.filter(entry => terms.every(term => entry.text.includes(term)));
  if (order.value === "old") matches.reverse();
  list.replaceChildren(...matches.slice(0, limit).map(entry => entry.row));
  more.hidden = matches.length <= limit;
  statusLine.textContent = !matches.length ? "No episodes found. Try another topic or date." :
    search.value ? matches.length + (matches.length === 1 ? " match" : " matches") : "";
}
form.hidden = false;
form.onsubmit = event => event.preventDefault();
search.oninput = order.onchange = () => { limit = 10; filter(); };
more.onclick = () => {
  const next = limit;
  limit += 10;
  filter();
  list.children[next]?.querySelector("h3 a").focus({preventScroll: true});
};
filter();
