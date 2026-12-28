# E8-3 iPad plan and E8-4 Android device availability — 2026-12-28 (Taiwan)

Owner reports an iPad is available and requests actual-device acceptance; owner reports no Android device is available. E8-3 pending operator tests, model/iPadOS/Safari build not yet supplied. E8-4 **NOT TESTED — no available Android physical device**. This is not a PASS, not evidence of Android compatibility, and not yet explicit owner acceptance of that remaining limitation for E8 closure. No substitute device/cloud viewport is represented as real Android. No request to purchase or install equipment/software.

Target: existing test site `https://pdf-toolbox-eric-test.pages.dev/`, 0.5.1 deployed candidate `7fddaf8ee12daaec882bb0bc72dbdd98ac5e6694`; previous hosted evidence `e7eec556f1bf0a50685348ac558698c9d28dc245`; desktop/iPhone owner acceptance `a96090a391acda595082428e979ed96508eb8c5f`. Read-only verified fixed local/remote manifest SHA-256 `d78fb2f22552a7e4118aac33cc5b30daa8aa6993fe20847b5ad1cfd69053c6c1`, seven headers on the manifest, and main/A–E/E7/E8 branches plus draft PRs #1–5. No app/build or cloud changes.

Use only previously supplied synthetic PDFs A (A1, A2) and B (B1). Open normal Safari at test URL, confirm 0.5.1, record model and iPadOS version; no installation. Perform on actual iPad, record each category PASS/FAIL/NOT TESTED:

| ID | Test group | Acceptance condition |
|---|---|---|
| P01 | Safari, HTTPS and version | Correct origin, 0.5.1, no security warning |
| P02 | Layout and orientation | Portrait/landscape, visible buttons, numbered privacy text, dark mode, no overlap or horizontal document overflow. Narrow-window test only if existing iPadOS supports/owner can use it; separately report if not tested. |
| P03 | Select and preview | A opens, first/second page, thumbnails, zoom, fit, rotate preview render correctly |
| P04 | Merge and download | Add A then B with no selection; output three pages A1/A2/B1; open downloaded PDF in Files |
| P05 | Reorder, rotate, insert/copy/delete | Move B1 before A2; rotate B1; insert A4 after selected B1, select A4 only, copy then delete both blank pages, select A2 alone delete; downloaded output A1/B1 (B1 rotated) |
| P06 | Split and ZIP | Split remaining two pages using `1,2`; download ZIP, extract and open two one-page PDFs |
| P07 | Convert PDF to images | A to PNG all pages; verify two complete images downloaded. A page 1 to JPEG, verify output |
| P08 | Images to PDF | Add two PNGs, A4, output two pages in A1/A2 order; actual download |
| P09 | Editing and touch | Open A; add text, highlight, pen, rectangle, ellipse, add synthetic PNG from P07; select/move/resize, undo/redo, actual PDF export; original content and overlays remain visible. Finger touch; no Apple Pencil requirement |
| P10 | Compression | A structure optimize and acknowledged raster mode; both open, source capacity and output capacity shown; structure may grow, raster text-selection loss expected |
| P11 | Watermark and numbering | Text `TEST ONLY`, bottom-centre 1 and 2; export PDF; optional second run using synthetic PNG image watermark (if performed report separately) |
| P12 | Capacity display and cleanup | Display 100 MB cap; clear files/workspace/output, home, reload. Does not establish real-device 100,000,000-byte stress or forensic erasure |

Exact physical 100 MB stress is not required of owner in this checklist; remains untested on iPad/iPhone unless separately performed and reported. Prior cloud synthetic boundary/oversize/stress tests and real hosted results retained. No actual patient documents. If any failure, record ID and observed result; stop the affected sequence, do not mark PASS or trigger deployment. Results still pending; E8-5 aggregate, E8-6 any defect correction, E8-7 final report and E8-8 owner explicit closure pending. Production NO-GO.
