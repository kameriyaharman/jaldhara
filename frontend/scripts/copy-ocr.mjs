// Copies the free OCR engine (Tesseract) + Hindi/English data into public/ocr so the app
// never depends on an outside CDN. Runs automatically before `npm run build` / `npm run dev`.
import { cpSync, mkdirSync, readdirSync } from 'node:fs'
const out = new URL('../public/ocr/', import.meta.url)
const nm = new URL('../node_modules/', import.meta.url)
mkdirSync(out, { recursive: true })
cpSync(new URL('tesseract.js/dist/worker.min.js', nm), new URL('worker.min.js', out))
for (const f of readdirSync(new URL('tesseract.js-core/', nm))) if (/^tesseract-core.*lstm\.wasm\.js$/.test(f)) cpSync(new URL('tesseract.js-core/' + f, nm), new URL(f, out))
for (const l of ['eng', 'hin']) cpSync(new URL(`@tesseract.js-data/${l}/4.0.0_best_int/${l}.traineddata.gz`, nm), new URL(`${l}.traineddata.gz`, out))
console.log('OCR files ready in public/ocr')
