# PDF Tool Box

免費、綠白風格的純前端 PDF 工具箱。網站製作者：Eric Yang。

**目前為 V1.0 B 階段開發候選（0.2.0），尚未部署。** 目前功能：本機 PDF 預覽、縮放及翻頁、100 MB 單檔／合計限制、PDF 合併、分割、擷取、刪頁、重排、旋轉、複製頁面、插入其他 PDF／A4 空白頁、實際輸出預覽及下載。Word、OCR、管理員延至 V2。

## 開發／測試（雲端開發環境）

```sh
npm ci --ignore-scripts --omit=optional
npm test
npm run build
# 預先備妥 Playwright / PyMuPDF / 測試用 Chromium 後：
CHROMIUM_BIN=/path/to/chromium python3 tests/browser_test.py
CHROMIUM_BIN=/path/to/chromium python3 tests/page_browser_test.py
python3 -m http.server 8000 --directory dist
```

不需後端服務或使用者帳號。建置檔位於 dist，不把 node_modules 發布。部署為後續 F 階段、須另行取得授權。使用者不需安裝上述開發工具。

- [安全架構與限制](docs/security.md)
- [第三方授權](docs/licenses.md)
- [正式部署限制](docs/deployment.md)
- [A2 證據](evidence/A2-review.md)
- [B 候選驗證](evidence/B-page-tools-review.md)

專案原始程式授權尚未指定；第三方套件遵循各自授權。
