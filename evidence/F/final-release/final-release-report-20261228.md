# F8-7｜PDF Tool Box V1.0.0 最終正式發布報告 — 2026-12-28 Asia/Taipei

**正式站已部署；F8-5 automated online acceptance PASS、F8-6 owner production-device smoke PASS。技術結案審查完成，F8-8 仍待 owner 明確接受最終結果與既有限制。** 這不是重新部署、升級或合併的授權。維持 GitHub Free + Cloudflare Pages Free + Direct Upload + 獨立測試及正式 origin，NT$0 額外固定費用目標。帳戶 Free 與部署資訊出自 owner 的核對；沒有獨立讀取帳務或私有控制台、部署 ID 或確切完成時間。

## 1. 發布身份及固定檔案
| 項目 | 固定值 |
|---|---|
| 網站 | PDF Tool Box |
| 製作者 | Eric Yang |
| 版本 | V1.0.0 |
| Repository | ericyang2001/pdf-toolbox-eric (Public) |
| 正式專案/URL | pdf-toolbox-eric / https://pdf-toolbox-eric.pages.dev/ |
| 測試專案/URL | pdf-toolbox-eric-test / https://pdf-toolbox-eric-test.pages.dev/ |
| main = 核准候選 Commit | 348dc1a868d67976468bf87582e75cf9bb701d51 |
| 候選 Git tree | fd6cf7c3662a6ed033c4643884d3115117690e6e |
| package-lock SHA-256 | 056235544e413ffe1725c7560d0ae22d8f8f9b00e3f1d6d24d32f54e746b8d03 |
| 固定建置 | Node 24.24.0 / npm 11.21.3, SOURCE_DATE_EPOCH=1798462800, PDF_TOOL_BOX_HEADER_PROFILE=isolated |
| ZIP | PDF-Tool-Box-V1.0.0-candidate.zip |
| ZIP SHA-256 | 1c63af28cfe41807338fdc863345574a41cef937900016203d7f19baaef3d04d |
| manifest SHA-256 | 4ff914fbf34dbbff3b702d8670b82497701c9c71ab390434fca213b8b70e4f40 |
| ZIP size | 2,980,569 bytes |
| dist | 254 files / 6,238,154 bytes / max 1,312,452 bytes |
| F8-4/F8-5 evidence-only commit | b62ea15e63364debab216cd169806075d3c1746b |

F7 and F8-1–3 old records contain pre-deployment NO-GO text at time of writing. Subsequently owner explicitly approved F7, F4, non-forced main fast-forward, and a single production Pages Direct Upload. Owner reported successful Production deployment 254/254 files, no anomaly; independently exact production public assets verified as described in F8-5. No additional deployment authorized. No new build, production request, account mutation or source edit in F8-7; this round re-read fixed artifact, prior evidence and GitHub state, not a new hosted run. Exact local ZIP and manifest files rehashed, 254-file verifier PASS. Earlier complete candidate tree/218 source blob SHA rechecks, independent deterministic rebuilds, Library exact ZIP backup readback and first-deployment recovery plan retained. One Library copy plus reproducibility, not a claim of multiple independently persisted ZIP backups. Do not confuse evidence-branch HEAD with release candidate.

## 2. V1 scope and achieved results
A foundations: local PDF selection, viewing, zoom, thumbnails, navigation, capacity and cleanup. B page tools: merge, split, extraction, deletion, reorder, rotate, clone, insert PDF/blank page, output preview/download. C overlay editor: text, images, highlighter, drawing, shape, order, move/resize/delete, undo/redo; original text remains. D document tools: PDF↔images, structural and raster compression, watermarks, page numbers, ZIP. E integration/security: bounded asynchronous processing, resource handling, source isolation, guarded oversized images, privacy and regression. F release: Green layout/usage/privacy/version, retained original source rights (owner F2 scheme A, COPYRIGHT.md and UNLICENSED; no general open-source license, GitHub viewing/fork terms and third-party licenses unaffected), third-party notices, fixed dependencies, isolated test and production environments. V1 no backend, user/admin accounts, database, PDF-to-Word or OCR. Browser-native Web Workers are distinct from Cloudflare Workers; no backend resource added for this project in the authorized development. No direct edit of original text or secure redaction.

## 3. Test evidence, separate scopes (do not sum as unique tests)
| Scope | Result | Source |
|---|---|---|
| E 0.5.0 original offline baseline | 306/306 | evidence/E-integration-security-review.md |
| E8 0.5.1 offline | 337/337 | evidence/E8/E8-final-review-20261228.md |
| E8 0.5.1 test-hosted browsers | 268/268 | same E8 report |
| E8 0.5.1 owner physical | 30/30 | same E8 report |
| V1 F6 offline | 361/361 | evidence/F/v1-candidate/review-20261228.md; F7 review |
| V1 F6 test-hosted browsers | 283/283 | evidence/F/hosted-acceptance/review-20261228.md |
| V1 F6 test-hosted public assets | 253/253 + seven policies | same F6 report |
| V1 F6 test-hosted owner physical smoke | 15/15 | evidence/F/final-review/owner-physical-smoke-20261228.md |
| V1 F7/F8-1–3 unit repeats | 90/90 each documented recheck | evidence/F/final-review and main-integration; not extra unique coverage |
| V1 F8-5 production-hosted browsers | 283/283 | evidence/F/production-acceptance/review-20261228.md |
| V1 F8-5 production-hosted public assets | 253/253 + seven policies | same F8-5 report |
| V1 F8-6 production-hosted owner physical smoke | 15/15 | owner-production-physical-smoke-20261228.md |

