#!/usr/bin/env python3
"""Build the Spanish and Russian versions of affkeep.com from the English pages.

English pages in website/ are the source. Each language file (es.py, ru.py)
maps English text to its translation. This script writes website/<lang>/...,
refreshes the hreflang tags and language switcher in every page, and
regenerates website/sitemap.xml.

    python3 scripts/site-i18n/build.py          # build
    python3 scripts/site-i18n/build.py --check  # fail if output is stale

It stops with a list of any English text that has no translation, so new
copy on the English site cannot ship untranslated.
"""
import hashlib
import importlib, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.normpath(os.path.join(HERE, "..", "..", "website"))
sys.path.insert(0, HERE)
from segments import PAGES, needs, norm  # noqa: E402

BASE = "https://affkeep.com"
LANGS = ["en", "es", "ru"]
LABEL = {"en": "EN", "es": "ES", "ru": "RU"}
NAME = {"en": "English", "es": "Español", "ru": "Русский"}
LOCALE = {"en": "en_US", "es": "es_ES", "ru": "ru_RU"}
LASTMOD = "2026-12-13"
PROTECT_RE = re.compile(r"<(script|style|pre)\b.*?</\1>", re.S)


def page_url(lang, page):
    path = "" if page == "index.html" else page.replace("index.html", "")
    if page == "404.html":
        path = ""
    return BASE + "/" + ("" if lang == "en" else lang + "/") + path


def alternates(page):
    if page == "404.html":
        return ""
    lines = [f'<link rel="alternate" hreflang="{l}" href="{page_url(l, page)}">' for l in LANGS]
    lines.append(f'<link rel="alternate" hreflang="x-default" href="{page_url("en", page)}">')
    return "\n".join(lines)


GLOBE = ('<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" '
         'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/>'
         '<path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18"/></svg>')


def switcher(cur, page, label):
    """Globe button with a dropdown. <details> works without JavaScript;
    site.js only closes it on an outside click or Escape."""
    target = "index.html" if page == "404.html" else page
    items = []
    for l in LANGS:
        href = page_url(l, target).replace(BASE, "")
        cur_attr = ' aria-current="true"' if l == cur else ""
        items.append(f'<li><a href="{href}" hreflang="{l}" lang="{l}"{cur_attr}>{NAME[l]}</a></li>')
    return (f'<details class="langs"><summary aria-label="{label}: {NAME[cur]}" title="{label}">'
            f'{GLOBE}<span>{LABEL[cur]}</span></summary>'
            f'<ul>{"".join(items)}</ul></details>')


def set_block(html, name, content):
    start, end = f"<!-- i18n:{name} -->", f"<!-- /i18n:{name} -->"
    pat = re.compile(re.escape(start) + r".*?" + re.escape(end), re.S)
    if not pat.search(html):
        raise SystemExit(f"marker {start} missing")
    return pat.sub(lambda m: start + ("\n" + content + "\n" if content else "") + end, html)


def head_block(lang, page):
    meta = [f'<meta property="og:locale" content="{LOCALE[lang]}">']
    meta += [f'<meta property="og:locale:alternate" content="{LOCALE[l]}">' for l in LANGS if l != lang]
    alt = alternates(page)
    return "\n".join(meta) + ("\n" + alt if alt else "")


def translate(html, mod, missing):
    T, UI = mod.T, getattr(mod, "UI", {})
    done = set()  # text already translated by SUBST: leave it alone
    for en, tr in getattr(mod, "SUBST", {}).items():
        if en not in html:
            continue
        html = html.replace(en, tr)
        done.update(norm(t) for t in re.findall(r">([^<]+)<", ">" + tr + "<"))
    protected = [m.span() for m in PROTECT_RE.finditer(html)]

    def inside(pos):
        return any(a <= pos < b for a, b in protected)

    def tr_text(m):
        tag, text = m.group(1), m.group(2)
        if inside(m.start(2)) or not needs(text):
            return m.group(0)
        key = norm(text)
        if key in done:
            return m.group(0)
        val = UI.get(key) if "data-ui" in tag else None
        if val is None:
            val = T.get(key)
        if val is None:
            missing.add(key)
            return m.group(0)
        lead = text[: len(text) - len(text.lstrip())]
        trail = text[len(text.rstrip()):]
        return tag + lead + val + trail

    html = re.sub(r"(<[^>]*>)([^<]+)(?=<)", tr_text, html)

    def tr_attr(m):
        name, val = m.group(1), m.group(2)
        if inside(m.start()) or not needs(val):
            return m.group(0)
        if name == "content":
            ctx = html[max(0, m.start() - 80): m.start()]
            if not re.search(r'(name|property)="(description|og:title|og:description|og:image:alt|twitter:title|twitter:description)"', ctx):
                return m.group(0)
        out = T.get(norm(val))
        if out is None:
            missing.add(norm(val))
            return m.group(0)
        return f'{name}="{out}"'

    html = re.sub(r'\b(content|aria-label|alt)="([^"]*)"', tr_attr, html)
    return html


