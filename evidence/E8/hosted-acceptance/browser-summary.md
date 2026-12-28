# E8 0.5.1 hosted browser acceptance — 2026-12-28 Taiwan time

User explicitly authorized one Direct Upload update to the existing `pdf-toolbox-eric-test` Pages project, and reported it deployed. Actual HTTPS test origin confirmed by the exact pinned 0.5.1 manifest (not inferred from the user report). Candidate commit `7fddaf8ee12daaec882bb0bc72dbdd98ac5e6694`, tree `d8f4eac7ec19d54bf5d1c2092c0d8a28d761bfff`; manifest SHA-256 `d78fb2f22552a7e4118aac33cc5b30daa8aa6993fe20847b5ad1cfd69053c6c1`; ZIP SHA-256 `a9d0efaf5b4a489fc526cf88e078f17f33f17786573425bc68c22efe01b18324`. No direct control-panel interaction or deployment ID verification by assistant, no new resources, token, paid service, Actions, release/tag or merge. Main and A–E plus E7 and E8 fixed refs, PR #1–5 draft/open/unmerged, rechecked unchanged before tests.

Browser `158.0.8127.0` performed actual HTTPS tests, using the existing isolated execution-environment CA store, checked against the currently configured CA bundle. TLS 1.3 and correct subject hostname observed through trusted environment proxy, no HTTPS errors ignored; not direct-device TLS or iPhone/iPad/Android actual-device acceptance. The test origin is separate from other sites; local sibling test is loopback-only. All fixtures are synthetic; no real patient or private documents. The deployed software is unchanged by these checks.

| Checks | PASS | Observed request events |
|---|---:|---:|
| Actual HTTPS/origin/worker/frame | 10/10 | 19 |
| A | 43/43 | 85 |
| B | 46/46 | 159 |
| C | 64/64 | 167 |
| D | 53/53 | 288 |
| E hosted integration | 21/21 | 154 |
| E8 layout | 31/31 | not counted |
| Total | 268/268 | 872 (counted suites only) |

All observed request events in the counted suites matched pinned static GET paths with no data payload/private markers. Layout suite separately checked no unexpected requests or uncaught page errors; no numeric count logged. No observed local/session storage, IndexedDB, Cache Storage or SW registrations/control in origin/A–E suites. Real output independently parsed. Exact 100,000,000-byte combined inputs and single input, oversize rejection, 1,001 pages, oversized embedded-image refusal, cancellation, clearing and reload tested. Tested behavior is not proof of zero vulnerabilities, universal document completeness, forensic erasure or guaranteed 100 MB processing on all devices. E hosted excludes local-only SW injection, probe routes and additional-engine smoke tests; origin tests separately verified real frame protections, real worker, cross-origin isolation. Local offline results 337/337 PASS retained from candidate evidence (not counted again as hosted). Layout checked 1280/768/390/320 px, dark mode, enlarged selection, six label sizes, unchanged numbered privacy copy, footer link, versions and license dialog.

E8-1 previous desktop physical pass was owner-reported on version 0.5.0; 0.5.1 desktop actual-device core recheck remains pending, iPhone/iPad/Android actual-device checks pending. These cloud browser viewport checks cannot substitute. E8 overall closure requires explicit owner approval; production NO-GO.
