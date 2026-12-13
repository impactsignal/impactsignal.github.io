"""Recover old numeric URLs from the episode catalog. Leave existing routes intact."""
import json
import re
from html import escape, unescape
from pathlib import Path

root = Path(__file__).resolve().parents[1]
archive = root / "episodes"
catalog = json.loads((root / "episodes.json").read_text())["episodes"]
site = "https://impactsignals.ai"
header = """<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,follow">
"""
styles = """<style>
body{max-width:42rem;margin:10vh auto;padding:0 6%;background:#0b1020;color:white;font:1.1rem/1.5 system-ui}
a{color:#8fffd5;text-underline-offset:.2em}h1{line-height:1.1}li{margin:1em 0}
</style></head><body><a href="/">Impact Signals</a>"""


def routes():
    choices = {}
    for entry in catalog:
        n, slug = entry["number"], entry["slug"]
        if (archive / slug / "index.html").is_file():
            choices[n] = {f"/episodes/{slug}/": entry["title"]}
        elif n == 52 and entry["youtube_id"] == "7IPBRvqxt9k":
            choices[n] = {"https://www.youtube.com/watch?v=7IPBRvqxt9k": entry["title"]}
        else:
            raise ValueError(f"No destination for episode {n}")
    # Episode numbers were reused during an earlier migration. Preserve
    # access to each edition when the numeric URL alone cannot identify it.
    for page in sorted(archive.glob("*/index.html")):
        match = re.match(r"(?:ep-?)?(\d+)-", page.parent.name)
        if not match:
            continue
        n = int(match[1])
        text = page.read_text()
        if 'http-equiv="refresh"' in text.lower():
            continue
        title = unescape(re.search(r"<title>(.*?)</title>", text, re.S)[1])
        title = re.sub(r"^(#\d+: )+", "", title.split(" | Impact Signals")[0])
        choices.setdefault(n, {}).setdefault(f"/episodes/{page.parent.name}/", title)
    return choices


def render(n, targets):
    body = header + f"<title>Impact Signals #{n}</title>\n"
    if len(targets) == 1:
        target = escape(next(iter(targets)))
        canonical = site + target if target.startswith("/") else target
        body += f'<link rel="canonical" href="{canonical}">\n'
        body += f'<meta http-equiv="refresh" content="0;url={target}">\n'
    body += styles + f"<h1>Episode #{n}</h1>"
    if len(targets) > 1:
        body += "<p>Several editions share this number. Choose your story.</p>"
    body += "<ul>" + "".join(f'<li><a href="{escape(url)}">{escape(title)}</a></li>' for url, title in targets.items())
    return body + "</ul></body></html>\n"


if __name__ == "__main__":
    for number, targets in routes().items():
        path = archive / f"{number}.html"
        if path.exists() or (archive / str(number)).exists():
            continue
        path.write_text(render(number, targets))
        if len(targets) > 1:
            print(number, len(targets), "editions")
