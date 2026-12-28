# Deployment control
Repository: ericyang2001/pdf-toolbox-eric. Default main is initial baseline. A foundation remains in develop/v1-foundation; B work is isolated in develop/v1-page-tools from fixed A head 6e53203cb0931dde268cf3ed2e3d8acf688d9d1c. C content editor is isolated in develop/v1-content-editor from fixed B head 853aa1a398466fa1ab92430729e80cb17eeac7f9. D document tools are isolated in develop/v1-document-tools from fixed C head 1f9b67931b557ae35c80b331eedba47d75c48f1b. Draft review only; no merge to any base or main. No Pages, workflow execution, release, merge, credentials, paid service or external backend is authorized at this stage.
Production candidate: npm ci --ignore-scripts --omit=optional; npm test; npm run build. Only dist is a publishable static artifact. All paths are relative to the site root. The build does not deploy. F7 approves exact artifact, F8 requires explicit operator approval for Pages deployment.
No Actions workflow is installed, so a branch commit cannot trigger a project workflow. No project code is pushed to main.

## E 候選與 F 發布關卡
E 獨立分支 `develop/v1-integration-security` 固定自 D `d88a089a0463801714a8d0baf3519397d67d70a8`；保持 main、A～D、PR 與既有網站不變。
- 預設中性 build 不包含平台標頭檔；`PDF_TOOL_BOX_HEADER_PROFILE=isolated npm run build` 只生成待審核的本機靜態候選 `dist/_headers`。沒有部署命令、GitHub Actions、網路認證或帳戶變更。
- E8：以受控候選在實體裝置測試 Safari（iPhone/iPad）及可用安卓／桌面瀏覽器、檔案選擇、輸出下載／分享、清除、縮放、旋轉與合成檔案容量壓力，記錄實際限制。不可把桌面 WebKit 或行動尺寸模擬當成 iOS 實機。
- E 完成仍需 owner 明確結案；F 另行審核發布候選、可回復性、第三方授權和專案授權選擇、正式隱私告知，並取得明確部署與 main 合併授權。任何測試部署不等同正式發布。

## E7 決策與操作順序（2026-12-27 台灣時間）
已選 GitHub Free 公開原始碼與 Cloudflare Pages Free Direct Upload。歷史 E 報告保留當時狀態。測試 pdf-toolbox-eric-test.pages.dev、正式 pdf-toolbox-eric.pages.dev 均為預定名稱，未保留。不同專案、不同 HTTPS origin。禁止 Git 整合、自動發布、Actions、Deploy Hook、Functions、Worker 後端、其他儲存服務與付款變更。轉 Git 整合須另建專案。

1. E7-3 由 owner 唯讀核對帳戶 Free、Pages 專案數、剩餘用量與候選名稱是否衝突。記錄時間及介面未顯示的欄位。Free 每帳戶 100 個 Pages 專案，每月 500 builds，不能用 builds 直接推算 Direct Upload 剩餘次數。靜態請求免費不限量。控制台拖放限 1,000 檔、單檔 25 MiB。100 MB 本機輸入限制與託管檔案上限分開。
2. E7-5 依 evidence/E7/review.md 重建驗證。先確認可安全傳遞 ZIP 至受控雲端瀏覽器且不公開中間檔。無法傳遞時停止，另議 owner 手動上傳。不要求安裝或建立憑證。檢查依賴風險結論及核准雜湊。
3. E7-6 取得明確授權，涵蓋測試名稱、網址、可能公開、首次 production deployment、單次操作與失敗處置。僅在指定帳戶 Pages Direct Upload 測試專案使用已驗證 ZIP，根目錄直接是 index.html。核對預定名稱及實際網址，若加隨機尾碼、需付款、權限變動、檔案警告、結果不明或設定不符立即停止，記錄狀態，不重試、不刪除。建立與部署若為單一動作，須事前涵蓋兩者。不得建立正式專案。預覽網址亦可能公開，noindex 無法限制存取。
4. E7-7 記錄部署 ID、時間、最終 HTTPS origin、TLS、狀態碼、MIME、快取與標頭。禁止跟隨跨來源重導。先用本機 PIN 驗證線上 /asset-manifest.json，再對 247 個公開列項逐一 GET 比對解碼後 bytes 和 SHA-256（index.html 對應 /）。_headers 為平台指令，另查未暴露內容，注意 SPA fallback 可能回傳首頁。比對 config/isolated-pages.headers 七項政策，檢查 HTML、MJS、Worker、WASM 及一般資產的實際回應、重複標頭及 CSP 衝突。驗證同源 Worker 正常載入、跨源讀取及嵌框被阻擋、無 Service Worker 控制。
5. E7-8 只用合成資料。以乾淨瀏覽器逐項重做 A～E 功能、下載後獨立解析、100,000,000 bytes 邊界及超量、1,001 頁及超大圖片、取消、清除、重載。記錄所有頁面與 Worker 請求，限預期同源靜態 GET，無私密標記、查詢外洩、請求本文、上傳或外連。核對 local/session storage、IndexedDB、Cache Storage、SW。禁止把本機專用 SW 或故障注入測試部署到公網。異常立即停止，不自動重發。E8 另記實機型號、OS、瀏覽器、操作及未驗項。
6. 首次發布無前版可退。事先取得停止公開或靜態維護頁的處置授權，未授權不得自行替換。後續只可選仍保留且成功的 production 版本，preview 不能回滾。F7 核對最終 Git tree、相依 PR、核准檔案，F8 另取 main 整合與正式部署授權。

