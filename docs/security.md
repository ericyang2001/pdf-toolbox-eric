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

## B 階段頁面處理
- 來源仍限單檔及合計 100,000,000 bytes、50 檔；工作總頁數最多 1,000，分割最多 50 份，輸出合計亦暫限 100,000,000 bytes。超出時整批拒絕而不返回部分輸出。以上為資源防護候選，並非所有瀏覽器可保證處理 100 MB。
- pdf-lib 於獨立 module Worker 重新建立 PDF；使用 File structured clone，結果以可轉移 ArrayBuffer 傳回。不修改來源檔，不使用後端、外部服務或持久化。可取消 Worker，單次背景任務暫限 120 秒。匯入整批成功才加入工作清單。
- PDF.js 頁面縮圖每次最多八張，同來源逐次處理；輸出以實際產生的 bytes 做預覽而非來源替代畫面。下載是使用者主動觸發的 Blob URL，30 秒後或清除時撤銷；下載的本機副本不由網站管理。
- 重建時移除部分頁面互動／中繼資料鍵，不複製原文件 catalog 的簽章、表單、書籤、附件及 OpenAction。註解、連結和簽章外觀可能消失；不是完整惡意 PDF 淨化、匿名化或永久紅字遮蔽工具。共享資源或原頁面內容可能保留敏感資料，複雜 PDF 相容性與記憶體壓力仍須後續測試。
- 只使用合成 PDF 測試；不得使用病患個資或真正機密檔案驗收。B 階段並未解除 E/F 正式安全測試與發布關卡。

## C 階段內容編輯與輸出
- 單份 PDF 編輯；來源 PDF 與新增 PNG/JPEG 圖片依原 100,000,000 bytes 合計上限。額外資源護欄：單張圖片 10 MB、最多 20 張、單張 16 MP／單邊 8192 px、圖片合計 32 MP。圖片識別先從檔案標頭檢查尺寸，禁止 SVG/GIF 等非支援格式；使用瀏覽器本機 createImageBitmap，不使用遠端 URL 或 HTML。
- 工作區最多 100 個不同編輯頁面、每頁 100 個物件、全份 500 個物件；手繪最多 1000 點／筆；30 步復原。圖片即使在工作中刪除仍可能為復原功能保留於記憶體，清除工作區才立即釋放引用及關閉 ImageBitmap。
- Canvas 原 PDF 與透明物件圖層分開；文字使用本機瀏覽器字型並在輸出後點陣化。文字框溢出時阻擋輸出；原頁內容保留，不聲稱有真正文字改寫、可編輯 PDF 原始物件或永久遮蔽。輸出是全份 PDF，而非單獨註解圖層檔。對原本互動物件的限制沿用 B。
- 每頁透明輸出圖層最多 5 MP、單邊 3000 px、圖層 PNG 合計 60 MB。pdf-lib 新文件中嵌入透明 PNG，原始頁面仍為原本內容（包含文字可搜尋，並非全頁點陣）；透過 PDF.js view 與 pdf-lib MediaBox/CropBox 的交集及角度核對幾何，若不一致即停止輸出。輸出 PDF 暫限 100 MB，背景任務可取消且 worker 120 秒超時。極端裁切、特殊 PDF、圖片解碼、記憶體壓力與本機字型相容性仍需 E/F 驗收。
- A 預覽及 B 輸出可移入 C，移入前釋放原工作區，沒有任何持久化傳輸。清除／回首頁／重新整理／離頁會釋放記憶體引用、worker、canvas 和 Blob URL，無法保證作業系統暫存的鑑識級抹除。本機使用者主動下載的副本由使用者管理。
- C 候選只用合成資料做驗收；不使用機密、病患或真實個資。正式 E/F 安全驗收及實體瀏覽器相容性尚未完成。

