# F8-8｜PDF Tool Box V1.0.0 正式結案 — 2026-12-28（Asia/Taipei）

Owner 本輪明確授權原文：

> 我明確同意 F8-8，接受 PDF Tool Box V1.0.0 最終正式發布報告、全部驗收結果及既有剩餘風險與限制。同意 A～F 全部開發階段正式結案，請保存最終結案證據，維持所有既有安全限制，不執行額外部署、程式修改或雲端資源異動。

**決議：A～F 全部階段、F8-1～F8-8 全部開發及授權關卡完成；V1.0.0 正式結案。** 不將 Android 未實機驗收或 iPhone/iPad 未執行實機 100 MB 壓力測試標記為 PASS；此為 owner 接受範圍限制後的結案。未授權任何追加部署、程式修改、PR 合併、GitHub Actions、Release/Tag、憑證或雲端資源異動。僅在既有獨立 release-preparation 分支附加結案證據，不改核准候選或 main。
 
## 最終固定識別
- 網站：PDF Tool Box，製作者 Eric Yang，正式 V1.0.0。
- 正式網址：https://pdf-toolbox-eric.pages.dev/ ；獨立測試：https://pdf-toolbox-eric-test.pages.dev/ 。
- GitHub Public Repository：ericyang2001/pdf-toolbox-eric；正式架構 GitHub Free＋Cloudflare Pages Free＋Direct Upload，NT$0 額外固定費用目標。Free 與專案狀態依此前 owner 確認，未再次登入查帳務。
- main = approved candidate Commit 348dc1a868d67976468bf87582e75cf9bb701d51；Git Tree fd6cf7c3662a6ed033c4643884d3115117690e6e。
- ZIP PDF-Tool-Box-V1.0.0-candidate.zip SHA-256 1c63af28cfe41807338fdc863345574a41cef937900016203d7f19baaef3d04d，manifest SHA-256 4ff914fbf34dbbff3b702d8670b82497701c9c71ab390434fca213b8b70e4f40。既有 ZIP 於本輪重新雜湊一致；未產生新建置。
- 前次正式驗收證據 Commit b62ea15e63364debab216cd169806075d3c1746b；最終發布報告及實機證據 Commit ee96a2574367fa32f34eaa795d80216a12104611。報告：evidence/F/final-release/final-release-report-20261228.md。保留所有 A～E 原始基準及 F 階段歷史紀錄。
- Owner 已確認一次正式 Production upload 254/254、無異常；F8-5 實際線上驗收 253/253 public assets SHA-256、7/7 headers、283/283 browser PASS；F8-6 owner 實機三環境 15/15 PASS。F6 offline 361/361、test hosted 283/283、test physical 15/15。各測試範圍分開，不加總為獨立測試數量。本次為歷史證據重核，不重新請求正式站、不重新執行全功能測試、不查帳戶或部署 ID。
- F8-8 結案前重新核對固定 refs 9/9，PR 5/5，前次正式驗收/最終發布報告 18/18 遠端 Git Blob SHA，指定 candidate 和報告 commit 的 push/pull_request run 0。PR #1 仍為之前 main fast-forward 導致平台自動 closed/merged；#2–5 open Draft unmerged，不額外處置，完整候選已整合 main。見 github-readonly-closure-preflight.json。

## 保留限制與後續維護
接受 F7/F8 最終報告之限制，包括 JSZip 既知公告與輸出-only 使用範圍剩餘風險、Android 未實機測試、iPhone/iPad 未實機 100 MB 壓力測試、複雜/畸形 PDF 與裝置記憶體及逾時限制、不能保證普遍安全及隱私或永久遮蔽、Cloudflare 通常連線資訊處理、來源/測試環境公開性。npm audit 原快照顯示零項已知漏洞，不代表不存在資安漏洞。本機處理測試僅合成資料。任何後續修改需獨立分支、固定候選、必要回歸、安全/依賴審查、owner 另行核准測試部署、main 與正式部署；不擅自實行 rollback、維護頁、刪除或其他資源變更。V2 待另案規劃，不在本次結案內。

## 進度結算
沿用既有核准階段權重 A～D 合計 70%、E 20%、F 10%。A、B、C、D、E、F 各 100%；F8 8/8 完成；整體 100%。正式發布已完成且 owner 結案；任何新部署或改動仍為 NO-GO 除非另有清楚授權。
