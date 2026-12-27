# PDF Tool Box

免費、綠白風格的純前端 PDF 工具箱。網站製作者：Eric Yang。

**目前僅為 V1.0 A 階段開發候選（0.1.0），尚未部署。** 目前功能：本機檔案選取、PDF 預覽、逐頁縮圖、切頁、縮放、旋轉預覽、100 MB 單檔／合計限制及清除。頁面管理、編輯、轉換等將於 B～D 接入；Word、OCR、管理員延至 V2。

## 開發／測試（雲端開發環境）

```sh
npm ci --ignore-scripts --omit=optional
npm test
npm run build
python3 -m http.server 8000 --directory dist
```

不需後端服務或使用者帳號。建置檔位於 dist，不把 node_modules 發布。部署為後續 F 階段、須另行取得授權。使用者不需安裝上述開發工具。

- [安全架構與限制](docs/security.md)
- [第三方授權](docs/licenses.md)
- [正式部署限制](docs/deployment.md)
- [A2 證據](evidence/A2-review.md)

專案原始程式授權尚未指定；第三方套件遵循各自授權。