Production suites 10+43+46+64+53+21+46 = 283 PASS, 0 FAIL; owner Windows Chrome/iPhone Safari/iPad Safari each 5/5 PASS, no reported anomaly. 254 build files comprise manifest plus 253 entries including _headers; 253 public assets (manifest included, _headers separate). _headers returned homepage fallback rather than raw instructions. HTTP 200 on each public asset, exact SHA-256 and lengths, critical MIME and seven header policy values match. Cloud Chromium 158.0.8127.0 TLS trusted environment proxy with secure-context and exact-origin, worker/render, frame protection; not a direct-edge certificate chain inspection. Owner physical F01 includes HTTPS and version, reported success not independent browser metadata. Controlled request logging/allowlist and CSP checks saw no document upload, no body/private markers or non-pinned network paths in tested flows; tested localStorage/sessionStorage/IndexedDB/Cache Storage/SW state empty, reload/clear, actual output validated, original synthetic inputs byte-identical. Controlled valid aggregate exactly 100,000,000 bytes passed; 1,001-page input rejected, known indirect embedded >16MP raster paths reject rather than partial output. No guarantee for all PDFs/devices. No newly reported defect requiring fix, no speculative modification or repeated deployment.

## 4. GitHub / resources / controls
F8-7 preflight 9/9 fixed refs, 5/5 PR state/head/base matched, 14/14 existing production evidence blobs re-read correctly. main identical to approved candidate. PR #1 platform automatically closed/merged when earlier authorized fast-forward included its ancestor; PR #2–5 remain open Draft unmerged, no separate merges needed to integrate V1. All original branches preserved. Candidate and previous evidence commit push/pull_request runs 0 observed; no deliberate Actions runs, release/tag creation, PR mutation, token/OAuth, secret, billing, configuration or other site operation. Only append F8-6/F8-7 closure-readiness evidence to existing develop/v1-release-preparation and use non-forced expected-head update after exact tree/blob check. Actual deployment count/time, account limits, other resources not separately enumerated; no claim of live dashboard audit. Owner-reported Free/test and production project status remains the account evidence; no subsequent cloud mutation by assistant. Formal website already public; automated/owner smoke PASS, not yet formal project closure. No additional production/test uploads or unauthorized resource changes.

## 5. Remaining limitations accepted at E8/F7, re-presented for final sign-off
- Android no real device; not tested, not PASS. iPhone/iPad not subjected to physical 100 MB boundary stress; owner production five-category smoke does not substitute for that stress, browser dimensions not physical hardware. Old E8 model/OS details not newly verified.
- V1 dependencies unchanged; previously scoped JSZip 3.10.2 known CVE-2026-152875/GHSA-j83x-g55v-wv2r residual risk (reported path traversal via ZIP loadAsync/extraction; fixed workflow only creates ZIP, does not read/extract untrusted ZIP input); owner accepted F7. Other advisory snapshots/scope and npm audit zero reported at F8-1–3 retained; not fresh audit in F8-7, not vulnerability-free proof. Fresh review required for future changes.
- 100,000,000-byte per-file and aggregate caps, existing page/resource limits remain. Async 120s deadline does not prove interruption of sync stalls, file reads, memory exhaustion or all decode; complex/malformed/inline/oversized images may not be fully detected or rendered. Inspect outputs.
- App local-processing and tested no upload/persistence do not guarantee anonymity, universal data sanitization or forensic erasure; browser/OS/extensions/downloads and host connection metadata are outside application control. Not permanent redaction. Test only synthetic documents; sensitive real records not tested.
- Production and test are separate origins, potentially fully public; noindex/unlisted URL not access control. HTTPS proxy verification has scope limitation; real-device F01 reported success. No guarantee for every browser.
- First production V1 had no earlier production rollback target; do not delete/recreate/retry on error. Existing successful V1 may be a later rollback target only after checking retained deployment availability and obtaining explicit authorization; no assumption old URLs or cache copies removed. Fixed source/ZIP and recovery document retained. Any future issue -> record version URL, environment, synthetic reproduction, deployment metadata if available, stop and seek owner approval for changes; use independent branch, test-only first, new pins/review, separate production authorization. Maintenance page not deployed. No automatic deploy or new resources.

## 6. F8 final gate disposition
F8-1 precheck, F8-2 non-forced integration, F8-3 tree/build readback, F8-4 separately authorized one-time deployment (owner success), F8-5 public asset/security + synthetic full browser checks, F8-6 physical smoke owner report, F8-7 final evidence review: COMPLETE. F8-8 **PENDING EXPLICIT OWNER SIGN-OFF** to accept report and preserved limits, close V1 release project. Do not declare complete/100% before owner acceptance. Stages A-E 100%; F 7/8 high-level gates = 87.5%, overall 98.75% using existing 70/20/10 phase weights, F8 7/8 subitems complete (count only, not a new weighting scheme). On explicit sign-off, save owner closure evidence on independent branch only; no extra deployment, PR merging, Release/Tag or other cloud action. Future V2 is a separate plan and requires authorization.
