# F4/F8 GitHub 設定唯讀核對 — 2026-12-28 Asia/Taipei
僅核對 ericyang2001/pdf-toolbox-eric，不查看/修改醫學加油站或其他 repo。請 owner 回報畫面現況，可貼局部截圖；不要點 Save、Enable、Disable、Add、Delete、Run、Merge、Configure、Install 或改動選項。不要提供 Secret、Token、Webhook URL、完整帳戶識別資訊。若項目未顯示/無權限，回報「找不到/未能核對」。任何不符合預期狀態先停止，不調整設定。

1. GitHub Pages: https://github.com/ericyang2001/pdf-toolbox-eric/settings/pages ，Settings -> Pages -> Build and deployment。回報 Source 與 Branch；預期沒有啟用發布，例如 Deploy from a branch / Branch None，或顯示尚未設定。若 Source 是 GitHub Actions、Branch 為 main 或其他分支／顯示已發布，回報現況，不能自動判定為 disabled，不能按 Save/Unpublish 或自行取消。
2. Branches: https://github.com/ericyang2001/pdf-toolbox-eric/settings/branches ，Settings -> Branches，Branch protection rules。回報 No branch protection rules 或已有適用 main（含 wildcard）的規則及是否要求 PR、reviews、status checks 或限制 push；不移除/停用保護，不 bypass。若有規則或不確定適用性，截圖列表與相關非敏感規則內容供另行評估。
3. Rulesets: Settings -> Rules/Rulesets，https://github.com/ericyang2001/pdf-toolbox-eric/settings/rules 。回報 No rulesets 或所有適用 main/default branch/all branches 的 active/evaluate/disabled、目標及限制；若有需 PR/狀態或 restrict updates，先保留，F8 重新規劃。也可用 repository branch selector -> View all branches -> main rules icon（唯讀）。不要新增 Ruleset 或變更 bypass 權限。
4. Actions Settings: https://github.com/ericyang2001/pdf-toolbox-eric/settings/actions ，Actions -> General -> Actions permissions。回報目前選中的 Allow all/限制允許/Disable actions 等原文字。已啟用本身不代表已有工作流程，不要修改或 Save；確認未擅自執行任何 Actions。Workflow permissions 不需變更、不需查看 Secrets。
5. Actions tab: https://github.com/ericyang2001/pdf-toolbox-eric/actions 。確認無已設定的 workflows/current queued/running，或只顯示 Get started / Choose a workflow；若有工作流程/Run，回報名稱與狀態，不點 Configure/Set up/Run workflow/Rerun。之前 main→candidate tree 無 .github/workflows；各固定 candidate/evidence push/pull_request 0，不等於已證明 repo 設定無自動觸發。
6. Webhooks（補充自動發布檢查）： https://github.com/ericyang2001/pdf-toolbox-eric/settings/hooks ，Settings -> Webhooks。預期無 repository webhooks；若有，僅回報數量及是否可能由 push/deployment 觸發，不回報 URL、secret、payload 或 delivery 內容；不修改既有 webhooks。
7. GitHub Apps（補充整合）：Settings -> Integrations -> GitHub Apps。只回報是否有 Cloudflare Pages 或其他部署服務可存取此 repo；若有 app 但用途不明只回報名稱，不進 Configure、不更改 app 安裝權限，不取消任何 account-wide 整合（可能影響其他 repo）。ChatGPT/Codex 連接器存在不等於自動部署；Cloudflare GitHub App 可存取 repo 不等於已連結 Pages project，若有須再核實，不能直接判定。
官方參考：
https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/managing-a-branch-protection-rule
https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/managing-rulesets-for-a-repository
https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository
https://docs.github.com/en/webhooks/using-webhooks/creating-webhooks
https://docs.github.com/en/apps/using-github-apps/reviewing-and-modifying-installed-github-apps

Owner 回報後才能評估是否可依 F7 預案安全非 force fast-forward main（不 bypass 規則）。實際 F4 正式專案建立及 F8 main/正式部署皆要另行明確核准。若 Pages dashboard 將建立與首次部署綁定，等雙重授權且 main exact candidate 才操作。Production NO-GO。
