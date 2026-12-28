---
name: anarki-design
description: Build and verify Anarki product interfaces using the installed design system. Use for screens, components, forms, charts, layout, styling, motion, favicons, share images, metadata and UI review in this project.
---

# Anarki design

## Establish the reference before editing

Find the application package that owns the UI. Resolve `@anarkidev/design/package.json` there and read the installed `kit/AGENTS.md`. Check the package version and lockfile. If a dependency is missing, restore the pinned version before styling. Respect the host project's instructions and the user's explicit decisions. Report unresolved conflicts.

For every changed screen, map each region to a template and named components using `kit/public/components.json`. Inspect the matching HTML and Blood functions, both WebP screenshots and the MP4 under `kit/public/media/`. If playback is unavailable read `kit/public/walkthroughs.txt`. Record the mapping in the implementation summary. Preserve existing behavior, routes, data and accessibility.

## Implement from the installed system

- Load the actual ui.css, then forms.css, and the shared ui.js once per document. Keep Archivo and its license. Apply a-page at the page root and a-form-white, a-form-black or a-form-red to the matching regions.
- Reuse the Blood helpers or port their exact markup, classes, semantics and behavior to the host framework. Use the same token names, layout, control heights, typography, spacing and motion. For dynamic selects call mountSelects after insertion when using the classic script.
- Use only existing tokens for new styling. No alternate palette, font stack, hardcoded spacing, token redefinitions, decorative gradients, extra shadows, outlined buttons or native replacement menus. Preserve intrinsic artwork in the selected component. Keep forms and sliders borderless at rest and focus indicators visible. Preserve reduced motion.
- If the system lacks a required pattern, show the nearest existing option and ask for approval before inventing a variant. Never silently substitute a UI library or modify vendor files. Preserve explicit exceptions in the change report.

## Verification required before handoff

1. Run `npm exec --offline -- anarki-design check <paths>` with actual paths covering the application shell, all affected UI components and their styles. Include the asset entry point. Scope to authored files, excluding generated output. Fix violations at the source. Never weaken the checker or omit failing files. Add the same command to the project's normal checks when within scope, preserving existing commands.
2. Run the host build and tests. For Blood run blood test, blood check, blood lint and blood build. Render at 375, 768 and 1440 pixels. Compare captures against the chosen references, including computed typography, spacing, colors and overflow. Exercise default, hover, keyboard focus, selected, disabled, error and empty states where applicable. Check Escape, reset, reduced motion and accessible labels.
3. Report the package version, reference mapping, commands, results, screenshots and any exceptions. A passing source check alone cannot establish visual fidelity. Mark unresolved checks as unverified. Do not claim compliance if a check fails or cannot run.

## Icons and link previews

For each public product, inspect the existing mark and production origin first. Use the product’s own assets. Never ship the guide’s Anarki mark, template names, sample URLs or screenshots as another product’s identity. Adapt kit/public/identity/head.html and manifest.json. See the Icons & sharing page in the guide. Keep private routes and customer data out of share artwork and metadata.

- Draw a simple square SVG favicon with a transparent background. Supply PNG fallbacks at 16 and 32 px. Check contrast on light and dark tabs at actual size. Include a solid, unrounded 180 px Apple touch icon, 192 and 512 px manifest icons and a separate maskable 512 px icon. Keep its silhouette inside a centered circle 80% of the canvas width. Set the manifest name, scope, start URL and theme colors for the deployed base path.
- Compose a 1200 × 630 PNG or JPEG using Archivo, the product mark, a short title, system colors and one recognisable product visual. Keep important details away from edges. Compose a separate 1080 × 1080 thumbnail for square placements. Inspect both at small sizes. Use new filenames when changing cached media.
- In the initial HTML of every public shareable route set a distinct title, description, canonical HTTPS URL, theme color, icon links and manifest. Include Open Graph type, site name, title, description, URL matching canonical, absolute image URL, MIME type, dimensions and descriptive alt text. Mirror title, description, image and alt for X with summary_large_image. Use real paths for distinct previews. Hash routes share the document head.
- Run npm exec --offline -- anarki-design identity followed by the built public HTML paths. For server-rendered pages save the original HTML response to a temporary file first. This checks declarations only. Fetch deployed URLs without cookies or JavaScript. Verify successful responses, image content types and actual pixel sizes, manifest-relative icon paths, readable crops, no placeholder branding and a real share preview. Report untested channels.

## Product headers and links

Start with agent_header() in src/components.blood for a documentation product, product_header() in src/hemograph.blood for a sticky tool header, site_header() in src/patterns.blood for a dashboard or studio_header() for navigation without an action. Inspect #headers and #links in the guide. Replace sample destinations, brand, accessible names and instructions with the host product’s own content.

- Use header.a-header with a single a.a-link.home containing the mark, followed by nav.a-nav with a distinct accessible label. Keep the mark on the left. Group short links and at most one filled action on the right. Keep the surface flat and borderless. Use the sticky modifier for persistent tool navigation and verify anchor offsets.
- Use nav_link(label, href) for destinations. Mark the current page with aria-current="page". Use header_action(label, href) for an emphasized destination. Supply trusted routes only. Use a real button.a-button.secondary for a command. Never use a raw anchor, button, clickable div or a local button imitation in the product header.
- For a copy action, bind data-copy-agent to the product’s install prompt. Announce success in a status region. Provide a selectable fallback if clipboard access fails. Keep the icon visible at compact widths and a full accessible name on the button. The guide binding lives in public/guide.js.
- Use a-wide and a-short spans for alternate labels. At 530 px of available header width or less, a-button.secondary.compact becomes a 44 px icon button. Always supply an icon and aria-label for this variant. Verify keyboard focus, hover, current state, copy feedback and actual destination routes. Test at 320, 375, 768 and 1440 px, including inside narrower containers. Shorten labels before allowing a second row.
