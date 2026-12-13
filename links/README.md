# Remote links

`recommended.json` is fetched by the app (unless offline mode is on) from
`https://raw.githubusercontent.com/underprojects/affkeep/main/links/recommended.json`
so the "Recommended tools" block can be updated without a new release.

A copy is bundled in the app (`src/data/recommended.json`) and is used when
the app is offline or the remote file is unavailable or invalid.

Rules enforced by the app: at most 6 items, `https://` URLs only, titles up
to 60 characters, descriptions up to 160 characters. Links always open in the
system browser and are marked as partner links in the UI.

## Partner link URLs

Item URLs point to short links on the site, e.g. `https://affkeep.com/go/adsbridge`.
They are 302 redirects in `website/_redirects` to `https://onlinemm.org/go/<name>/`,
where the actual ref link is kept. To change a ref, change it on onlinemm.org
(or the target in `_redirects`); no app release is needed. Descriptions:
`en`, `ru` and `es`.

## About links

`about.programsUrl` is the "Find affiliate programs" button in About (partner
catalog on onlinemm.org, with UTM). It can be changed remotely here.
`about.officialSite` (affkeep.com) is always taken from the bundled copy and
cannot be changed remotely.

## Hosting this file on affkeep.com (optional, later)

The app reads this file from GitHub, which needs no hosting. To serve it from
affkeep.com instead: publish it at `https://affkeep.com/links/recommended.json`,
change `REMOTE_URL` in `src/lib/links.ts`, and add `https://affkeep.com` to
`connect-src` in the CSP in `src-tauri/tauri.conf.json`. Ship that in a release
while keeping the GitHub copy updated for older versions.
