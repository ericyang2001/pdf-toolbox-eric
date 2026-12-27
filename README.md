# PDF Tool Box

免費、綠白風格的純前端 PDF 工具箱。網站製作者：Eric Yang。

**目前為 V1.0 E 階段整合與安全驗收候選（0.5.0），尚未部署。** 目前功能：本機 PDF 預覽、縮放及翻頁、100 MB 單檔／合計限制、PDF 合併、分割、擷取、刪頁、重排、旋轉、複製頁面、插入其他 PDF／A4 空白頁、實際輸出預覽及下載。C 另提供新增文字（含繁體中文本機字型）、PNG/JPEG 圖片、螢光筆、手繪、矩形、橢圓、物件移動／縮放／順序／刪除、復原及重做，並可從 A 預覽或 B 輸出進入編輯。新增內容以透明圖層嵌入，原有文字不被改寫。D 新增 PDF 轉 PNG／JPEG、圖片轉 PDF、結構整理與明確選擇的影像壓縮、文字／圖片浮水印、頁碼、轉換與分割結果 ZIP 打包。E 新增安全啟動檢查、PDF 非同步解析／渲染逾時、內嵌大型圖片的點陣輸出防護與隔離來源安全標頭候選。Word、OCR、管理員延至 V2。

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

不需後端服務或使用者帳號。建置檔位於 dist，不把 node_modules 發布。部署為後續 F 階段、須另行取得授權。使用者不需安裝上述開發工具。

- [安全架構與限制](docs/security.md)
- [第三方授權](docs/licenses.md)
- [正式部署限制](docs/deployment.md)
- [A2 證據](evidence/A2-review.md)
- [B 候選驗證](evidence/B-page-tools-review.md)
- [C 候選驗證](evidence/C-content-editor-review.md)
- [D 候選驗證](evidence/D-document-tools-review.md)
- [E 整合安全驗收](evidence/E-integration-security-review.md)

專案原始程式授權尚未指定；第三方套件遵循各自授權。
