# A 階段隱私及威脅模型

- 只從本機 File 物件讀入 bytes；輸入文件、檔名、預覽、處理狀態均不持久化。無後端/API、追蹤、CDN、第三方字型或外部圖片。
- 檔案容量以 100,000,000 bytes 為上限，單檔與合計一致，先驗證總量再讀前 1,024 bytes 的 PDF 標頭。每次最多 50 檔、各 PDF 解析後最多 1,000 頁；瀏覽器渲染畫布最多 8 megapixels、單邊 4096 px、PDF 內個別圖片最多 16 megapixels。這些是開發候選的安全限制，E/F 需複核。無法防禦所有壓縮炸彈或 OS 級記憶體不足。
- 單一有效 PDF.js loading task；換檔或清除先取消渲染、摧毀 task/worker 並等待清理；換頁逐次渲染主畫布及最多五張縮圖。File.arrayBuffer 本身不能中斷，取消後不再使用已失效的結果。
- 不載入 PDF.js viewer 或 scripting sandbox，僅使用 display API。禁止 XFA、停用 annotation rendering，無可執行的 PDF JavaScript、互動式表單、外部連結或附件 UI。這會使包含表單或註解的原始文件在本階段顯示不完整。Hiding annotations is not redaction/sanitization of the source or future output.
- PDF.js 6.2.108 固定，讀取 assets 僅使用本機網站同源相對位置。原始檔名只經 textContent / DOM attribute 顯示，不把文件內容拼接入 HTML、URL 或網路請求。
- 靜態 CSP 禁止外部 script、連線、物件、frame、form action 和 JS eval；允許 WebAssembly、同源 worker 與內建 PDF 資源。meta CSP 不提供 frame-ancestors / worker response CSP 等全部 HTTP 標頭能力。GitHub Pages 的不同專案路徑可能同源；因此不能主張對受污染的同源網站、惡意瀏覽器擴充套件、OS 或惡意主機有完整隔離。發布前 E/F 需評估此限制。
- 清除、離開、重新整理不恢復文件。作業系統暫存/記憶體交換不由網站控制，不保證鑑識級抹除。GitHub Pages 可能記錄連線 IP 等服務資料。開發候選不得使用真實個資文件。
- 未支援需密碼的加密 PDF；簽署 PDF 的功能與簽章驗證不在 A 階段，未進行文件輸出。
- A7/E 安全驗收需測試不可信 PDF、檔案標頭、容量邊界、清除、race、頁面離開、網路私密標記、持久化儲存；連線測試不得使用真實用戶文件。若重大缺陷，正式部署 NO-GO。
