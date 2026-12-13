# affkeep.com website

Static site for [affkeep.com](https://affkeep.com). Plain HTML, CSS and a
little JavaScript: no build step, no framework, no backend.

```
index.html          home page (features, screens, security, download, FAQ)
guide/index.html    user guide (keep in sync with docs/USER_GUIDE.md)
privacy/index.html  privacy page
404.html            "page not found"
csv-template.csv    copy of docs/import-template.csv (keep in sync)
assets/style.css    all styles (colours match the app's dark theme)
assets/site.js      download links from the latest GitHub release, tabs
_headers            security and cache headers (Cloudflare Pages)
_redirects          short links: /download /github /releases /sponsor /programs
robots.txt, sitemap.xml, favicon.*, icon-*.png, og-image.png, site.webmanifest
```

## Hosting (Cloudflare Pages)

- Connect the GitHub repository, production branch `main`.
- Framework preset: **None**. Build command: *(empty)*. Build output
  directory: `website` (or set Root directory to `website` and output `/`).
- Custom domain: `affkeep.com` (and `www.affkeep.com` redirected to it).
- Analytics: enable **Web Analytics** in the Pages project. It is cookieless
  and needs no code. The CSP in `_headers` already allows it.

Every push to `main` that changes the site redeploys it automatically; pull
requests get a preview URL.

## Download buttons

`assets/site.js` asks the GitHub API for the latest release and points each
button at the matching file (`.exe`, `.msi`, `.dmg` Apple Silicon / Intel,
`.AppImage`, `.deb`, `.rpm`). Without JavaScript, or before the first release,
every button opens the GitHub Releases page.

## Local preview

```bash
cd website && python3 -m http.server 8080
# open http://localhost:8080
```
