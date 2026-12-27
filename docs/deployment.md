# Deployment control
Repository: ericyang2001/pdf-toolbox-eric. Default main is initial baseline. A foundation remains in develop/v1-foundation; B work is isolated in develop/v1-page-tools from fixed A head 6e53203cb0931dde268cf3ed2e3d8acf688d9d1c. C content editor is isolated in develop/v1-content-editor from fixed B head 853aa1a398466fa1ab92430729e80cb17eeac7f9. D document tools are isolated in develop/v1-document-tools from fixed C head 1f9b67931b557ae35c80b331eedba47d75c48f1b. Draft review only; no merge to any base or main. No Pages, workflow execution, release, merge, credentials, paid service or external backend is authorized at this stage.
Production candidate: npm ci --ignore-scripts --omit=optional; npm test; npm run build. Only dist is a publishable static artifact. All paths are relative to the site root. The build does not deploy. F7 approves exact artifact, F8 requires explicit operator approval for Pages deployment.
No Actions workflow is installed, so a branch commit cannot trigger a project workflow. No project code is pushed to main.

## E 候選與 F 發布關卡
E 獨立分支 `develop/v1-integration-security` 固定自 D `d88a089a0463801714a8d0baf3519397d67d70a8`；保持 main、A～D、PR 與既有網站不變。
- 預設中性 build 不包含平台標頭檔；`PDF_TOOL_BOX_HEADER_PROFILE=isolated npm run build` 只生成待審核的本機靜態候選 `dist/_headers`。沒有部署命令、GitHub Actions、網路認證或帳戶變更。
- GitHub Pages 共用來源不能滿足推薦的隔離設計。建議獨立 Cloudflare Pages Free project，使用平台提供的獨立 pages.dev 來源，不需購買網域。靜態候選遠低於當前 Free 檔案／單檔上限；帳戶實際配額未核對。須確認不需付費、無付費功能、不設定付款資訊、不建立 Workers/Functions/D1 等服務，不得影響 medical。
- E7：owner 選擇託管方案並另行核准獨立測試環境範圍；若未核准則保持 NO-GO。若核准，先核對帳戶方案、隔離名稱、剩餘配額、實際 HTTPS 與全部 header，且只用合成資料。Cloudflare 解析 _headers 而不公開它，正式 manifest 驗收時須區分部署指令檔與公開資產。
- E8：以受控候選在實體裝置測試 Safari（iPhone/iPad）及可用安卓／桌面瀏覽器、檔案選擇、輸出下載／分享、清除、縮放、旋轉與合成檔案容量壓力，記錄實際限制。不可把桌面 WebKit 或行動尺寸模擬當成 iOS 實機。
- E 完成仍需 owner 明確結案；F 另行審核發布候選、可回復性、第三方授權和專案授權選擇、正式隱私告知，並取得明確部署與 main 合併授權。任何測試部署不等同正式發布。
