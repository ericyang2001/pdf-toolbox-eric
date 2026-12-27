# PDF Tool Box V1.0 — A2 feasibility review
Date: 2026-12-26 (Asia/Taipei)
Authorized repository: ericyang2001/pdf-toolbox-eric (public; creation pending).
No Pages enabled, Actions run, official deployment, merge, paid services or existing projects modified.

## Hosting and licensing
- GitHub Docs: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
- https://docs.github.com/en/actions/concepts/billing-and-usage
- Free public GitHub Pages, 1 GB published site limit and 100 GB/month soft bandwidth limit. Subject to terms; noncommercial local processing, no payment, no CDN, no document upload, and no tracking.
- Standard GitHub-hosted Actions runners for public repos are free; no Actions executed and no larger runners required.
- PDF.js 6.2.108 (Apache-2.0), pdf-lib 1.17.1 (MIT), Fabric 7.4.0 (MIT), JSZip 3.10.2 (MIT option). V2 Word/OCR/admin excluded.
- Mozilla advisory: https://github.com/advisories/GHSA-hq66-cqwq-w95j (fixed 6.2.108) and https://github.com/advisories/GHSA-wgrm-67xf-hhpq
- Fabric advisory: https://github.com/advisories/GHSA-w22m-hvvm-xmwx (fixed 7.4.0)
- JSZip advisory: https://github.com/advisories/GHSA-36fh-84j7-cv5h (fixed 3.8.0); ZIP export only.
- pdf-lib license: https://github.com/Hopding/pdf-lib/blob/master/LICENSE.md
- JSZip license: https://github.com/Stuk/jszip
- Fabric license: https://github.com/fabricjs/fabric.js/blob/master/LICENSE

## Actual environment verification
Node v24.24.0, npm 11.21.3; isolated cloud environment, no user device installation.
Installed via npm install --ignore-scripts --omit=optional --no-audit --no-fund with exact versions; 19 packages installed.
Checked lockfile exact versions, registry integrity entries, license metadata for all 19 installed nonoptional direct/transitive packages (MIT, Apache-2.0, ISC, 0BSD, Zlib; JSZip MIT license option).
npm audit --omit=optional --json returned exit 0, zero reported vulnerabilities. This excludes optional packages, and is a snapshot not proof of absence of vulnerabilities.
Optional native Node canvas/jsdom packages not installed or approved for browser publication.
Before release: verify vendored byte hashes, include all relevant license/notice files, verify fonts/ICC/CMaps/WASM asset permissions, no external fetch or document transmission, disallow PDF scripting and active outbound links. CSP and memory behavior must be tested later (A7/E). Same-origin project site isolation must also be evaluated at A7; GitHub Pages paths do not establish separate browser origins.
Only selected static browser assets are intended for distribution, not node_modules.
A2 feasibility and dependency gate PASS; runtime integration, browser compatibility, full security acceptance and actual account billing/settings are not established.
A3 blocked: linked connector authenticated as ericyang2001 but has no repository creation action; cloud browser still shows login after handoff. No repository has been created by assistant.
