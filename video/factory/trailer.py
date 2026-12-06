#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright"]
# ///
"""A trailer of the free tools, cut from the tool films already rendered.

    uv run trailer.py rank                  # analytics (30 days) + newest tools -> picks.json
    uv run trailer.py build [--lang ru]     # picks.json -> out/trailer-<lang>-916.mp4 and -169.mp4
    uv run trailer.py weekly                # rank + build en and ru + post.md for the week
    uv run trailer.py site                  # web copies + posters into public/video/tools/

Each tool gives its before/after slide (the moment the result shows), cut to six beats of the
128 bpm track, so every cut lands on a beat. Nothing is filmed or voiced again: a trailer is as
fresh as the tool films it is cut from. Posting is not done here: post.md is the text to paste.
"""

# AI-NOTE: picks = top tools by tool_run in 30 days (humans only) + the newest tool pages; a slug
# without a rendered film in that language is skipped, never filled with another tool's film.

import datetime as dt
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path


HERE = Path(__file__).resolve().parent
VIDEO = HERE.parent
SITE = VIDEO.parent
OUT = VIDEO / "out"
WORK = OUT / "trailer"
PICKS = HERE / "trailer-picks.json"
WEEKLY = HERE / "weekly"
FONT = HERE / "fonts" / "space-grotesk.ttf"
MUSIC = Path.home() / "orca/workspaces/superduperai-studio/tool-demo/library/music/beat-128.m4a"
ANALYTICS = Path.home() / "startups/active/superduper-analytics/.dev.vars"

BEAT = 60 / 128
CLIP = 6 * BEAT  # 2.81 s per tool
INTRO = 6 * BEAT
OUTRO = 10 * BEAT
# Colours come from the kit's brand/brands.json (the same file Studio reads); never typed here.
KIT_BRANDS = Path.home() / "startups/shared/superduper-site-kit/brand/brands.json"
THEME = next(b for b in json.loads(KIT_BRANDS.read_text())["brands"] if b["id"] == "life2film")["themes"][0]
C = THEME["colors"]
TOP, NEW = 12, 4

LANGS = ["en", "ru", "es", "pt", "id", "tr", "ar"]
WORDS = {
    "en": {"k": "FREE VIDEO TOOLS", "t": "Right in your\nbrowser", "s": "Nothing uploaded",
           "e": "49 free tools", "new": "NEW", "post": "Free video tools that run in your browser. Nothing is uploaded."},
    "ru": {"k": "БЕСПЛАТНЫЕ ВИДЕОТУЛЫ", "t": "Прямо\nв браузере", "s": "Ничего не загружается",
           "e": "49 бесплатных тулов", "new": "НОВОЕ", "post": "Бесплатные видеотулы прямо в браузере. Файлы никуда не загружаются."},
    "es": {"k": "HERRAMIENTAS DE VÍDEO GRATIS", "t": "En tu\nnavegador", "s": "No se sube nada",
           "e": "49 herramientas gratis", "new": "NUEVO", "post": "Herramientas de vídeo gratis en tu navegador. No se sube nada."},
    "pt": {"k": "FERRAMENTAS DE VÍDEO GRÁTIS", "t": "No seu\nnavegador", "s": "Nada é enviado",
           "e": "49 ferramentas grátis", "new": "NOVO", "post": "Ferramentas de vídeo grátis no seu navegador. Nada é enviado."},
    "id": {"k": "ALAT VIDEO GRATIS", "t": "Langsung di\nbrowser", "s": "Tidak ada yang diunggah",
           "e": "49 alat gratis", "new": "BARU", "post": "Alat video gratis langsung di browser. Tidak ada yang diunggah."},
    "tr": {"k": "ÜCRETSİZ VİDEO ARAÇLARI", "t": "Doğrudan\ntarayıcında", "s": "Hiçbir şey yüklenmez",
           "e": "49 ücretsiz araç", "new": "YENİ", "post": "Tarayıcıda çalışan ücretsiz video araçları. Hiçbir şey yüklenmez."},
    "ar": {"k": "أدوات فيديو مجانية", "t": "مباشرة في\nمتصفحك", "s": "لا يُرفع أي شيء",
           "e": "49 أداة مجانية", "new": "جديد", "post": "أدوات فيديو مجانية تعمل في متصفحك. لا يُرفع أي شيء."},
}
for _l, _w in WORDS.items():
    _w["u"] = "life2film.com/tools" if _l == "en" else f"life2film.com/{_l}/tools"


