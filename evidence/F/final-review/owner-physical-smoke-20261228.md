# V1.0.0 owner 實體裝置複驗（2026-12-28 Asia/Taipei）
適用固定測試候選：348dc1a868d67976468bf87582e75cf9bb701d51 / tree fd6cf7c3662a6ed033c4643884d3115117690e6e；測試站 https://pdf-toolbox-eric-test.pages.dev/ 。此為 owner 回報而非助理代操作；本輪未收到新的裝置型號/OS 版本，原 E8 型號/版本只代表舊版實機證據。

Owner 原文：
> Windows Chrome：5/5 PASS，iPhone Safari：5/5 PASS，iPad Safari：5/5 PASS，無異常。請保存實機驗收證據並繼續完成 F7 最終發布審查，直到需要我另外授權為止，維持所有既有安全限制及正式發布 NO-GO。

| 已安排複驗項目 | Windows Chrome | iPhone Safari | iPad Safari |
|---|---|---|---|
| 01 V1.0.0 版本顯示 | PASS | PASS | PASS |
| 02 隱私政策及使用說明 | PASS | PASS | PASS |
| 03 合成 PDF 選取及預覽 | PASS | PASS | PASS |
| 04 合併及下載 | PASS | PASS | PASS |
| 05 清除及 reload 空白工作區 | PASS | PASS | PASS |
| 合計 | 5/5 | 5/5 | 5/5 |

Owner 回報合計 15/15 PASS、無異常，不將這五項 smoke test 擴張成新版本全部 E8 實機測試。Android 實機無可用裝置，未驗；iPhone/iPad 實機 100 MB 邊界壓力測試未驗；E8 結案前 owner 已接受相關限制，不能視為 PASS。既有 0.5.1 E8 30/30 PASS 獨立保留。本次授權僅保存證據及 F7 技術審查，不是 F7 最終 owner 核准、F4 正式建立、F8 main 整合或正式部署授權。