官方資料 https://developers.cloudflare.com/pages/ 下的 get-started/direct-upload/、platform/limits/、configuration/headers/、configuration/preview-deployments/、functions/pricing/、configuration/rollbacks/。

### E7 相依套件收斂（2026-12-28）
離線驗證移除未使用 Fabric 後，固定靜態檔內容及 ZIP 雜湊均未改變。重建流程仍使用 npm ci --ignore-scripts --omit=optional、固定 epoch 與 isolated profile。完整稽核及驗收見 evidence/E7/fabric-cleanup/。過去安全公告與原有 E 證據保留。線上部署及帳戶方案、額度確認仍為獨立關卡。

### E7 測試專案操作準備（2026-12-28）
Owner 已確認目前為 Free，預定兩個 Pages 專案名稱在帳戶清單內未出現；Pages 專案數低於公開上限。Dashboard 頁面未顯示每月 Build 用量，Direct Upload 不走 Git build；實際名稱是否可保留與平台當下是否接受發布仍待核對。不得把無同名專案視為全球名稱可用證明。

優先使用已登入控制台內的 Pages Direct Upload。現有連接器未提供 Pages ZIP 上傳，若無法由受控雲端瀏覽器安全傳遞該 ZIP，僅在 owner 另行同意下載及手動上傳後使用備用流程。禁止公開暫存 ZIP、增加憑證或改用其他平台。E7-6 需另行明確核准測試專案及公開性，僅一次指定測試部署；正式環境不在範圍。若名稱不符、額度或付款警示、上傳錯誤或結果不明立即停止，不自行重複送出。ZIP 雜湊與 E7 原版相同。

E7-7 在已授權且已部署至指定測試網址後，執行 `python3 scripts/e7_live_verify.py --verify-test-site`。固定 HTTPS 測試 origin、標準 TLS 驗證、GET、拒絕重導、無 Cookie/Authorization、禁止非固定資產路徑、自動驗證本機 manifest、回應 bytes、SHA-256、七項安全標頭、腳本/WASM/HTML/CSS/SVG/JSON MIME、`_headers` 不公開。對指令檔採 404 或逐位元組相符的首頁 fallback 證據，其他情況停止。輸出保留狀態、Content-Type、Cache-Control、Age 供人工審閱。每次遇不符即停止，腳本無部署功能。離線測試 `python3 tests/e7_live_verify_offline.py`，不連線。實際 TLS、CDN、回應及來源隔離需線上另行驗收。

