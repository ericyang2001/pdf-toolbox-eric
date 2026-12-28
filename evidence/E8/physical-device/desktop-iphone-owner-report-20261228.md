# E8-1 and E8-2 physical-device acceptance (owner report)

Date: 2026-12-28 (Asia/Taipei). User reported results in this project conversation for deployed PDF Tool Box 0.5.1. This document preserves the owner's actual-device report, not automation or a claim that the assistant remotely operated the personal devices. No supplemental device screenshots, browser build numbers, timing, or network/storage instrumentation were supplied. Desktop/browser and iOS versions stated exactly to the reported level of detail. The 0.5.1 test-site URL is `https://pdf-toolbox-eric-test.pages.dev/`; candidate commit `7fddaf8ee12daaec882bb0bc72dbdd98ac5e6694`, tree `d8f4eac7ec19d54bf5d1c2092c0d8a28d761bfff`, hosted acceptance evidence commit `e7eec556f1bf0a50685348ac558698c9d28dc245`. Local manifest SHA-256 `d78fb2f22552a7e4118aac33cc5b30daa8aa6993fe20847b5ad1cfd69053c6c1`, ZIP `a9d0efaf5b4a489fc526cf88e078f17f33f17786573425bc68c22efe01b18324`. Before saving, assistant rechecked fixed remote branches, PRs #1–5 draft/open/unmerged, local pinned 249-file dist, and GET-only deployed manifest HTTP 200 exact SHA-256 and seven security headers. See E8 hosted acceptance for prior 248/248 public assets and 268/268 automated browser checks. No cloud deployment, no change to candidate code, dependencies or asset bytes.

## E8-1 Desktop 0.5.1 recheck

Owner-reported environment: Windows 11 / Chrome (exact Chrome build not provided).

| ID | Test | Owner result |
|---|---|---|
| D1 | 新版首頁 | PASS |
| D2 | PDF 預覽 | PASS |
| D3 | 頁面管理 | PASS |
| D4 | 內容編輯 | PASS |
| D5 | 文件工具 | PASS |
| D6 | 清除及重新載入 | PASS |

Result: **6/6 PASS, 0 FAIL**. This supersedes the earlier 0.5.0 desktop report for the current candidate; preserve historical evidence.

## E8-2 iPhone Safari actual-device acceptance

Owner-reported environment: iPhone 16; iOS 27.3.1; Safari (exact Safari build not provided).

| ID | Test | Owner result |
|---|---|---|
| I01 | 裝置及版本確認 | PASS |
| I02 | 手機版介面、隱私及深色模式 | PASS |
| I03 | PDF 選檔及預覽 | PASS |
| I04 | PDF 合併及下載 | PASS |
| I05 | 排序、旋轉及刪頁 | PASS |
| I06 | 分割、ZIP 及解壓縮 | PASS |
| I07 | 內容編輯及觸控操作 | PASS |
| I08 | PDF 轉 PNG／JPEG | PASS |
| I09 | 圖片轉 PDF | PASS |
| I10 | 兩種 PDF 壓縮方式 | PASS |
| I11 | 浮水印及頁碼 | PASS |
| I12 | 容量顯示、清除及重新載入 | PASS |

Result: **12/12 PASS, 0 FAIL**. Owner's supplemental report: 無額外補充. Reported two-device total **18/18 PASS**, independent of cloud/offline test counts. The test instructions specified synthetic PDFs A (A1/A2) and B (B1); actual test contents were not independently examined in this turn. I12 is observable capacity display/clearing/reload, not direct proof of all storage behavior, forensic erasure, or iPhone exact 100,000,000-byte stress capacity. No such physical stress test was requested in the prescribed procedure or reported. Retain prior cloud automated capacity/security evidence, with device-specific limitations. Do not infer unknown Chrome/Safari versions or physical iPad/Android results.

## Gates and follow-up

E8-1 and E8-2 device acceptance pass based on owner reports. E8-3 iPad and E8-4 Android availability and actual-device checks pending; if unavailable, explicitly mark not tested and obtain owner's acceptance of limitation before E8 closure. E8-5 collate device coverage, E8-6 existing layout regression passed but further defects if any still gate closure, E8-7 final report, E8-8 explicit E closure approval. No advance to F, no production project, no main merge, no Actions, release/tag or other cloud change. Production NO-GO.
