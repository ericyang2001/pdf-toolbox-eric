# F5 — 首次正式部署與復原控制（離線準備）
日期 2026-12-28 Asia/Taipei。正式發布 NO-GO。正式專案仍不得建立；此計畫不授權任何操作。

## 固定候選及備份
- 建置 V1.0.0，Node 24.24.0 / npm 11.21.3，依賴 lock 固定，SOURCE_DATE_EPOCH=1798462800、PDF_TOOL_BOX_HEADER_PROFILE=isolated。只發布 dist 根目錄，254 檔、6,238,154 bytes、最大 1,312,452 bytes，_headers 為平台指令。
- Manifest SHA-256 4ff914fbf34dbbff3b702d8670b82497701c9c71ab390434fca213b8b70e4f40；ZIP SHA-256 1c63af28cfe41807338fdc863345574a41cef937900016203d7f19baaef3d04d，2,980,569 bytes。scripts/f_verify.py 離線確認精確 pin、檔案集合與相同 bytes。分開工作目錄 fresh npm ci/build 兩份 ZIP 逐 byte 相同；ZIP 復原至獨立空目錄並重新核對全部 254 檔。Git 來源與 build pins 是可重建的持久化基準；單獨保存已驗證 ZIP，兩次暫存重建不宣稱為兩處持久獨立備份。
- F7/F8 實際使用前重新核對 ZIP 及 commit/tree；不得把舊 E8 ZIP 誤當候選。若候選變更重新驗收及 owner 審查。將同一經核准的 ZIP 用於 test 和正式（各需要獨立許可），不得臨時重新編譯出不同字節。
- 現行 test 部署 0.5.1，ZIP 與 manifest 另有 E8 保存記錄。test 出現問題且 owner 確認後，才能透過現有成功且保留的 0.5.1 production deployment 回滾；實際可回滾狀態須控制台先核對。

## 若正式首次部署失敗
首次沒有先前正式成功版本可供 Pages 回滾。禁止自動重試、刪除專案、部署其他 tar/ZIP、改 Worker、帳戶方案、存取控制、其他資源。逐項記錄 deployment ID、HTTPS URL、發布時間、失敗狀態、響應 headers/manifest mismatch、可能已公開的 preview alias。保留證據並通知 owner；若結果不明只做已授權的唯讀確認。
- 若未成功公開，停止；不自動重送。
- 若部分或錯誤內容已公開，先與 owner 確認安全停止／維護頁方案。docs/F/maintenance-page.html 是離線最小 HTML 草稿，無選檔/腳本/後端/表單；另行審查將現有 isolated headers 用於最小靜態維護候選。維護更新須另取得明确授權、核對目標、雜湊及範圍；不承諾可消除既有部署 URL、緩存或副本。必要時由 owner 另行同意在 Pages 控制台採取明確止損操作；保留原有候選。
- 後續正式版本才可能回滾至已成功且尚未刪除的 production deployment，preview 不是回滾目標；核對當下可用性，另行核准實際 rollback。官方 https://developers.cloudflare.com/pages/configuration/rollbacks/ 。
- F4 正式帳戶方案與實際配額／名稱 availability 待核對；若 Dashboard 的 Create project 和首次部署不能分開，保持 NO-GO 直到 F7 核准及 F8 另行涵蓋 F4/F8 的明確許可。不得因介面要求提前部署。
