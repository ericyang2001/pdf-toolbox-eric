# E8-3 actual iPad device acceptance — owner report

Date: 2026-12-28 (Asia/Taipei), as reported by owner in this conversation. Device: iPad Air (generation unspecified); iPadOS 27.3; Safari (exact browser build unspecified). Website: `https://pdf-toolbox-eric-test.pages.dev/`, deployed 0.5.1, candidate commit `7fddaf8ee12daaec882bb0bc72dbdd98ac5e6694`. Owner reports all 12 prescribed test categories passed. Assistant did not remotely operate this iPad and received no device screenshot, measured device resource metrics, or network instrumentation. Source of physical result is owner report, not cloud automation.

| ID | Category | Owner result |
|---|---|---|
| P01 | 裝置、HTTPS 及版本確認 | PASS |
| P02 | 橫直向介面、隱私及深色模式 | PASS |
| P03 | PDF 選檔與預覽 | PASS |
| P04 | PDF 合併及下載 | PASS |
| P05 | 排序、旋轉、複製及刪除 | PASS |
| P06 | PDF 分割與 ZIP | PASS |
| P07 | PDF 轉 PNG／JPEG | PASS |
| P08 | 圖片轉 PDF | PASS |
| P09 | 內容編輯及觸控 | PASS |
| P10 | 兩種 PDF 壓縮方式 | PASS |
| P11 | 浮水印及頁碼 | PASS |
| P12 | 容量顯示與資料清除 | PASS |

**12/12 PASS, 0 reported FAIL.** Owner supplemental report: 無額外補充. Prescribed synthetic A (A1/A2), B (B1) and derived test files only; actual local files not independently examined in this turn. Owner also confirms E8-4: no available Android physical device; NOT TESTED. No Android PASS inferred. Optional narrow-window and image-watermark runs were not separately reported, so no separate PASS recorded. P12 confirms visible capacity display and clear/reload workflow, not actual device input at the exact 100,000,000-byte limit, forensic erasure or all persistence/network behavior. Preserve the previous desktop and iPhone results as separate owner reports. No new issue reported. No app change, redeployment, new resource or production action.
