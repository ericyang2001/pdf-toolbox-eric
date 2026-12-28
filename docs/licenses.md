# Third-party licenses
A foundation loads PDF.js 6.2.108 (Apache-2.0) browser legacy build/worker and the required packaged CMaps, fonts, wasm and ICC resources. The build copies the root license and all license files shipped in those resource directories. Their individual notices remain applicable.
- https://github.com/mozilla/pdf.js
- PDF.js candidate bytes pinned in browser-pins.json.
- B integrates the locally bundled pdf-lib 1.17.1 (MIT) ESM and its packaged third-party notices for standard-fonts, upng, pako, and tslib. The build copies their license files and pins the ESM SHA-256.
- Fabric 7.4.0 (MIT) and JSZip 3.10.2 (MIT option) remain pinned but are not bundled or loaded in C. C uses the browser native Canvas API, existing PDF.js and pdf-lib; no additional library or externally loaded font. The local OS/browser font fallback determines rendered glyph appearance; no system font files are redistributed. Their license/notice files must be distributed when integrated.
- Project source license is not selected by the owner; do not infer a license from public visibility.

## D
- JSZip 3.10.2 browser bundle is locally distributed under its MIT license option, used exclusively for creating ZIP files (no uploaded ZIP extraction). The bundle is SHA-256 pinned; build includes JSZip LICENSE.markdown and packaged notices of its dependency closure (pako, lie, immediate, readable-stream, setimmediate, inherits, core-util-is, isarray license text in README, process-nextick-args, safe-buffer, string_decoder, util-deprecate).
- PDF.js and pdf-lib remain pinned as before; Fabric remains unbundled. No new package installs or dependencies. D uses native Canvas and local OS font rendering. The dependency audit snapshot in evidence/D-npm-audit.json (optional packages omitted) reports zero known vulnerabilities at check time, not a proof of complete security.

## E
No dependency version changes or new runtime libraries. A fresh isolated cloud-side npm ci --ignore-scripts --omit=optional succeeded; npm advisory audit returned zero known vulnerabilities at the time of checking. All previously pinned browser assets and license texts retained. Local browser engines and Python tools are not published. The owner has not chosen a license for project source.

## E7 dependency cleanup (2026-12-28)
Fabric was unused and has been removed from the dependency manifest and lockfile on the independent E7 branch. Its optional jsdom/parse5 subtree is removed as well. PDF.js, pdf-lib and JSZip versions, remaining locked packages, browser asset pins, and all shipped license files remain unchanged. The historical C, D and E records describe their original baselines. Source license remains an owner decision.

## F2 定稿（2026-12-28）
Owner 核准方案 A（保留原始碼著作權）；原創專案程式碼見 COPYRIGHT.md、package metadata UNLICENSED，網站可免費普通使用，Public repo 的平台權利與第三方授權不變。詳見 docs/F/owner-license-20261228.md。
- 既有 29 份第三方通知與資源授權保持逐位元組不變；F 建置增加從鎖定 npm 套件逐字擷取的 pako ZLIB-NOTICE.txt、pdf-lib BUNDLED-APACHE-NOTICE.txt 和完整 APACHE-LICENSE.txt。vendor/licenses/NOTICE.txt 為完整路徑索引，網站授權資訊對話框連結以上通知、原授權文本及專案著作權聲明。Fabric 已移除；JSZip 採 MIT 選項，僅建立 ZIP。
- F1～F6 仍維持所有安全限制，F7/F8 另需核准。正式網站尚未發布。
