# E7 unused dependency cleanup — 2026-12-28 Asia/Taipei

Parent 88ed568f61e17d43f5cab83a28afce38b1092b40, tree 857415138c109e3367adf9617d2210dbc68f9ade, version 0.5.0. Historical main/A–E refs and five draft PRs matched at entry. No cloud resource, authorization, deployment, release, tag, main merge or Actions execution requested.

In an isolated copy, npm uninstall fabric --package-lock-only --ignore-scripts --no-audit removed 74 non-root lock entries. No added or modified remaining non-root package entries. Fabric had no application import or published asset. The only build script change removes its unused version check and adjusts its comment. App source, existing tests, browser pins and headers are byte-identical. Documentation preserves historical license records. No app feature or dependency version change.

Fresh npm ci --ignore-scripts --omit=optional installed 18 packages. Full npm audit snapshot: 0 known vulnerabilities, 30 total lock dependencies (including 12 optional; npm categories overlap). No absolute security guarantee. Prior parse5 advisory evidence preserved in E7/audit.json.

SOURCE_DATE_EPOCH=1798372800 PDF_TOOL_BOX_HEADER_PROFILE=isolated npm run build; verification with e7_verify.py. 249 files, 6220854 bytes. Recursive diff against original E7 dist empty. Asset manifest SHA256 07f6d76e2dadb6d0caeb34f6379c3f239b0e31761b2fb94dd231474dd182c8f9. Rebuilt ZIP compared byte-for-byte against prior ZIP; SHA256 4339aad5f8903cc7795415c1946dab74cd2ff37993887a0852cac066ec32a2b5.

Node 84/84, A 40/40, B 43/43, C 61/61, D 50/50, E 28/28. E initially ran 24 checks and reported Firefox/WebKit unavailable in this executor. Restored the exact cloud Playwright browser binaries using the standard installer; the initial CDN returned 403 for some downloads and its configured alternate succeeded. Reran E independently: Chromium 158.0.8127.0, WPE WebKit 26.5, Firefox 153.0; 28/28. Initial partial log retained separately and not added to total. Thus 306/306 original checks freshly passed, plus six package mutation subcases. Cloud engine smoke tests do not establish physical-device or live-HTTPS acceptance.

Cloudflare account and remaining deployment-channel review pending. Supplied dashboard images are not published to this public repository. No test or production project created. Production NO-GO.
