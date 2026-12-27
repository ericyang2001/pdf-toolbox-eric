# E integration and security review — 2026-12-27 (Asia/Taipei)
PDF Tool Box V0.5.0 development candidate, isolated branch develop/v1-integration-security. Owner approved D close, not E close, production deployment, platform change, or merge. D baseline d88a089a0463801714a8d0baf3519397d67d70a8, tree e3214d534732a5abb2688ae6ba882666ba2eeaf0. Main 428271475dde7f568793e6d309597c19f8cc1228. A, B, C, D refs verified unchanged before E commit. At entry 40 source/test/doc/config blobs matched fixed D. No new repository, workflow, paid service, credentials, production resource or deployment.

## E gate status
- E1 pinned provenance and isolated branch: PASS.
- E2 dependency and deterministic static build: PASS; npm ci in temporary isolated cloud directory (ignore scripts; optional omitted); advisory audit 0 known vulnerabilities (snapshot), exact browser bundle hashes and copied licenses retained. No package version change. Source license remains owner decision.
- E3 integration and regression: PASS; A->B->C, separately downloaded C->D PDF->images->ZIP actual output verified with independent parsers; originals unchanged, prior workspaces cleared.
- E4 privacy, local origin/header and state tests: PASS locally; exact same-origin asset GET only, no private marker/body, no local/session/IndexedDB/cache/Service Worker persistence in tested operation, no uncaught errors or PDF-triggered dialogs. Root SW preexisting and active controllerchange block UI, clear references. Same-origin meta-only frame DOM access reproduced; separate origin prevents DOM access, HTTP framing and worker cross-origin request blocked. Host-specific HTTPS/header enforcement is not verified.
- E5 limits and resource safety: PASS for stated synthetic cases (aggregate valid 100,000,000 bytes; 1,001-page refusal; oversized XObject raster rejection; 120s asynchronous PDF load/render deadline unit tests; cross-workspace cancellation). No universal resource or completeness guarantee.
- E6 cloud headless engines: PASS Chromium 158.0.8127.0 includes desktop/mobile-width full A-D and integration. Firefox 153.0 and WPE WebKit 26.5 independently rendered source and downloaded valid PDF at 390px viewport. WebKit desktop GTK dependency validation initially unavailable; headless WPE launched successfully with PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1, actual rendering and download verified. This is not physical Safari/iPadOS/iOS or Android.
- E7 owner hosting decision, account Free quota and actual isolated HTTP origin/headers: PENDING. Recommend independent Cloudflare Pages Free static project, no backend, no Functions, no D1/Workers, no purchased domain, no billing changes; must not change existing medical sites. No actual cloud account/resource or deployment tested/created. Local header profile is optional and not a deployment.
- E8 physical-browser/file picker/download and final owner acceptance: PENDING. Use only synthetic data after explicit test-host authorization. E stage NOT closed; production NO-GO. Operational progress 6/8 internal gates (75% if equal subdivision); project total 85% using approved A-D 70%, E 20%, F 10%; subject to original subgate weight reconciliation if different.

## Defects and limitations
1. A legacy reload test attempted to feed hidden file input before asynchronous bootstrap complete. Corrected the test to wait for homepage readiness; no loosened security restriction.
2. PDF.js returned an empty operator list and successful raster result for a valid PDF containing a 4100x4100 (16.81 MP) image stream despite stopAtErrors:true. Confirmed separately through PDF operator-list probe. Added local worker preflight of indirect Image dictionaries, rejecting unknown/invalid/oversize dimensions before both PDF-to-image and raster compression, without decoding image streams. Fixed fixture verified no output from either mode. Unselected oversized image resources are also conservatively rejected. This does not reliably detect every malformed/inline image, incomplete raster, parser risk, or PDF content fidelity; verify actual output; do not use for secure redaction.
3. One harness run experienced concurrent dist rebuild while executing; no application regression credit was taken from it. Final tests on stable build only; do not rebuild dist during tests.
4. HTML meta CSP cannot implement all response protections; same-origin path is not an isolation boundary. Candidate _headers HTTP configuration was exercised by a loopback test server, not by actual Cloudflare Pages. On host _headers will be parsed and not served. No security guarantee against malicious host, compromised same origin, OS, browser extension, native app, or forensic memory recovery.
5. Async deadline cannot preempt synchronous browser/OS hangs or all file read, page metadata, image decode operations; 100 MB limit does not guarantee every document/device can process 100 MB. Preview and output can omit unsupported features; user must visually inspect.

## Final measurements
- 84/84 Node unit and policy tests; A 40/40, B 43/43, C 61/61, D 50/50 browser regressions; E 28/28 integration/security and cross-engine checks. Total 306 checks in final successful runs, zero failed. E includes four WebKit/Firefox smoke assertions; not physical tests.
- Isolated static artifact: 248 manifest-listed files, 6181422 bytes plus asset-manifest.json; largest file 1312452 bytes. Two builds with fixed SOURCE_DATE_EPOCH produced identical manifest SHA-256. No host upload.

## Evidence and official references
See E-unit-tests.txt, E-A-regression.txt, E-B-regression.txt, E-C-regression.txt, E-D-regression.txt, E-integration-browser.txt, E-build-manifest.sha256 and E-npm-audit.json. All specimens synthetic; no real user filenames, documents, patient data, private tokens or sensitive data in repository.
- https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages
- https://developer.mozilla.org/en-US/docs/Web/Security/Same-origin_policy
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors
- https://developers.cloudflare.com/pages/configuration/headers/
- https://developers.cloudflare.com/pages/platform/limits/
- https://developers.cloudflare.com/pages/functions/pricing/
Cloudflare documentation checked 2026-12-27: static requests free/unlimited, Free sites max 20,000 assets, single asset 25 MiB, up to 100 header rules and 2,000 characters/header line. Do not infer actual owner quota, billing or site availability from documentation.
