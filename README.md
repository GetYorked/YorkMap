# YorkMap

Interactive wayfinder for York University's Accolade West (ACW) and Accolade East (ACE) buildings.

## Run locally

**Prerequisites:** Node.js 22+ and Bun.

```sh
bun install --frozen-lockfile
npm run dev
```

## Deploy

Pushing to `main` builds the Vite app and deploys the `dist` output to GitHub Pages:
<https://getyorked.github.io/YorkMap/>

In the repository's **Settings → Pages**, set the build and deployment source to **GitHub Actions**.
