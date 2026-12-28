# PDF Tool Box

免費、綠白風格的純前端 PDF 工具箱。網站製作者：Eric Yang。

**E 階段已經 owner 核准結案（含記錄限制）；0.5.1 已部署獨立測試站，F 階段正在驗收 V1.0.0 離線候選，正式發布 NO-GO。** 目前功能：本機 PDF 預覽、縮放及翻頁、100 MB 單檔／合計限制、PDF 合併、分割、擷取、刪頁、重排、旋轉、複製頁面、插入其他 PDF／A4 空白頁、實際輸出預覽及下載。C 另提供新增文字（含繁體中文本機字型）、PNG/JPEG 圖片、螢光筆、手繪、矩形、橢圓、物件移動／縮放／順序／刪除、復原及重做，並可從 A 預覽或 B 輸出進入編輯。新增內容以透明圖層嵌入，原有文字不被改寫。D 新增 PDF 轉 PNG／JPEG、圖片轉 PDF、結構整理與明確選擇的影像壓縮、文字／圖片浮水印、頁碼、轉換與分割結果 ZIP 打包。E 新增安全啟動檢查、PDF 非同步解析／渲染逾時、內嵌大型圖片的點陣輸出防護與隔離來源安全標頭候選。Word、OCR、管理員延至 V2。

## 開發／測試（雲端開發環境）

```sh
npm ci --ignore-scripts --omit=optional
npm test
npm run build
# 預先備妥 Playwright / PyMuPDF / 測試用 Chromium 後：
CHROMIUM_BIN=/path/to/chromium python3 tests/browser_test.py
CHROMIUM_BIN=/path/to/chromium python3 tests/page_browser_test.py
CHROMIUM_BIN=/path/to/chromium python3 tests/edit_browser_test.py
CHROMIUM_BIN=/path/to/chromium python3 tests/document_browser_test.py
# 可選隔離託管候選，測試用伺服器會依候選設定發送 HTTP headers：
PDF_TOOL_BOX_HEADER_PROFILE=isolated npm run build
CHROMIUM_BIN=/path/to/chromium python3 tests/integration_security_browser_test.py
python3 -m http.server 8000 --directory dist
```

不需後端服務或使用者帳號。建置檔位於 dist，不把 node_modules 發布。既有測試站 https://pdf-toolbox-eric-test.pages.dev/ 為 0.5.1；正式專案建立、main 合併及正式部署須另行明確取得授權。使用者不需安裝上述開發工具。

- [安全架構與限制](docs/security.md)
- [第三方授權](docs/licenses.md)
- [正式部署限制](docs/deployment.md)
- [A2 證據](evidence/A2-review.md)
- [B 候選驗證](evidence/B-page-tools-review.md)
- [C 候選驗證](evidence/C-content-editor-review.md)
- [D 候選驗證](evidence/D-document-tools-review.md)
- [E 整合安全驗收](evidence/E-integration-security-review.md)

Owner 已核准保留原始碼著作權（不另採開放授權）；免費正常使用網站、GitHub 平台權利及第三方套件授權維持不變。詳見 [COPYRIGHT.md](COPYRIGHT.md) 與 [F2 授權決策](docs/F/owner-license-20261228.md)。

- [E8-8 結案與限制](evidence/E8/E-owner-closure-20261228.md)
- [F1 功能基準](docs/F/v1-scope.md)
- [F2 文件草案](docs/F/privacy-and-guide-draft.md)／[授權選擇與 notices](docs/F/third-party-notice-review.md)／[版本紀錄](docs/F/versions-draft.md)
- [F4～F8 發布關卡準備](docs/F/release-gates.md)
