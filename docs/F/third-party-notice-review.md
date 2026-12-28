# F2｜第三方 notices 與專案授權（初審）
基準：0.5.1 鎖定依賴及本機 dist。PDF.js 6.2.108 Apache-2.0（含原始 CMaps、字型、ICC、WASM 個別聲明）；pdf-lib 1.17.1 MIT（含 @pdf-lib/standard-fonts、upng、pako、tslib；pako MIT AND Zlib，鎖定 tslib 1.14.1 0BSD；不推定所有預打包內容的版本）；JSZip 3.10.2 採 MIT 選項，現有依賴完整 LICENSE 文件（inherits ISC 及其他庫個別授權）。完整隨附資料、個別授權照原文；沒有 Fabric 依賴或執行；原 E 證據保留，不改寫其歷史版本。

初審發現：
- pako/LICENSE 是 MIT 文本，另外 11 份 zlib 原始檔有相同 Zlib notice；本分支從鎖定 npm 包逐字擷取至 pako-zlib-notice.txt。正式 dist 應同時保留兩種 notice，避免依賴套件宣告與交付資料不完整；毋須修改上游 minified 程式。
- pdf-lib ESM 本身帶 Microsoft Apache-2.0 notice，另保留原文為 pdf-lib-bundled-apache-notice.txt；Apache 完整文本已隨 PDF.js 提供，正式第三方清單需明確對應、提供單獨副本或穩定連結。不得以鎖定 tslib 0BSD 取代此內嵌聲明。
- 目前網站授權對話框仍有歷史 Fabric 未載入文字；在正式候選更新為已移除及完整授權索引。現階段僅 docs 草案，未變更 dist、網站、版本或選定專案授權。
- 交付前清點每個套件及資源的完整授權、copyright、NOTICE；檢查複製進 dist 並在介面可得，重新建置、固定 SHA-256、必要回歸。此初審非法律意見或完整合規認證。

專案原始碼授權選擇（owner 必須明確核准；本分支不建立 LICENSE 或修改 package license）：
1. 保留原始碼著作權，不另採開放授權。Public repo 仍可依 GitHub 條款檢視及 fork；不能因此推定一般修改、重新散布、商業使用許可。第三方授權獨立保留。
2. MIT：允許使用、修改、分發及商用，使用者須保留授權與著作權聲明，不負擔一般擔保義務。
3. Apache-2.0：較完整的明示專利授權、改動及聲明要求，亦可商用。選擇前可另行審閱條款。

來源： https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository ; https://opensource.org/license/mit ; https://www.apache.org/licenses/LICENSE-2.0 。如選擇其他授權再評估相容性。任何選擇不影響網站作為免費工具的既有規劃；不自行認定 owner 授權。