def localize_links(html, lang):
    def fix(m):
        path = m.group(2)
        if path == "/" or path.startswith(("/#", "/guide/", "/privacy/")):
            return f'{m.group(1)}"/{lang}{path}"'
        return m.group(0)
    html = re.sub(r'(href=)"(/[^"]*)"', fix, html)
    html = html.replace("utm_medium=site&amp;utm_campaign=", f"utm_medium=site&amp;utm_content={lang}&amp;utm_campaign=")
    return html


ASSETS = ("assets/style.css", "assets/site.js")


def version_assets(html):
    """Cache-busting: /assets/style.css -> /assets/style.css?v=<content hash>.
    _headers caches /assets/* for a week, so a changed file needs a new URL."""
    for a in ASSETS:
        h = hashlib.sha256(open(os.path.join(SITE, a), "rb").read()).hexdigest()[:10]
        html = re.sub(r'(["\'])/' + re.escape(a) + r'(\?v=[0-9a-f]+)?\1', r'\1/' + a + "?v=" + h + r'\1', html)
    return html


def build(check=False):
    mods = {l: importlib.import_module(l) for l in LANGS if l != "en"}
    outputs = {}
    errors = []
    for page in PAGES:
        src_path = os.path.join(SITE, page)
        src = open(src_path, encoding="utf-8").read()
        en = version_assets(src)
        en = set_block(en, "head", head_block("en", page))
        en = set_block(en, "langs", switcher("en", page, "Language"))
        outputs[src_path] = en
        for lang, mod in mods.items():
            missing = set()
            html = en
            html = html.replace('<html lang="en">', f'<html lang="{lang}">', 1)
            html = set_block(html, "langs", "")
            html = translate(html, mod, missing)
            html = localize_links(html, lang)
            if page != "404.html":
                html = html.replace(f'href="{page_url("en", page)}"', f'href="{page_url(lang, page)}"', 1)  # canonical
                html = html.replace(f'property="og:url" content="{page_url("en", page)}"', f'property="og:url" content="{page_url(lang, page)}"')
            html = set_block(html, "head", head_block(lang, page))
            html = set_block(html, "langs", switcher(lang, page, mod.T.get("Language", "Language")))
            if missing:
                errors.append(f"{lang}/{page}: {len(missing)} untranslated:\n  " + "\n  ".join(sorted(missing)))
            outputs[os.path.join(SITE, lang, page)] = html
    if errors:
        raise SystemExit("\n".join(errors))

    # sitemap with hreflang alternates
    urls = []
    for page in PAGES:
        if page == "404.html":
            continue
        for l in LANGS:
            alts = "".join(f'\n    <xhtml:link rel="alternate" hreflang="{a}" href="{page_url(a, page)}"/>' for a in LANGS)
            urls.append(f"  <url>\n    <loc>{page_url(l, page)}</loc>\n    <lastmod>{LASTMOD}</lastmod>{alts}\n  </url>")
    outputs[os.path.join(SITE, "sitemap.xml")] = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'
        + "\n".join(urls) + "\n</urlset>\n")

    stale = []
    for path, content in outputs.items():
        old = open(path, encoding="utf-8").read() if os.path.exists(path) else None
        if old != content:
            stale.append(os.path.relpath(path, SITE))
            if not check:
                os.makedirs(os.path.dirname(path), exist_ok=True)
                open(path, "w", encoding="utf-8").write(content)
    if check and stale:
        raise SystemExit("Out of date, run scripts/site-i18n/build.py: " + ", ".join(stale))
    print(("checked" if check else "built"), len(outputs), "files;", "changed:", ", ".join(stale) or "none")


if __name__ == "__main__":
    build(check="--check" in sys.argv)
