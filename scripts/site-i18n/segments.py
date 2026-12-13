"""Shared helpers: find translatable segments in the English site pages."""
import re

PAGES = ["index.html", "guide/index.html", "privacy/index.html", "404.html"]
ATTR_RE = re.compile(r'\b(content|aria-label|alt)="([^"]*)"')
TEXT_RE = re.compile(r">([^<]+)<")
SKIP_BLOCK_RE = re.compile(r"<(script|style|pre)\b.*?</\1>", re.S)
# Text that stays the same in every language.
KEEP = {"AffKeep", "GitHub", "FAQ", "Windows", "macOS", "Linux", "CA", "CPA Alpha", "LN", "Lead Nation",
        "OB", "Offer Bay", "GN", "Gamma Net", "USDT TRC20, Wire", "me@mymail.example", "Nutra · FB",
        "Dating · TikTok", "v7#Qm2!pLx9@Tr4&amp;Wz", "A–Z", "a–z", "SECURITY.md", ".exe", ".msi", ".dmg",
        ".AppImage", ".deb", ".rpm", "AppImage", "Intel", "Apple Silicon (M1–M4)", "Debian / Ubuntu",
        "Fedora / openSUSE", "AGPL-3.0", "Windows:", "macOS:", "Linux:", "chmod +x", "Name", "Партнёрка",
        "Минималка", "Windows · macOS · Linux", "noindex"}

def norm(s):
    return " ".join(s.split())

def needs(s):
    s = norm(s)
    return bool(s) and any(c.isalpha() for c in s) and s not in KEEP and not s.startswith(("http", "/", "#"))

def segments(html):
    body = SKIP_BLOCK_RE.sub(lambda m: "<" + m.group(1) + "></" + m.group(1) + ">", html)
    out = []
    for m in ATTR_RE.finditer(body):
        if m.group(1) == "content" and not re.search(r'(name|property)="(description|og:title|og:description|og:image:alt|twitter:title|twitter:description)"', body[max(0, m.start()-80):m.start()]):
            continue
        if needs(m.group(2)):
            out.append(norm(m.group(2)))
    for m in TEXT_RE.finditer(body):
        if needs(m.group(1)):
            out.append(norm(m.group(1)))
    return out