def sh(*a, **k):
    return subprocess.run(a, check=True, capture_output=True, text=True, **k).stdout


# ---------- rank ----------

def runs_by_tool(days=30):
    env = dict(l.split("=", 1) for l in ANALYTICS.read_text().splitlines() if "=" in l and not l.startswith("#"))
    env = {k: v.strip().strip('"') for k, v in env.items()}
    q = (f"SELECT blob4 AS path, sum(_sample_interval) AS n FROM superduper_events "
         f"WHERE timestamp > NOW() - INTERVAL '{days}' DAY AND blob1 = 'life2film' AND blob9 != 'bot' "
         f"AND blob3 = 'tool_run' GROUP BY path ORDER BY n DESC LIMIT 1000 FORMAT JSON")
    out = sh("curl", "-s", "-X", "POST",
             f"https://api.cloudflare.com/client/v4/accounts/{env['CF_ACCOUNT_ID']}/analytics_engine/sql",
             "-H", f"Authorization: Bearer {env['CF_API_TOKEN']}", "-d", q)
    n = {}
    for r in json.loads(out)["data"]:
        m = re.search(r"/tools/([a-z0-9-]+)", r["path"] or "")
        if m:
            n[m.group(1)] = n.get(m.group(1), 0) + int(float(r["n"]))
    return n


def newest(k):
    """Tool pages by the day their file was added, newest first."""
    seen, order = set(), []
    log = sh("git", "-C", str(SITE), "log", "--diff-filter=A", "--format=@%as", "--name-only", "--", "src/pages/tools/")
    day = ""
    for line in log.splitlines():
        if line.startswith("@"):
            day = line[1:]
        elif m := re.fullmatch(r"src/pages/tools/([a-z0-9-]+)\.astro", line.strip()):
            if m.group(1) not in seen:
                seen.add(m.group(1))
                order.append((m.group(1), day))
    return order[:k * 3]


def has_film(slug, lang="en"):
    return (OUT / film_name(slug, lang)).exists() and creative(slug, lang) is not None


def film_name(slug, lang):
    return f"{slug}-916.mp4" if lang == "en" else f"{slug}-{lang}-916.mp4"


def creative(slug, lang):
    for p in (VIDEO / f"creatives/{slug}-{lang}-916.json", VIDEO / f"creatives/{slug}-916.json"):
        if p.exists():
            return json.loads(p.read_text())
    return None


def cmd_rank(_args):
    runs = runs_by_tool()
    top = [s for s, _ in sorted(runs.items(), key=lambda x: -x[1]) if has_film(s)][:TOP]
    new = [(s, d) for s, d in newest(NEW) if s not in top and has_film(s)][:NEW]
    picks = {"made": dt.date.today().isoformat(), "window_days": 30,
             "top": [{"slug": s, "runs": runs[s]} for s in top],
             "new": [{"slug": s, "added": d} for s, d in new]}
    PICKS.write_text(json.dumps(picks, indent=1) + "\n")
    for p in picks["top"]:
        print(f"{p['runs']:5} {p['slug']}")
    for p in picks["new"]:
        print(f"  new {p['slug']} ({p['added']})")


# ---------- build ----------

def hook_span(c):
    """Where the before/after slide sits in the film: (start, end) in seconds."""
    t, last_web = 0.0, None
    for s in c["slides"]:
        if s.get("show"):
            return t, t + s["dur"]
        if s.get("type") == "web":
            last_web = (t, t + s["dur"])  # no example: the last step of the tool at work
        t += s["dur"]
    return last_web


CSS = """
@font-face{font-family:G;src:url('%s')}
*{margin:0;box-sizing:border-box}
body{width:%dpx;height:%dpx;font-family:G,'Helvetica Neue','Geeza Pro',sans-serif;color:#fff;overflow:hidden}
.g{background:%s;-webkit-background-clip:text;color:transparent}
.soft{color:%s}
"""
GROUND_CSS = f"background:radial-gradient(ellipse 60% 45% at 50% 50%,{C['color-line']} 0%,{C['color-surface']} 70%)"


FONT_URI = "data:font/ttf;base64," + __import__("base64").b64encode(FONT.read_bytes()).decode()  # about:blank cannot load file://