### E7 測試站驗收已完成（2026-12-28）
使用者核准並於控制台完成獨立測試站的單次 Direct Upload 操作（由使用者回報）；實際網址 https://pdf-toolbox-eric-test.pages.dev/，固定部署 Commit c4f336f3313505b5f6e55bd083fa913d62f004d1。公開資產 248/248、指令檔不公開、七項標頭及選定 MIME、實際瀏覽器來源隔離 10/10、線上功能與隱私 227/227 通過。詳見 evidence/E7/hosted-acceptance/review.md。初次 1010 使用官方描述性 UA 修正；代理 CONNECT 逾時停止後以已核對記錄接續。雲端 Chromium TLS 由既有代理 CA 暫存信任庫驗證，未忽略憑證錯誤，實體裝置直接 HTTPS 仍須 E8 驗收。
本次不重新部署、不進行正式環境，不以雲端引擎代替私人電腦/iPhone/iPad/Android。E8 手動僅用合成 PDF，記錄裝置、OS、瀏覽器、URL、安全連線、選檔、翻頁、合併/編輯/轉換/下載/ZIP/清除，容量與裝置限制實際能驗則記錄，未驗須標明。E8 結案需 owner 明確同意。

### E8 版面修正候選 0.5.1（2026-12-28）
在 E7 已驗收分支固定 Commit `99177d72a0583f89c53958d9dddae9d25032ba16` 上另開 `develop/v1-e8-layout`，保留原 E7 與線上 0.5.0。Owner 回報 E8-1 桌面實機全部通過（原線上 0.5.0，非新候選的實機證據）。新版取消首頁簡介，加大選檔區、工具名稱，隱私與安全使用原文有序清單。版本提升為 0.5.1 以區分候選，既有依賴版本、功能、資源限制、標頭不變。

- 建置：`npm ci --ignore-scripts --omit=optional`、`npm test`、`SOURCE_DATE_EPOCH=1798387200 PDF_TOOL_BOX_HEADER_PROFILE=isolated npm run build`，驗證 `python3 scripts/e8_verify.py --zip`（ZIP 路徑 `.tmp/e8-layout-test.zip`，已存在即拒絕覆寫）。不可同時測試與重建 dist。只有 dist 根目錄內容可上傳。
- 驗證：`evidence/E8/layout/review.md` 固定 manifest 與 ZIP SHA-256，原 E7 部署候選繼續維持。只有 owner 另外明確核准現有 `pdf-toolbox-eric-test` 一次更新、公開性及操作範圍後才可 Direct Upload；不得建立其他專案、變更設定、合併 main 或正式發布。若出現方案、上傳或結果異常立即停止，不自行重試或回滾。0.5.0 是既有經驗收的測試環境前一版本，但回滾仍需另外授權。
- 更新完成後才使用 `python3 scripts/e8_live_verify.py --verify-test-site`，固定新 manifest、既有測試 origin 和同一套 GET-only 驗收政策；再重跑實際 hosted 來源隔離、完整功能與版面檢查。桌面實機需在新版重驗核心操作，iPhone/iPad/Android 實機照 E8 計畫進行；不將離線結果當成新版線上或實機通過。正式發布 NO-GO。

### E8 0.5.1 測試站更新驗收（2026-12-28）
Owner 已明確核准既有測試專案單次 Direct Upload 並回報部署，實際固定網址以完整驗證確認為 0.5.1（部署候選 Commit `7fddaf8ee12daaec882bb0bc72dbdd98ac5e6694`）。本輪唯讀驗收 248/248 公開資產、七項標頭、`_headers` 未公開原文、HTTPS/來源隔離 10/10、線上功能 227/227、版面 31/31，合計瀏覽器 268/268；詳見 `evidence/E8/hosted-acceptance/`。為降低連線等待時間，逐檔 verifier 在 121 筆完整紀錄後由 agent 主動中止，離線驗證 prefix 後沿用原有 GET 及政策、最多四個請求一批續驗剩餘 127 筆，重新核對 manifest 一次；本輪無內容差異，未自動重試失敗或部署。實體桌面新版複驗、iPhone/iPad/Android 可用裝置實機測試與 E 階段結案仍待進行。正式發布 NO-GO。

### E8-1、E8-2 0.5.1 實機驗收回報（2026-12-28）
Owner 回報 Windows 11 / Chrome 新版桌面複驗 6/6 PASS，iPhone 16 / iOS 27.3.1 / Safari 實機 12/12 PASS，無額外補充。詳見 `evidence/E8/physical-device/desktop-iphone-owner-report-20261228.md`。這是實際裝置的 owner 回報，非助理代操作；iPhone 100 MB 邊界壓力測試未在實機流程要求或回報，不將容量顯示通過視為該邊界實機通過。提交前只重新核對固定線上 manifest 與七項標頭。iPad、Android 實際可用性及驗收結果仍待確認。正式發布 NO-GO。

