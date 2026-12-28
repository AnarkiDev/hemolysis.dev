# Hemolysis

Use 881 Blood studies, including 100 signals and comparison functions, in JavaScript and TypeScript charts. The [interactive demo](https://hemolysis.dev/) includes the full catalog. The [SDK guide](sdk/README.md) covers the signals, chart studies and saved Studio presets.

```sh
npm install https://hemolysis.dev
```

Run the domain command again to upgrade, then review and commit the updated lockfile. For reproducible CI installs, pin the archive with `npm install https://hemolysis.dev/releases/hemolysis-0.3.1.tgz`. If a proxy strips npm headers, use `npm install https://hemolysis.dev/latest.tgz`.

See the [installation guide](https://hemolysis.dev/docs) for examples. The **Agent instructions** button on the homepage copies the command and a prompt for connecting the indicators to your charts.

This repository contains the production website, SDK source and packaged WebAssembly engine. The Blood research workspace is separate. The Cloudflare Worker serves the contents of `public/` on [hemolysis.dev](https://hemolysis.dev/) and [www.hemolysis.dev](https://www.hemolysis.dev/).

## Indicator package

The Cloudflare Worker serves npm GET and HEAD requests at the apex and direct reads of `/latest.tgz` from the versioned archive in the same deployment. Browsers and link previews receive the homepage. The headers only select a public response.

The package response uses `private, no-cache, must-revalidate`. npm can save the archive, record its SHA-512 integrity and reuse the exact bytes for extraction. A new lookup revalidates the moving URL. If npm sends `pacote-integrity` for a locked install, the Worker selects the matching release from `release-integrity.json`. An unknown digest returns HTTP 412. Upgrade older lockfiles without integrity by running the domain command again and committing the refreshed lockfile. Use the versioned URL for clients that omit integrity headers.

The [docs](https://hemolysis.dev/docs) also link to a versioned npm tarball served from `public/releases/`. Its ES module and TypeScript definitions live in `sdk/`. Build from the research workspace with `sh .refs/hemolysis.dev/sdk/build.sh` to include the verified Wasm binary, catalog, field order and third-party notices. Run `node bench/check-sdk.mjs` there and use the printed consumer path with `node bench/check-sdk-charts.mjs`. Then run `node bench/production.mjs`. In the production repository, run `npm run index:releases` and commit the updated digest index alongside the archive. Keep released tarballs immutable so existing lockfiles continue to work. Use a new version and update the docs for changes.

Study 141 uses the same square-root recursion in the chart and SDK builds. When upgrading an original 0.2.0 research workspace, apply `sdk/blood/rls-dispatch.patch` once from the workspace root with `git apply` and copy `sdk/blood/rls.blood` alongside the research sources before building the charts. The patch routes both filter entry points to the same implementation. The SDK build copies the Blood file automatically.

Run `node --test scripts/sdk.test.mjs scripts/signals.test.mjs` to compare the packaged SDK with 0.1.0, 0.2.0, 0.2.1 and 0.3.0, check independent RLS predictions and test all preset names. With a local Studio checkout that contains the retired test implementation, run `node sdk/audit-studio.mjs <frontend> <market.json> <installed-sdk-directory>` to check every preset on original and revised bars, visible windows and long periods. Keep captured data outside the repository.

## Interface

After `npm ci`, read `.agents/skills/anarki-design/SKILL.md` and the installed `@anarkidev/design/kit/AGENTS.md`. The website uses Anarki Design 0.8.0. Run `npm run sync:design` to refresh the shared files in `public/anarki/` from the pinned kit. Keep local behavior separate. For example, `choices.js` connects the kit's select control to filtered lists of studies and outputs.

| Route | Kit template | Main components |
| --- | --- | --- |
| `/` | hemograph_page | product_header, agent_header, product_intro, split_wordmark, expandable_viewport, inline_selector, benchmark_panel, product_footer |
| `/chart` | hemograph_page, settings_page | product_header, chart_workspace, expandable_viewport, workspace_editor, select_pair, segments |
| `/hemograph` | hemograph_page, settings_page | product_header, chart_workspace, inline_selector, performance_indicator, comparison_metrics, technical_disclosure |
| `/visual/` | help_page, settings_page | product_header, search_hero, support_search, topic_filters, select_pair, dialog |
| `/docs` | docs_page | product_header, site_nav, api_intro, api_schema, segments, site_footer |

Each product header uses the kit's home link, navigation links and one secondary action. Keep the chart's `guide` and `expand` IDs for the selected study link and fullscreen command. The sticky homepage header uses the agent copy command and follows the red benchmark surface. Test compact labels, focus, copy feedback and fallback at 320 pixels and in narrow containers as well.

Run `npm run check:design` to check the UI source, five public HTML heads, installed assets and Hemolysis images in `public/identity/`. Both predeploy and verification include these checks. Review the matching template screenshots and walkthroughs, then test at 375, 768 and 1440 pixels with keyboard navigation and reduced motion.

## Release checks

Use Node.js 22.14 or newer. From the repository root, install the pinned toolchain with `npm ci`. Validate the static assets and deployment configuration locally with `npm run deploy -- --dry-run`. Predeploy checks the archive index and runs real npm installs against a local Worker harness that switches releases mid-install. Run `git diff --stat` and review any new files before pushing.

After production deployment, run `npm run verify` from the exact checkout that was deployed. The check compares every public file over HTTPS and also checks the www homepage. It also runs a fresh npm install against the apex and a cold-cache npm ci. Both checks compare the manifest, lockfile version, integrity and extracted engine with the selected release.

## Recovery

Revert a faulty release with `git revert <commit>` on main and push the revert. After the new deployment succeeds, run `npm run verify`. If builds are unavailable, restore the last known good version in Cloudflare's deployment history and reconcile main before the next release.

## Automatic deployment

Every push to main runs [Deploy Hemolysis](https://github.com/AnarkiDev/hemolysis.dev/actions/workflows/production.yml) in GitHub Actions. Runs queue in one production group. Each run publishes the checked-in assets with the pinned Wrangler version, includes the Git commit in Cloudflare's deployment history and checks the public files over HTTPS.

The deploy step uses the repository variable `CLOUDFLARE_ACCOUNT_ID` and encrypted secret `CLOUDFLARE_API_TOKEN`. To rotate the token, use **Cloudflare → hemolysis → Settings → Builds → API token for external CI/CD**. Keep the scope limited to this Worker and hemolysis.dev routes. Replace the GitHub Actions secret and verify a release before revoking the old token.
