# Hemolysis

Explore [795 technical indicators](https://hemolysis.dev/) built with Blood, or use them in a JavaScript or TypeScript chart.

```sh
npm install https://hemolysis.dev
```

Run the domain command again to upgrade, then review and commit the updated lockfile. For reproducible CI installs, pin the archive with `npm install https://hemolysis.dev/releases/hemolysis-0.1.0.tgz`. If a proxy strips npm headers, use `npm install https://hemolysis.dev/latest.tgz`.

See the [installation guide](https://hemolysis.dev/docs) for examples. The **Agent instructions** button on the homepage copies the command and a prompt for connecting the indicators to your charts.

This repository contains the production website, SDK source and packaged WebAssembly engine. The Blood research workspace is separate. The Cloudflare Worker serves the contents of `public/` on [hemolysis.dev](https://hemolysis.dev/) and [www.hemolysis.dev](https://www.hemolysis.dev/).

## Indicator package

At the apex root, `worker.mjs` redirects npm GET and HEAD requests to `/latest.tgz` with HTTP 302. Browsers and link previews receive the homepage. The headers only select a public response. The production generator copies the release selected by `sdk/package.json` from `public/releases/` to `public/latest.tgz`. Predeploy checks verify the archive and routing, and the live checks exercise both npm headers and compare the SDK bytes.

The [docs](https://hemolysis.dev/docs) also link to a versioned npm tarball served from `public/releases/`. Its ES module and TypeScript definitions live in `sdk/`. Build from the research workspace with `node .refs/hemolysis.dev/sdk/pack.mjs` to include the verified Wasm binary, catalog, field order and third-party notices. Run `node bench/check-sdk.mjs` there and use the printed consumer path with `node bench/check-sdk-charts.mjs`. Then run `node bench/production.mjs`. Keep released tarballs immutable so existing lockfiles continue to work. Use a new version and update the docs for changes.

## Release checks

Use Node.js 22.14 or newer. From the repository root, install the pinned toolchain with `npm ci`. Validate the static assets and deployment configuration locally with `npm run deploy -- --dry-run`. Run `git diff --stat` and review any new files before pushing.

After production deployment, run `npm run verify` from the exact checkout that was deployed. The check compares every public file over HTTPS and also checks the www homepage. It exits with a failure if any request fails or its contents differ.

## Recovery

Revert a faulty release with `git revert <commit>` on main and push the revert. After the new deployment succeeds, run `npm run verify`. If builds are unavailable, restore the last known good version in Cloudflare's deployment history and reconcile main before the next release.

## Automatic deployment

Every push to main runs [Deploy Hemolysis](https://github.com/AnarkiDev/hemolysis.dev/actions/workflows/production.yml) in GitHub Actions. Runs queue in one production group. Each run publishes the checked-in assets with the pinned Wrangler version, includes the Git commit in Cloudflare's deployment history and checks the public files over HTTPS.

The deploy step uses the repository variable `CLOUDFLARE_ACCOUNT_ID` and encrypted secret `CLOUDFLARE_API_TOKEN`. To rotate the token, use **Cloudflare → hemolysis → Settings → Builds → API token for external CI/CD**. Keep the scope limited to this Worker and hemolysis.dev routes. Replace the GitHub Actions secret and verify a release before revoking the old token.