### E8-3、E8-4 實機可用性（2026-12-28）
Owner 確認有可用 iPad，安排 E8-3 12 組實機操作並補強橫直向、觸控與圖片／圖形編輯測試；確認沒有可用 Android 裝置，E8-4 明列 NOT TESTED（無可用實機），不偽造 PASS 或以雲端引擎代替。見 `evidence/E8/physical-device/ipad-plan-android-availability-20261228.md`。Android 相容性限制仍需於 E8-7 報告並由 owner 在 E8-8 結案時確認。僅重新核對固定 0.5.1 線上 manifest／七項標頭與 GitHub 固定版本，無程式或部署變更。

### E8-3 iPad 實機回報與 E8-5～E8-7 最終審查（2026-12-28）
Owner 回報 iPad Air / iPadOS 27.3 / Safari 12/12 PASS；桌面 6/6、iPhone 12/12、iPad 12/12，合計實機分類 30/30 PASS，無新增缺陷回報。E8-4 Android 無可用實機，明列未驗收。彙整 E8-5 實機覆蓋、E8-6 既有候選版本回歸結果及 E8-7 最終風險審查，見 `evidence/E8/E8-final-review-20261228.md`；本輪核對固定 ZIP/manifest、線上 manifest 與七項安全標頭，未變更候選或重新部署。E8-8 必須 owner 明確接受未驗項及限制並核准 E 結案，才可進 F；F4/F7/F8 各獨立授權維持。正式發布 NO-GO。

### E8-8 owner 結案授權（2026-12-28）
Owner 明確接受 Android 未實機驗收、iPhone/iPad 未執行實機 100 MB 邊界壓力測試及 E 最終審查限制，核准 E 階段正式結案、進入 F 開發準備。授權原文及固定候選見 `evidence/E8/E-owner-closure-20261228.md`。Android 仍為未驗收，並未轉為 PASS。E 獨立分支與原有證據固定保留，F 另開分支。未授權正式 Pages 專案建立、main 合併、部署或 Actions 等操作；F4、F7、F8 仍各自受控，正式發布 NO-GO。

### F 階段獨立開發準備（2026-12-28）
根據 E8-8 明確授權從 E 結案固定 commit a163d990bf735be7e43e7b98ce61ebe20f692559 另開 F 準備分支。F1 沿用已核准 V1 既有範圍與 0.5.1 版面；F2 草案與第三方授權 notices 初審尚未套用正式網站，專案授權仍待 owner 明確選擇。F3 複核相依套件與新公告、輸出 ZIP 邊界；F4～F8 方案參見 docs/F/release-gates.md。此分支不調整 runtime、建置、0.5.1 部署、既有 E 基準或任何雲端資源，正式候選尚未固定。正式發布 NO-GO。

### F2～F6 離線定稿候選（2026-12-28）
Owner 選方案 A，保留專案原始碼著作權與免費網站使用，第三方授權獨立；F 候選 1.0.0 已做離線建置及回歸（evidence/F/v1-candidate/review-20261228.md）。固定 manifest 4ff914fbf34dbbff3b702d8670b82497701c9c71ab390434fca213b8b70e4f40，ZIP 1c63af28cfe41807338fdc863345574a41cef937900016203d7f19baaef3d04d，重建與 ZIP 復原一致。現有測試站再次唯讀核對仍為 0.5.1。任何更新測試站需要 owner 明確、單次授權；不得建立正式環境、合併 main、部署或執行 Actions。scripts/f_verify.py 為固定離線 pin，scripts/f_live_verify.py 為後續指定 origin GET-only 驗收器，未啟用網路參數。F6 線上更新後才可繼續，F7 正式候選審查及 F8 獨立授權維持；備份、首次失敗止損方案 docs/F/first-deployment-recovery.md。JSZip 公告範圍未進入 V1 的解壓路徑，但套件本身未確認修補，正式審查前必須再次核對。正式發布 NO-GO。

