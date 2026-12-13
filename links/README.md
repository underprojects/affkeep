# Remote links

`recommended.json` is fetched by the app (unless offline mode is on) from
`https://raw.githubusercontent.com/underprojects/affkeep/main/links/recommended.json`
so the "Recommended tools" block can be updated without a new release.

A copy is bundled in the app (`src/data/recommended.json`) and is used when
the app is offline or the remote file is unavailable or invalid.

Rules enforced by the app: at most 6 items, `https://` URLs only, titles up
to 60 characters, descriptions up to 160 characters. Links always open in the
system browser and are marked as partner links in the UI.