## D 階段格式轉換、壓縮、浮水印、頁碼與 ZIP
- PDF 轉圖（PNG/JPEG）一次最多 50 頁，可指定不重疊頁碼範圍；PDF.js 按選取頁依序渲染，只載入本機 File bytes，安全尺寸上限每頁 5 MP 且最長邊 3000 px（畫質選項 1200/1800/2400 px）。像素／PDF.js 安全限制可能導致特殊 PDF 無法完整渲染，必須檢查輸出。
- 圖片轉 PDF 可加入／重排最多 50 張 PNG/JPEG，單張 10 MB、原始 16 MP／8192 px，輸入合計 100 MB。先驗證標頭再逐張解碼；每次僅使用單一 ImageBitmap／Canvas，重編碼至每張 5 MP／3000 px 內。A4 自動直／橫向或依圖片比例滿版；不承諾保留原圖的實體 DPI、ICC 色彩、EXIF、中繼資料。JPEG 重新編碼有失真可能。
- 結構整理沿用 B 重建新的 PDF，保留原頁內容及幾何，但不保留部分互動物件與文件結構；不保證縮小。影像壓縮須明確勾選同意，整頁 JPEG 點陣化（最多 100 頁），保留可見頁尺寸與方向，但原始文字搜尋、選取、無障礙語意、向量細節及原 MediaBox/CropBox/旋轉資訊可能不保留。輸出顯示實際前後檔案大小與減少／增加百分比。原檔不覆蓋。
- 文字或圖片浮水印、頁碼可同時使用，頁碼依選取頁面實際順序自起始值連續編號；最多 100 個加註頁面。保留原始頁面內容及幾何，沿用 C 透明點陣圖層核對、輸出圖層上限 60 MB、5 MP/3000 px 及原互動物件限制。不具備真正內容遮蔽能力；新增浮水印／頁碼非獨立可選文字。浮水印圖片與 PDF 合計 100 MB，單張 10 MB。
- 輸出文件／圖片合計 100 MB；ZIP 最多 50 檔，連封存標頭合計 100 MB。JSZip 只建立封存，無解壓不可信 ZIP 路徑；自動固定 ASCII 檔名、禁止路徑與重複名稱，STORE 模式（不重複壓縮 PDF/JPEG/PNG）。ZIP 及 PDF 背景任務 120 秒超時、可取消；PDF.js 轉圖逐頁執行、可取消，未完成批次不保留部分輸出。未完成 File.arrayBuffer 或 Canvas 解碼可能需等待完成才釋放引用。
- 所有來源、輸出、Blob URL、ZIP 與工作狀態留在使用者瀏覽器的工作階段，無 API、追蹤、外部下載或持久化。用戶主動儲存的本機副本由用戶管理，沒有鑑識級抹除承諾。測試僅合成資料；E/F 仍需完整安全及實體裝置／正式來源隔離驗收。

## E 階段整合與安全驗收
- V0.5.0 啟動先確認 secure context、獨立頂層視窗、無 opener、無控制中或適用範圍的 Service Worker 註冊，再開放檔案輸入。發生 controllerchange 且有控制者時隱藏／停用工具並呼叫各工作區清除流程；不註冊、不解除別站 Service Worker。此為防禦補充，並非對同源惡意程式、遭竄改的主機或瀏覽器之可信邊界。
- PDF.js 非同步載入／渲染各有 120 秒逾時與停止動作；瀏覽器分頁凍結、同步工作、尚未完成的 File.arrayBuffer、getPage、圖像解碼及 OS 記憶體耗盡並非都可強制即時中止。100 MB 是輸入許可上限，不是所有 PDF 或裝置的記憶體可用性保證。
- 合成 4,100×4,100 內嵌 XObject image 證實 PDF.js 可能回傳無繪圖操作的頁面，即使 stopAtErrors:true。PDF 轉圖及影像壓縮前先由獨立本機 pdf-lib worker 掃描所有間接 Image dictionary，不解碼影像流，遇尺寸不明／無效／超過 16 MP 則拒絕整批。這對有問題的圖像資源是保守拒絕（可影響未選頁面），並非完整 PDF 語法或內嵌 inline image 淨化器；仍須核對每頁可見輸出，不可宣稱所有 PDF 皆保真。結構整理並不點陣化，不套用此新點陣輸出護欄。
- `config/isolated-pages.headers` 是可選靜態託管候選。實際 HTTP header CSP 同原 meta 基礎加上 frame-ancestors 'none'；對包括 worker 的靜態回應也加 CSP、nosniff、DENY、no-referrer、CORP/COOP same-origin 及 Permissions-Policy。只有在實際託管環境核對 headers 和 HTTPS 後才可判定正式通過。
- GitHub Pages 預設專案 URL 共用瀏覽器來源：路徑不是同源安全邊界。已選定測試與正式各自獨立的 Cloudflare Pages Free 靜態專案與 pages.dev 來源，採 Direct Upload，實際建立及發布各需另行授權；不動既有 medical 網站、帳戶設定、Workers、D1、Secrets，不建立後端、追蹤、付款或付費網域。靜態託管主機仍可能留存一般網路連線資訊。尚未建立該候選網站，正式發布 NO-GO。
- 本機合成資料驗證不代表原址的 HTTPS 標頭、CDN、瀏覽器擴充、裝置檔案選取器與真正 iOS Safari／Android 行為已驗收；使用真實敏感尤其病患資料驗收被禁止。