def render(jobs):
    """jobs: (html body, w, h, png, transparent). Chrome shapes every script (Arabic, Cyrillic)."""
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page()
        for body, w, h, png, clear in jobs:
            pg.set_viewport_size({"width": w, "height": h})
            pg.set_content(f"<html><style>{CSS % (FONT_URI, w, h, THEME['gradients']['mark'].replace('120deg', '90deg'), C['color-fg-muted'])}</style><body>{body}</body></html>")
            pg.evaluate("document.fonts.ready")
            pg.screenshot(path=str(png), omit_background=clear)
        b.close()


def card_html(w, big, W, H, rtl):
    u = min(W, H) / 1080
    d = ' dir="rtl"' if rtl else ""
    col = f"{GROUND_CSS};height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:{40*u}px;padding:0 {80*u}px"
    if big:
        inner = (f'<div class="soft" style="font-size:{44*u}px;font-weight:600;letter-spacing:.08em">{w["k"]}</div>'
                 f'<div class="g" style="font-size:{130*u}px;font-weight:700;line-height:1.05">{w["t"].replace(chr(10), "<br>")}</div>'
                 f'<div style="font-size:{52*u}px;font-weight:500">{w["s"]}</div>')
    else:
        inner = (f'<div class="g" style="font-size:{110*u}px;font-weight:700">{w["e"]}</div>'
                 f'<div style="font-size:{70*u}px;font-weight:600" dir="ltr">{w["u"]}</div>'
                 f'<div class="soft" style="font-size:{44*u}px">{w["s"]}</div>')
    return f'<div{d} style="{col}">{inner}</div>'


def side_html(n, name, is_new, w, rtl):
    tag = w["new"] if is_new else f"#{n}"
    colr = C["color-brand-pink"] if is_new else C["color-brand-cyan"]
    side = "right:140px;text-align:right" if rtl else "left:140px"
    return (f'<div dir="{"rtl" if rtl else "ltr"}" style="position:absolute;top:320px;{side};width:820px">'
            f'<div style="font-size:90px;font-weight:700;color:{colr}">{tag}</div>'
            f'<div style="font-size:92px;font-weight:700;line-height:1.08;margin-top:30px">{name}</div></div>'
            f'<div class="soft" dir="ltr" style="position:absolute;bottom:150px;{side};font-size:44px">{w["u"]}</div>')


def tool_name(slug, lang, c):
    tag = None
    for s in c["slides"]:
        if s.get("show"):
            tag = s.get("tag")
    if tag:
        return tag.split("·")[0].strip()
    return slug.replace("-", " ").capitalize()


def cut(slug, lang, i, n, is_new, w):
    c = creative(slug, lang)
    span = hook_span(c)
    if not span:
        return None
    a, b = span
    start = max(a, b - CLIP - 0.15)
    src = OUT / film_name(slug, lang)
    v = WORK / f"{lang}-{i:02}-{slug}-916.mp4"
    sh("ffmpeg", "-v", "error", "-y", "-ss", f"{start:.3f}", "-i", str(src), "-t", f"{CLIP:.4f}", "-an",
       "-vf", "scale=1080:1920,fps=30,setsar=1", "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", str(v))
    side = WORK / f"{lang}-{i:02}-side.png"
    rtl = lang == "ar"
    render([(side_html(n, tool_name(slug, lang, c), is_new, w, rtl), 1920, 1080, side, True)])
    h = WORK / f"{lang}-{i:02}-{slug}-169.mp4"
    sh("ffmpeg", "-v", "error", "-y", "-i", str(v), "-i", str(side), "-filter_complex",
       f"color=c=0x{C['color-surface'].lstrip('#')}:s=1920x1080:r=30:d={CLIP:.4f}[bg];[0:v]scale=-2:1080[p];"
       "[bg][p]overlay=x=" + ("180" if lang == "ar" else "1920-w-180") + ":y=0[a];[a][1:v]overlay=0:0,format=yuv420p",
       "-t", f"{CLIP:.4f}", "-c:v", "libx264", "-crf", "16", str(h))
    return v, h


def still(png, secs, dst):
    sh("ffmpeg", "-v", "error", "-y", "-loop", "1", "-i", str(png), "-t", f"{secs:.4f}", "-r", "30",
       "-vf", "format=yuv420p,fade=t=in:st=0:d=0.25", "-c:v", "libx264", "-crf", "16", str(dst))


def join(parts, total, dst):
    lst = dst.with_suffix(".txt")
    lst.write_text("".join(f"file '{p}'\n" for p in parts))
    sh("ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(lst), "-stream_loop", "-1",
       "-i", str(MUSIC), "-map", "0:v", "-map", "1:a", "-t", f"{total:.3f}", "-c:v", "libx264", "-crf", "18",
       "-pix_fmt", "yuv420p", "-af", f"afade=t=out:st={total - 1.5:.3f}:d=1.5,loudnorm=I=-14:TP=-1.5,asetpts=N/SR/TB",
       "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", str(dst))