### F6 V1.0.0 測試站線上驗收（2026-12-28）
Owner 已核准並回報固定候選 `348dc1a868d67976468bf87582e75cf9bb701d51` 經既有 Pages 測試專案單次 Direct Upload 完成。本輪僅固定測試 HTTPS origin 唯讀核對，253/253 公開資產與七項標頭、_headers 非公開原文、HTTPS/來源隔離、A–E 功能及 V1 告知/授權版面，合計實際線上瀏覽器 283/283 PASS、0 FAIL。詳 `evidence/F/hosted-acceptance/review-20261228.md` 及逐項證據。固定候選 tree、manifest、ZIP 不變；F 分支僅追加本輪證據與紀錄。E8 0.5.1 實機證據不能直接當成 V1 實機通過，Android 未驗、iPhone/iPad 100 MB 實機邊界未驗，建議 F7 前 owner 新版實機 smoke test。無再次部署、正式專案建立、main 合併或 Actions。F4、F7、F8 獨立授權與 F7/F8 前再核對 JSZip 公告仍維持。正式發布 NO-GO。

### F7 最終發布技術審查（2026-12-28）
Owner 回報 V1.0.0 Windows Chrome、iPhone Safari、iPad Safari 新版簡易實機複驗各 5/5 PASS（合計 15/15，無異常）。F7 已重新驗證固定候選完整程式樹 218/218 遠端 Blob SHA、main 與候選無分叉（ahead 18, behind 0）、重新建置與既存 ZIP/Library ZIP 逐位元組一致、90/90 單元複驗、npm audit 快照 0、測試站 manifest/七標頭。詳 evidence/F/final-review/review-20261228.md。JSZip CVE-2026-152875 仍無已確認修補版本，應用使用 ZIP 生成不使用公告涉及的解壓路徑；待 owner 明確接受剩餘風險或要求新候選，F8 前再複核。原 Android 與手機/平板 100 MB 實機限制未轉為 PASS。正式候選固定 `348dc1a868d67976468bf87582e75cf9bb701d51` / `fd6cf7c3662a6ed033c4643884d3115117690e6e`，F6/F7 純證據分支不作發布目標。建議 F8 經另行明確核准非 force fast-forward main 到固定候選，事前核對 branch protection/Actions/Pages 設定；若需不同方法或權限，停止並另行核准。F4 實際帳戶 Free/名稱/配額及建立授權仍待，建立若與部署綁定則等 F8。未建立正式資源、未合併 main、未部署。F7 待 owner 明確批准，正式發布 NO-GO。

### F7 正式結案及 F4 準備（2026-12-28）
Owner 明確核准候選 Commit `348dc1a868d67976468bf87582e75cf9bb701d51` 及 JSZip 剩餘風險、Android／實機 100 MB 未驗與 F7 報告其他限制，F7 正式結案。見 `evidence/F/final-review/owner-approval-20261228.md`。F4 只做唯讀與離線準備：再次核對 GitHub 9 refs、5 Draft PR、固定 ZIP 和現有 test manifest/七項標頭；Pages Free 官方額度、dashboard Direct Upload、正式 origin 專用 browser harness 離線 22/22 guard 與 local layout 43/43 成功（未請求正式網址）。詳 `evidence/F/formal-preflight/review-20261228.md`。實際 Free 帳戶、Pages 項目／名稱及 main rules/Pages/Actions 設定仍需 owner 唯讀確認。正式建立需 F4 獨立核准；若與部署綁定則待 F8 main 已核准整合及正式部署獨立許可。保留固定候選與全部 A–E，僅證據分支更新。正式發布 NO-GO。

### F4 owner Cloudflare 帳戶確認（2026-12-28）
Owner 回報仍為 Free，PDF Tool Box 只有既有測試專案 pdf-toolbox-eric-test，未建立正式專案；見 `evidence/F/formal-preflight/owner-cloudflare-confirmation-20261228.md`。帳戶總配額與全球正式名稱可用性未因此證實，不做正式網址探測或新專案建立。已重新唯讀核對 GitHub 固定 refs、PR 與候選相依，結果符合；下一步為 GitHub Settings Pages、Branches、Rulesets、Actions 及補充 Webhooks/GitHub Apps 唯讀核對，詳 `evidence/F/formal-preflight/github-settings-checklist-20261228.md`。不調整設定、擴權或關閉任何保護；F4 正式建立及 F8 main/部署仍獨立授權。F7 結案與固定候選不變；正式發布 NO-GO。
