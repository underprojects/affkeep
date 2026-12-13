# Brand assets

- `logo.svg`: the AffKeep mark (green shield with a gold coin), transparent background. Use it for the website, favicons and social images. The in-app copy is `Logo` in `src/components/icons.tsx`, so keep the two in sync.
- `app-icon.svg`: the app icon (the mark on a dark green rounded tile).
- `app-icon-1024.png`: a 1024 px render of `app-icon.svg`. All desktop icons come from it:

  ```
  npx tauri icon assets/app-icon-1024.png -o src-tauri/icons
  ```

  Delete the `android/` and `ios/` folders that this command creates, because they are not used yet.