def cmd_build(args):
    lang = args[args.index("--lang") + 1] if "--lang" in args else "en"
    w = WORDS.get(lang, WORDS["en"])
    picks = json.loads(PICKS.read_text())
    order = [(p["slug"], False) for p in picks["top"]] + [(p["slug"], True) for p in picks["new"]]
    WORK.mkdir(parents=True, exist_ok=True)
    v916, v169, rank = [], [], 0
    for i, (slug, is_new) in enumerate(order):
        if not has_film(slug, lang):
            print(f"  skip {slug}: no {lang} film")
            continue
        rank += 0 if is_new else 1
        got = cut(slug, lang, i, rank, is_new, w)
        if got:
            v916.append(got[0])
            v169.append(got[1])
    for size, tag, bucket in (((1080, 1920), "916", v916), ((1920, 1080), "169", v169)):
        for name, big, secs in (("intro", True, INTRO), ("outro", False, OUTRO)):
            png = WORK / f"{lang}-{name}-{tag}.png"
            render([(card_html(w, big, *size, lang == "ar"), *size, png, False)])
            still(png, secs, png.with_suffix(".mp4"))
        parts = [WORK / f"{lang}-intro-{tag}.mp4", *bucket, WORK / f"{lang}-outro-{tag}.mp4"]
        total = INTRO + CLIP * len(bucket) + OUTRO
        dst = OUT / f"trailer-{lang}-{tag}.mp4"
        join(parts, total, dst)
        print(f"{dst.relative_to(VIDEO)}  {total:.1f}s  {len(bucket)} tools")


# ---------- weekly / site ----------

def cmd_weekly(args):
    langs = args[args.index("--langs") + 1].split(",") if "--langs" in args else LANGS
    cmd_rank([])
    for lang in langs:
        cmd_build(["--lang", lang])
    picks = json.loads(PICKS.read_text())
    week = dt.date.today().strftime("%G-W%V")
    d = WEEKLY / week
    d.mkdir(parents=True, exist_ok=True)
    post = [f"# Tools trailer, week {week}\n",
            "Files: trailer-<lang>-916.mp4 (Reels, TikTok, Shorts), trailer-<lang>-169.mp4 (YouTube, X, LinkedIn).",
            "Top: " + ", ".join(f"{p['slug']} ({p['runs']})" for p in picks["top"]),
            "New: " + (", ".join(p["slug"] for p in picks["new"]) or "none") + "\n"]
    for lang in langs:
        for tag in ("916", "169"):
            f = OUT / f"trailer-{lang}-{tag}.mp4"
            if f.exists():
                shutil.copy(f, d / f.name)
        hub = "https://" + WORDS[lang]["u"] + f"/?utm_source=social&utm_campaign=trailer-{week.lower()}"
        post.append(f"## {lang}\n{WORDS[lang]['post']}\n{hub}\n")
    (d / "post.md").write_text("\n".join(post))
    print(f"week {week}: {d.relative_to(SITE)}")


def cmd_site(_args):
    dst = SITE / "public/video/tools"
    for lang in LANGS:
        for tag in ("169",):  # the hub shows the wide cut; 9:16 goes to the feeds
            name = f"trailer-{lang}-{tag}"
            if not (OUT / f"{name}.mp4").exists():
                continue
            shutil.copy(OUT / f"{name}.mp4", VIDEO / f"{name}.mp4")
            sh(os.path.expanduser("~/.cargo-target-tooldemo/debug/studio"), "web", "video", name,
               "--poster-at", str(INTRO + CLIP * 0.6), cwd=str(SITE))
            (VIDEO / f"{name}.mp4").unlink()
            for ext in (".mp4", "-poster.jpg"):
                src = OUT / "web" / f"{name}{ext}"
                if src.exists():
                    shutil.copy(src, dst / f"{name}{ext}")
                    print(dst.relative_to(SITE) / f"{name}{ext}", src.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    cmds = {"rank": cmd_rank, "build": cmd_build, "weekly": cmd_weekly, "site": cmd_site}
    if len(sys.argv) < 2 or sys.argv[1] not in cmds:
        sys.exit(__doc__)
    cmds[sys.argv[1]](sys.argv[2:])
