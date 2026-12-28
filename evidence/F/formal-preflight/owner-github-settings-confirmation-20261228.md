# F4｜GitHub 設定結案證據與正式建立授權準備 — 2026-12-28 Asia/Taipei

本次 owner 確認 G01 Branch None、G02 無分支保護、G03 無 Rulesets、G04 Allow all actions and reusable workflows、G05 無工作流程、G06 無 Webhooks、G07 安裝 ChatGPT Codex Connector / Google AI Studio / Netlify，未修改設定。後續 owner 回報「無專案連結」（Netlify）、「Google AI Studio 未連結本專案」。G01–G07 7/7 符合預期，以 owner 唯讀回報為據而非 assistant 直接獨立登入帳戶，並非保證第三方權限或未來無自動部署。未變更任何 App、OAuth、權限、Secrets、GitHub 設定。原始截圖不發布於 public repository。僅 PDF Tool Box 範圍，不操作其他網站或資源。Google AI Studio 與 Netlify 帳戶關聯已由 owner 回報無，解除前輪「暫停證據分支寫入」關卡。

## 唯讀重新核對

- 固定 9 refs + candidate SHA 10/10 matching；PR #1–#5 open Draft unmerged 5/5，head/base SHA 一致。Candidate and previous evidence head push/pull_request each 0 runs。main→candidate ahead 18/behind 0, merge base main, 218 changed paths; no workflow delta. Prior full pinned tree/blob 218/218 preserved; this round does not claim fresh full source tree blob scan.
- Candidate fixed 348dc1a868d67976468bf87582e75cf9bb701d51; tree fd6cf7c3662a6ed033c4643884d3115117690e6e (previous F7 evidence). Main 428271475dde7f568793e6d309597c19f8cc1228; evidence parent 8a6595fa21fcb2e476fa79f9d2c7aa4fe92e0fbc. Only evidence additions on independent develop/v1-release-preparation, not runtime/candidate.
- ZIP hash, manifest hash, CRC, manifest-listed 253/253 and all 254 file paths confirmed locally using existing fixed ZIP previously verified against Library copy. Candidate static ZIP 2,980,569 bytes, extracted 6,238,154 bytes; largest 1,312,452 bytes. No backend Functions, Worker entry, source/test/evidence paths, or dependency workspace in ZIP. See accompanying JSON.
- Retain F6 offline 361/361, hosted 283/283, public assets 253/253, owner V1.0.0 15/15; F4 offline guard 22/22 and local layout 43/43 (prior results, not newly executed or counted again). Accepted limitations and JSZip advisory remain F7 acceptance; fresh security check before F8.

## F4 creation readiness / actual gate

Owner confirmed Cloudflare Free and only existing PDF Tool Box project pdf-toolbox-eric-test. No formal project; account-wide remaining quota and globally available exact name not independently confirmed. Expected formal project pdf-toolbox-eric (https://pdf-toolbox-eric.pages.dev/), not queried or created. Separate project/origin; no Git integration, no Workers, no Functions, no paid domain, data backend, payment info or token. Current dashboard Direct Upload docs support ZIP and limit 1000 files/25 MiB each; Pages Free 20,000 files/site, 100 projects/account subject to safeguards. Candidate fits upload limits. Actual dashboard availability and precise hostname evaluated only in authorized operation. Official docs currently recommend Workers Static Assets for new sites but owner-selected Pages Direct Upload remains documented. If only Worker or paid method shown, stop. No alternative creation.

Owner must separately explicitly authorize F4 project creation only. If dashboard allows genuinely separate no-upload/no-deployment Pages creation, perform exactly one create for exact name on Free after reconfirmation; verify no deployment/auto integration. If the dashboard couples creation and first deployment or name is adjusted, do not submit/upload; defer until F8 separate authorization and verified candidate main. Do not create placeholder deployment, issue credentials, or switch to CLI/Workers. Dashboard previously used by owner; no need to install software, and no new authorization/token. Actual account resource creation remains pending, not F4 closed.

## F8 (not authorized)

Reconfirm refs, rules/automation and advisories, current tested candidate/ZIP hash, plan/actual resource name. Non-force fast-forward of main directly to exact candidate using expected original head, NOT evidence branch, only after explicit F8 main permission; never bypass protection, never sequentially merge draft PR stack/squash/rebase. GitHub may automatically mark PR(s) as merged by ancestry; preserve original branches and PRs and do not manually modify. Verify exact remote main SHA/tree and original 218 blob pins, no unexpected Actions or resource changes; any mismatch STOP. After explicit F8 deployment permission AND F4 creation permission, exactly one production deployment fixed ZIP via correct Pages Direct Upload dashboard flow. Creation/deployment coupled → only after both authorizations and exact main verified. No further deployment retries on uncertainty. First release has no previous successful prod rollback target; stop, preserve evidence and ask owner, no automatic maintenance deployment. Only after observed success, run exact production URL HTTPS/headers/manifest/253 public assets/worker/isolation and synthetic browser acceptance, owner real-device smoke as applicable. User approval needed for final closure.

Sources (rechecked public official docs 2026-12-28):
- https://developers.cloudflare.com/pages/get-started/direct-upload/
- https://developers.cloudflare.com/pages/platform/limits/
- https://developers.cloudflare.com/pages/configuration/rollbacks/
- https://docs.netlify.com/build/git-workflows/repo-permissions-linking/
- https://docs.github.com/en/apps/using-github-apps/reviewing-and-modifying-installed-github-apps

F4 preparation now ready for creation-authorization review; actual creation and F8 remain pending. F7 already closed. F6/8 = 75%, overall 97.5% by original weights. **Production NO-GO.**
