"""Tool films in the site's other languages, from the English ones.

A film in a language is the English brief with its words translated: the example (before/after) stays
the same files, the tool is filmed again on the page in that language (its buttons speak it), the voice
is the same Cartesia voice speaking that language (brief `lang`), captions listen in it.

  python3 video/factory/l10n.py export            # l10n/en.json: every word a film says or shows, per tool
  python3 video/factory/l10n.py draft ru [slug…]  # briefs/<slug>-ru.json + products, film → out/<slug>-ru-916.mp4
  python3 video/factory/l10n.py site ru [slug…]   # → public/video/tools/<slug>-916-ru.mp4, langs in tool-shorts.json

Translations live in l10n/<lang>.json, the same shape as en.json. A film is made only where the tool
has a page in that language (dist/<lang>/tools/<slug>/ after a build).
"""

import copy
import json
import shutil
import subprocess
import sys
import time

import factory as F

L10N = F.FACTORY / "l10n"
LANGS = ["ru", "es", "pt", "id", "tr", "ar"]
# the chips under every film's story and on its end card (the engine's default, said in English)
TRUST = ["Free", "Private", "Runs on your computer", "Nothing uploaded", "Works with your AI agent"]
# the problem scene's own words when a brief names none (Studio slides/pain.rs): said in English unless given
SCENE = {"letterbox": "Tiny in the feed", "feed-crop": "Cut off", "too-big": "File too large", "format": "Can't open this file",
         "sideways": "Sideways", "muted": "Sound off", "quiet": "Can't hear it", "dark": "Too dark", "abrupt": "Abrupt",
         "by-hand": "By hand", "long": "Too long", "noise": "Hum", "uneven": "Too quiet, too loud", "many": "5 files"}
# the same words, translated once here (they are few and shared by many films)
SCENE_TR = {
    "ru": {"Tiny in the feed": "Мелко в ленте", "Cut off": "Обрезано", "File too large": "Слишком большой", "Can't open this file": "Не открывается",
           "Sideways": "На боку", "Sound off": "Без звука", "Can't hear it": "Не слышно", "Too dark": "Слишком темно", "Abrupt": "Резко",
           "By hand": "Вручную", "Too long": "Слишком длинно", "Hum": "Гул", "Too quiet, too loud": "То тихо, то громко", "5 files": "5 файлов"},
    "es": {"Tiny in the feed": "Diminuto en el feed", "Cut off": "Cortado", "File too large": "Archivo enorme", "Can't open this file": "No se abre",
           "Sideways": "De lado", "Sound off": "Sin sonido", "Can't hear it": "No se oye", "Too dark": "Muy oscuro", "Abrupt": "Brusco",
           "By hand": "A mano", "Too long": "Muy largo", "Hum": "Zumbido", "Too quiet, too loud": "Bajo y luego alto", "5 files": "5 archivos"},
    "pt": {"Tiny in the feed": "Minúsculo no feed", "Cut off": "Cortado", "File too large": "Arquivo enorme", "Can't open this file": "Não abre",
           "Sideways": "De lado", "Sound off": "Sem som", "Can't hear it": "Não dá para ouvir", "Too dark": "Escuro demais", "Abrupt": "Brusco",
           "By hand": "À mão", "Too long": "Longo demais", "Hum": "Zumbido", "Too quiet, too loud": "Baixo, depois alto", "5 files": "5 arquivos"},
    "id": {"Tiny in the feed": "Kecil di feed", "Cut off": "Terpotong", "File too large": "File terlalu besar", "Can't open this file": "Tidak bisa dibuka",
           "Sideways": "Miring", "Sound off": "Tanpa suara", "Can't hear it": "Tidak terdengar", "Too dark": "Terlalu gelap", "Abrupt": "Mendadak",
           "By hand": "Manual", "Too long": "Terlalu panjang", "Hum": "Dengung", "Too quiet, too loud": "Pelan lalu keras", "5 files": "5 file"},
    "tr": {"Tiny in the feed": "Akışta minicik", "Cut off": "Kesilmiş", "File too large": "Dosya çok büyük", "Can't open this file": "Açılmıyor",
           "Sideways": "Yan yatmış", "Sound off": "Ses yok", "Can't hear it": "Duyulmuyor", "Too dark": "Çok karanlık", "Abrupt": "Ani",
           "By hand": "Elle", "Too long": "Çok uzun", "Hum": "Uğultu", "Too quiet, too loud": "Kâh sessiz kâh gürültülü", "5 files": "5 dosya"},
    "ar": {"Tiny in the feed": "صغير في الخلاصة", "Cut off": "مقصوص", "File too large": "ملف كبير جدًا", "Can't open this file": "لا يُفتح",
           "Sideways": "مائل", "Sound off": "بلا صوت", "Can't hear it": "لا يُسمع", "Too dark": "مظلم جدًا", "Abrupt": "مفاجئ",
           "By hand": "يدويًا", "Too long": "طويل جدًا", "Hum": "طنين", "Too quiet, too loud": "خافت ثم صاخب", "5 files": "5 ملفات"},
}


