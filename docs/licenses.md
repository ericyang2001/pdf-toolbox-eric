# Third-party licenses
A foundation loads PDF.js 6.2.108 (Apache-2.0) browser legacy build/worker and the required packaged CMaps, fonts, wasm and ICC resources. The build copies the root license and all license files shipped in those resource directories. Their individual notices remain applicable.
- https://github.com/mozilla/pdf.js
- PDF.js candidate bytes pinned in browser-pins.json.
- B integrates the locally bundled pdf-lib 1.17.1 (MIT) ESM and its packaged third-party notices for standard-fonts, upng, pako, and tslib. The build copies their license files and pins the ESM SHA-256.
- Fabric 7.4.0 (MIT) and JSZip 3.10.2 (MIT option) remain pinned but are not bundled or loaded in C. C uses the browser native Canvas API, existing PDF.js and pdf-lib; no additional library or externally loaded font. The local OS/browser font fallback determines rendered glyph appearance; no system font files are redistributed. Their license/notice files must be distributed when integrated.
- Project source license is not selected by the owner; do not infer a license from public visibility.
