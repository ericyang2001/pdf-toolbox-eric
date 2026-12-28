# F4｜正式 Cloudflare Pages 環境建立驗收 — 2026-12-28 Asia/Taipei

## 授權範圍與實際結果

Owner 明確核准 F4 僅建立獨立 Cloudflare Pages Free 專案 pdf-toolbox-eric；未授權 main 整合、正式部署或其他資源。若建立與部署不可分離則停止。Owner 選擇自行在原帳戶控制台操作；雲端瀏覽器登入曾出現驗證提示，未自動重試、未取得帳號憑證或建立 Token/OAuth。既有 owner 回報 Cloudflare Free，預期零額外固定費用，不代表已獨立核對帳戶全域剩餘額度。先前 G01–G07 owner 唯讀確認保存於 owner-github-settings-confirmation-20261228.md，原應用及第三方服務未作任何權限變更。

Owner 截圖顯示 Pages「Deploy a site by uploading your project」流程，已選定項目 pdf-toolbox-eric，預期提供 pdf-toolbox-eric.pages.dev，Upload project assets 尚空白。未將 owner 截圖發布於 public repository。Owner 隨後回報：

> 確認 pdf-toolbox-eric 已出現在 Workers & Pages 清單，尚無部署紀錄，測試專案仍存在。請繼續 F4 驗收及證據保存，維持正式發布 NO-GO。

認列為 owner 於實際 Cloudflare 帳戶核對的證據，而非 assistant 獨立登入實際控制台。上述流程與回報指向正式 Pages Direct Upload 專案建立成功且無部署紀錄，原 test 專案仍存在；正式預計 URL 不代表已可連線，此輪未請求 production URL，不能認列正式 HTTPS、headers、獨立 origin 實測、實際資產、瀏覽器功能及正式部署。無法獨立核對後台全部設定、帳戶總項目/剩餘配額或所有外部自動化，但沒有新異動/付費要求的回報。實際首次部署前須再次確認 Free、特定正式空專案、測試專案、無 Git 整合、無 Functions/後端/Deploy Hooks、新的授權及未新增自動化。

## 固定候選及驗收重新核對

- Remote 9 個 refs 及固定 candidate SHA 全部 match；PR1–5 5/5 open Draft unmerged 且 head/base 未變。固定 candidate 348dc1a868d67976468bf87582e75cf9bb701d51（F7 candidate tree fd6cf7c3662a6ed033c4643884d3115117690e6e）；main 428271475dde7f568793e6d309597c19f8cc1228；main→candidate ahead 18, behind 0, 218 changed paths, merge base main, no workflow delta. F4 證據 parent 0f00add403778f709ad08b99121f3c14ed7d51fa。Candidate 及 parent push/pull_request Actions 皆 0（唯讀觀察；並非未來自動化保證）。只在 develop/v1-release-preparation 增加 evidence，不改固定 candidate 或 A–E 基準、PR 或 main。
- 既有固定 ZIP 檔案重新核對 SHA-256 1c63af28cfe41807338fdc863345574a41cef937900016203d7f19baaef3d04d；manifest SHA-256 4ff914fbf34dbbff3b702d8670b82497701c9c71ab390434fca213b8b70e4f40；ZIP CRC / 254 paths / 253 manifest-listed entries 全部 PASS。壓縮 2,980,569 bytes、解壓 6,238,154 bytes、最大 1,312,452 bytes，未發現 backend/test/source workspace paths。不得把 evidence branch 當成可發布版本。
- 保留 F6 固定候選離線 361/361、測試站 283/283、公開資產 253/253、實機 15/15 owner reports、F4 production-only 離線 guard 22/22、layout 43/43（先前結果，不重複認列為新測試或正式 origin 驗收）。JSZip 已知公告剩餘風險、Android 未實機驗收、iPhone/iPad 未作 100 MB 實機邊界壓力測試及 F7 其他限制依 owner 已核准，不放寬。
- 詳見 github-readonly-f4-acceptance-20261228.json。此為提交前驗收證據；遠端證據提交後另核對 SHA/tree/paths/ref/runs。

## F4 結論

Owner 已獲准建立且回報正式專案存在、零部署紀錄、既有 test 保留。F4 建立及驗收準備可認列完成（owner account report basis），F8 未授權。F 7/8 = 87.5%，A–E 各 100%，整體 98.75%（沿原權重與等權細項計量）。**正式發布 NO-GO**；已建立空 Pages 專案不等於 V1 正式網站已上線。

## F8 受控發布前門檻（未授權）

1. 重新核實設定/帳戶狀態、最新依賴公告、安全限制、測試結果、原始候選 tree / 218 blobs、固定 ZIP/manifest，依具體 F8 操作授權確認。任何新 advisory、版本、規則、帳戶計畫或資源異動須先停止分析；不得自行升級或改版。
2. 另獲明確 F8 main 整合授權：由固定 main 以 expected old SHA + 非 force fast-forward 精確指向候選 348dc1a...，不合併 evidence branch、不逐一 Merge/Squash/Rebase 原 Draft PR，保持所有分支及證據；GitHub 可能因祖先關係自動反映 PR 合併狀態。若不允許 fast-forward 或 main 有分歧，STOP；無 bypass、無強制更新、無 auto retry。
3. 整合後讀回 exact main SHA/tree/full 218 pin，確認無不預期 action/deploy；等明確單次正式部署授權。Owner 使用已驗證的原 ZIP，對**既有正式專案** pdf-toolbox-eric 做一次 Direct Upload，production deployment（非 preview），不重建專案、不 Git integration、不改測試站。選錯 target、帳戶、費用、檔案、失敗或不確定時 STOP；首次無舊正式版本可 rollback，不自動部署 maintenance/rollback。
4. 僅在 owner 確認成功後針對 exact HTTPS production origin 進行固定 build manifest、253 公開資產、_headers 特殊處理、7 policies、MIME、worker、隔離及合成文件完整功能回歸，與 prior production-only harness 依 F4 preflight；需 owner 正式網址實機確認及 V1 結案確認。No Release/Tag/Actions or extra cloud resources currently authorized.

