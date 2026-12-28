# E8 layout candidate 0.5.1 — 2026-12-28 (Taiwan)

Scope: user requested removal of top green intro, a larger open-document area, a numbered privacy/security list, and larger tool names. Base is E7 branch HEAD `99177d72a0583f89c53958d9dddae9d25032ba16`, tree `3c3a4982e0deea8be555484f8c19b21881ba285c`. The prior E7 live test candidate was `c4f336f3313505b5f6e55bd083fa913d62f004d1` (0.5.0). User also reported E8-1 desktop tests all passed on that previously deployed version. This is owner-reported evidence, not re-execution on 0.5.1. Physical device details and new-version recheck are pending; retain prior evidence. No domain, resources, credentials, deployment or main integration in this offline work.

## Changes
- Remove hero and decorative art; first visible page heading becomes semantic H1. Retain green visual theme and the original header/footer.
- Open-document zone min-height 188px desktop / 190px mobile; larger plus icon and min-height 52px file button. Existing mobile full-width behavior retained.
- Six homepage tool labels 1.25rem desktop / 1.15rem mobile; no labels/function targets removed.
- Semantic ordered list of the same four privacy paragraphs for both top and footer links, text unchanged with textContent; version and license dialogs keep their existing paragraph structure and links.
- Version 0.5.1 identifies revised UI. Root version only changed in package-lock; dependencies unchanged relative to E7 (Fabric cleanup had already occurred). PDF handling, source isolation, application storage and resource limits unmodified. Seven-policy _headers unchanged. E7 evidence untouched.

## Offline reproduction and verification
Node v24.24.0; npm ci --ignore-scripts --omit=optional; npm test; SOURCE_DATE_EPOCH=1798387200 PDF_TOOL_BOX_HEADER_PROFILE=isolated npm run build. Rebuilt once after all browser tests; same manifest digest. Chromium 158.0.8127.0 full regression including 4 viewport widths; Firefox 153.0 / WPE WebKit 26.5 rendering/output probes. No physical mobile device verification from these cloud engines.

| Suite | Result |
|---|---|
| Node unit/policy | 84/84 |
| A | 40/40 |
| B | 43/43 |
| C | 61/61 |
| D | 50/50 |
| E | 28/28 |
| Layout checks | 31/31 |
| Total unit/browser | 337/337 PASS |
| Packaging/transport guard | 8/8 unittest methods plus ZIP file checks |

Browser checks run sequentially against local static dist, with synthetic data only. Inspected rendered desktop 1280px and mobile 390px screenshots, including privacy dialog. Layout tests also check 768px and 320px width, dark mode, no overflow and exact privacy copy. Local package and transport tests include fixed file verification, tamper rejection and fake HTTP responses; no live requests to the test site. npm audit returned 0 known vulnerabilities at this snapshot, not a proof of absence of security flaws. New hosted verifier requires explicit flag and fixed 0.5.1 manifest; old E7 verifier still defaults to its original manifest.

## Candidate pin
- dist: 249 files including 248 manifest entries; 6,220,048 bytes, largest 1,312,452 bytes.
- dist/asset-manifest.json SHA-256: `d78fb2f22552a7e4118aac33cc5b30daa8aa6993fe20847b5ad1cfd69053c6c1`.
- ZIP SHA-256: `a9d0efaf5b4a489fc526cf88e078f17f33f17786573425bc68c22efe01b18324` (2,972,366 bytes); 249/249 exact root entries and content digests verified.
- Compared all 249 old/new files: 245 identical; changed only index.html, app.css, app.mjs, asset-manifest.json. No backend or extra assets.

## Gates
Current test site 0.5.0 unchanged by this work. Request separate authorization for one Direct Upload update to the existing test Pages project only, then rerun fixed-origin manifest, public assets, seven headers, origin and network/storage checks plus feature and layout regression. Recheck key desktop operations on the actual 0.5.1 URL, then E8-2/3/4 actual devices if available; E8-5 to E8-8 remain gated. Prior E7/306 offline and hosted evidence remain valid for the previous candidate only. No production site, no main merge, no Actions, no Release/Tag or new cloud resources. Production NO-GO.