def words(b: dict, slug: str) -> dict:
    """What a brief says and shows, by place. Numbers and file names stay out."""
    h, pr = b["hook"], b.get("problem", {})
    name = b["youtube"]["title"].split(":")[0].strip()
    w = {
        "problem.text": pr.get("text"), "problem.line": pr.get("line"),
        "problem.scene.label": (pr.get("scene") or {}).get("label"),
        "hook.text": h.get("text"), "hook.unit": h.get("unit") or None, "hook.line": h.get("line"),
        "hook.tag": h.get("tag") or f"{name} · free, online",
        "hook.show.labels": [x for x in (h.get("show") or {}).get("labels", [])] or None,
        "end.text": b["end"].get("text"), "end.line": b["end"].get("line"),
    }
    for i, s in enumerate(b["steps"]):
        w[f"steps.{i}.text"], w[f"steps.{i}.line"] = s.get("text"), s.get("line")
    return {k: v for k, v in w.items() if v}


def put(b: dict, key: str, v) -> None:
    parts = key.split(".")
    cur = b
    for p in parts[:-1]:
        cur = cur[int(p)] if isinstance(cur, list) else cur.setdefault(p, {})
    cur[parts[-1]] = v


def cmd_export() -> None:
    L10N.mkdir(exist_ok=True)
    out = {"_trust": TRUST}
    for slug in sorted(F.load(F.REPO / "src/lib/tool-shorts.json", {})):
        b = F.load(F.VIDEO / "briefs" / f"{slug}.json", None)
        if b:
            out[slug] = words(b, slug)
    (L10N / "en.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
    print(f"{len(out) - 1} films, {sum(len(v) for k, v in out.items() if k != '_trust')} strings → {L10N / 'en.json'}")


def has_page(slug: str, lang: str) -> bool:
    return (F.REPO / "dist" / lang / "tools" / slug / "index.html").exists()


def write(slug: str, lang: str, tr: dict, trust: list) -> str:
    """briefs/<slug>-<lang>.json and products/<slug>-<lang>.json; returns the film's slug."""
    ls = f"{slug}-{lang}"
    # a heading over 32 characters (the longest English one) took three lines and ran into the picture
    # (blur-background-video in ru, 6 Dec 2026)
    for k in ("problem.text", "hook.text"):
        if len(tr.get(k, "")) > 32:
            print(f"  {ls}: {k} is {len(tr[k])} characters, over 32: shorten it in l10n/{lang}.json", flush=True)
    b = copy.deepcopy(F.load(F.VIDEO / "briefs" / f"{slug}.json", {}))
    for k, v in tr.items():
        put(b, k, v)
    sc = (b.get("problem") or {}).get("scene") or {}
    if sc and not sc.get("label") and sc.get("kind") in SCENE:
        sc["label"] = SCENE_TR.get(lang, {}).get(SCENE[sc["kind"]], SCENE[sc["kind"]])
    url = f"https://life2film.com/{lang}/tools/{slug}/"
    # each chip keeps the English word that picks its icon
    chips = [{"text": t, "icon": e} for t, e in zip(trust, TRUST, strict=False)]
    b.update({"lang": lang, "url": url, "trust": chips, "draft": False})
    p = copy.deepcopy(F.load(F.VIDEO / "products" / f"{slug}.json", {}))
    p["site"] = url
    web = p["demo"]["web"]
    web["url"] = url
    # the tool's output is saved beside the English one, never over it (the English film shows that file)
    for st in web["scenarios"]["run"]["steps"]:
        if "save" in st:
            st["save"] = st["save"].replace(f"/{slug}.bin", f"/{ls}.bin")
    (F.VIDEO / "briefs" / f"{ls}.json").write_text(json.dumps(b, indent=1, ensure_ascii=False) + "\n")
    (F.VIDEO / "products" / f"{ls}.json").write_text(json.dumps(p, indent=1, ensure_ascii=False) + "\n")
    return ls


def build(ls: str) -> tuple[bool, str]:
    """F.build, and once more after approving the paid lines it stopped on: Rustam approved every Cartesia
    voice request (6 Dec 2026, memory cartesia-voice-allowed), so the gate's answer is always yes here."""
    ok, info = F.build(ls)
    if not ok and "approve" in (F.FACTORY / "logs" / f"{ls}.log").read_text():
        subprocess.run([str(F.STUDIO), "approve", "video", "cartesia"], cwd=F.REPO, capture_output=True, check=False)
        ok, info = F.build(ls)
    return ok, info


def cmd_draft(lang: str, slugs: list[str]) -> None:
    tr_all = F.load(L10N / f"{lang}.json", None)
    if not tr_all:
        sys.exit(f"no {L10N / lang}.json")
    todo = slugs or [s for s in tr_all if not s.startswith("_")]
    for k, slug in enumerate(todo, 1):
        if not has_page(slug, lang):
            print(f"[{k}/{len(todo)}] {slug}-{lang}: no {lang} page, skipped", flush=True)
            continue
        ls = write(slug, lang, tr_all.get(slug, {}), tr_all.get("_trust", TRUST))
        ok, info = build(ls)
        # a still result (the tool's own screen) is taken again from this language's recording
        b = F.load(F.VIDEO / "briefs" / f"{ls}.json", {})
        if ok and slug in F.STILL:
            sh = F.still(ls, F.STILL[slug][0], (b["hook"].get("show") or {}).get("labels", ["", F.STILL[slug][1]])[1])
            if sh:
                b["hook"]["show"] = sh
                (F.VIDEO / "briefs" / f"{ls}.json").write_text(json.dumps(b, indent=1, ensure_ascii=False) + "\n")
                ok, info2 = build(ls)
                info += f" + still {info2}"
        print(f"[{k}/{len(todo)}] {ls}: {'ok' if ok else 'FAILED'} {info}", flush=True)


def cmd_site(lang: str, slugs: list[str]) -> None:
    pub = F.REPO / "public" / "video" / "tools"
    listed = F.REPO / "src" / "lib" / "tool-shorts.json"
    shorts = F.load(listed, {})
    todo = slugs or [s for s in shorts if (F.VIDEO / "out" / f"{s}-{lang}-916.mp4").exists()]
    for slug in todo:
        name = f"{slug}-{lang}-916"
        r = subprocess.run([str(F.STUDIO), "web", "video", name, "--poster-at", "4.0"], cwd=F.REPO, capture_output=True, text=True, check=False)
        if r.returncode != 0 or slug not in shorts:
            print(f"{slug}-{lang}: not placed: {(r.stderr or r.stdout).strip()[:200]}", flush=True)
            continue
        shutil.copyfile(F.VIDEO / "out/web" / f"{name}.mp4", pub / f"{slug}-916-{lang}.mp4")
        shutil.copyfile(F.VIDEO / "out/web" / f"{name}-poster.jpg", pub / f"{slug}-916-{lang}-poster.jpg")
        langs = set(shorts[slug].get("langs", [])) | {lang}
        shorts[slug]["langs"] = sorted(langs)
        shorts[slug].setdefault("lang_at", {}).setdefault(lang, time.strftime("%Y-%m-%d"))
        shorts[slug].setdefault("lang_seconds", {})[lang] = round(F.media_secs(pub / f"{slug}-916-{lang}.mp4"), 2)
        print(f"{slug}-{lang}: {(pub / f'{slug}-916-{lang}.mp4').stat().st_size // 1024} KB", flush=True)
    listed.write_text(json.dumps(dict(sorted(shorts.items())), indent=1, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["export"]:
        cmd_export()
    elif a[:1] == ["draft"] and len(a) > 1:
        cmd_draft(a[1], a[2:])
    elif a[:1] == ["site"] and len(a) > 1:
        cmd_site(a[1], a[2:])
    else:
        sys.exit(__doc__)
