// Turns OCR text of a bill (Hindi / English / Hinglish, printed or handwritten) into entry fields.
// Heuristic: works best on clear "item  qty  rate  amount" rows. Everything stays editable after.

const DEV = '०१२३४५६७८९'
const toAscii = (s) => s.replace(/[०-९]/g, (d) => String(DEV.indexOf(d)))

const KW_TOTAL = /(grand\s*total|total|net\s*amount|कुल|टोटल|योग|जोड़|जोड)/i
const KW_PAID = /(jama|जमा|advance|एडवांस|paid|received|नगद|नकद|cash\s*recd|प्राप्त)/i
const KW_SKIP = /(gstin|gst\s*no|mobile|mob\.?|phone|ph\.?|फोन|मो\.?|date|दिनांक|तारीख|bill\s*no|invoice|बिल\s*(नं|क्र)|address|पता|signature|हस्ताक्षर|thank|धन्यवाद|balance|बाकी|बकाया|udhar|उधार|cgst|sgst|igst|round|discount|छूट)/i
const UNIT = /(?:^|[^A-Za-z\u0900-\u097F])(ft|feet|fit|फीट|फुट|mtr|meter|metre|m|मीटर|pc|pcs|piece|nos|no|नग|kg|किलो|set|सेट|ltr|litre|लीटर|box|bag|bundle|roll|coil)(?![A-Za-z\u0900-\u097F])/i
const UNIT_MAP = { feet: 'ft', fit: 'ft', 'फीट': 'ft', 'फुट': 'ft', mtr: 'm', meter: 'm', metre: 'm', 'मीटर': 'm', pcs: 'pc', piece: 'pc', nos: 'pc', no: 'pc', 'नग': 'pc', 'किलो': 'kg', 'सेट': 'set', litre: 'ltr', 'लीटर': 'ltr' }
const NUM = /\d+(?:[.,]\d+)*/g

const toNum = (s) => {
  const t = String(s).replace(/,(?=\d{2,3}(\D|$))/g, '').replace(/,/g, '.')
  return Number(t) || 0
}
const nums = (s) => (s.match(NUM) || []).map(toNum)
const letters = (s) => (s.match(/[A-Za-zऀ-ॿ]/g) || []).length

function parseDate(text) {
  const m = text.match(/\b(\d{1,2})\s*[/\-.]\s*(\d{1,2})\s*[/\-.]\s*(\d{2,4})\b/)
  if (!m) return ''
  let [, d, mo, y] = m.map(Number)
  if (y < 100) y += 2000
  if (mo > 12 && d <= 12) [d, mo] = [mo, d]
  if (d < 1 || d > 31 || mo < 1 || mo > 12 || y < 2000 || y > 2100) return ''
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

function parseMobile(text) {
  const m = text.replace(/(\d)[\s-](?=\d)/g, '$1').match(/(?:\+?91)?([6-9]\d{9})(?!\d)/)
  return m ? m[1] : ''
}

function parseBillNo(text) {
  const m = text.match(/(?:bill|invoice|inv|बिल|क्रमांक|क्र)\s*\.?\s*(?:no|नं|नंबर|number|क्र)?\s*\.?\s*[:#\-]?\s*([A-Za-z]{0,4}[/-]?\d[\w/-]*)/i)
  return m ? m[1] : ''
}

function amountAfter(lines, re) {
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!re.test(lines[i])) continue
    const n = nums(lines[i].replace(/(\d)[\s](?=\d{3}\b)/g, '$1'))
    if (n.length) return n[n.length - 1]
    if (lines[i + 1]) { const m = nums(lines[i + 1]); if (m.length) return m[m.length - 1] }
  }
  return 0
}

function parseParty(lines, kind) {
  for (const l of lines) {
    const m = l.match(/(?:^|[^A-Za-z\u0900-\u097F])(?:श्रीमती|श्रीमान|श्री|नाम|name|m\/s|messrs|to|ग्राहक|customer)(?![A-Za-z\u0900-\u097F])\s*[:\-.]?\s*(.+)/i)
    if (m && letters(m[1]) >= 3) return m[1].split(/\s(?:ग्राम|गांव|गाँव|निवासी|vill|village|मो|mob|ph)(?![A-Za-z\u0900-\u097F])/i)[0].replace(/\d{6,}.*$/, '').replace(/[,.\s]+$/, '').trim()
  }
  if (kind === 'sale') return ''
  // Supplier bills: shop name is usually the first proper text line at the top.
  for (const l of lines.slice(0, 6)) {
    if (KW_SKIP.test(l) || /^(tax\s*)?invoice|cash\s*memo|estimate|bill$/i.test(l.trim())) continue
    if (letters(l) >= 4 && nums(l).length <= 1) return l.replace(/[^\wऀ-ॿ&.\s-]/g, '').trim()
  }
  return ''
}

function unitOf(s) {
  const m = s.match(UNIT)
  if (!m) return ''
  const u = m[1].toLowerCase()
  return UNIT_MAP[u] || UNIT_MAP[m[1]] || u
}

/** One bill row → line, or null. */
function parseRow(raw) {
  let l = raw.replace(/^\s*\(?\d{1,2}[.)]\s+/, '') // serial no. "1." / "2)"
  if (letters(l) < 2 || KW_SKIP.test(l) || KW_TOTAL.test(l) || KW_PAID.test(l)) return null
  const firstNum = l.search(/\d/)
  if (firstNum < 0) return null
  let desc = l.slice(0, firstNum).replace(/[-:=|.,_]+\s*$/, '').trim()
  const rest = l.slice(firstNum)
  if (letters(desc) < 2) return null
  // "7 inch" / '6.5"' style sizes belong to the description, not qty.
  const size = rest.match(/^(\d+(?:\.\d+)?\s*(?:"|inch|in|इंच|hp|एचपी|core|कोर|mm|स्टेज|stage)(?![A-Za-z\u0900-\u097F])\.?)\s*/i)
  let tail = rest
  if (size) { desc += ' ' + size[1]; tail = rest.slice(size[0].length) }
  const unit = unitOf(tail) || unitOf(desc)
  const x = tail.match(/(\d+(?:\.\d+)?)\s*[A-Za-zऀ-ॿ]*\.?\s*[x×*@]\s*(\d+(?:\.\d+)?)/)
  const n = nums(tail)
  let qty = 1, rate = 0, alt = false
  if (x) { qty = toNum(x[1]); rate = toNum(x[2]) }
  else if (n.length >= 3) {
    const [a, b, c] = n.slice(-3)
    if (Math.abs(a * b - c) <= Math.max(2, c * 0.02)) { qty = a; rate = b } else { qty = n[0]; rate = n[n.length - 1] / (n[0] || 1) }
  } else if (n.length === 2) {
    // "qty rate" or "qty amount" — decided later against the bill total.
    qty = n[0]; rate = n[1]
    if (!unit && n[0] > 1) alt = true
  } else if (n.length === 1) { rate = n[0] }
  if (!rate) return null
  return { description: desc.replace(/\s+/g, ' '), qty, unit: unit || 'pc', rate, gst_rate: 0, hsn: '', item_id: null, alt }
}

function matchItems(lines, items, isGst) {
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9ऀ-ॿ]/g, '')
  for (const l of lines) {
    const d = norm(l.description)
    let best = null
    for (const it of items || []) {
      const n = norm(it.name)
      if (n.length >= 4 && (d.includes(n) || n.includes(d)) && (!best || n.length > norm(best.name).length)) best = it
    }
    if (best) Object.assign(l, { item_id: best.id, description: best.name, unit: best.unit || l.unit, hsn: best.hsn || '', gst_rate: isGst ? Number(best.gst_rate) || 0 : 0 })
  }
  return lines
}

/** Main entry: OCR text → the same shape the AI scan returns. */
export function parseBill(rawText, kind, items) {
  const text = toAscii(rawText).replace(/[|]/g, ' ')
  const lines = text.split(/\n+/).map((s) => s.trim()).filter(Boolean)
  const isGst = /\b(gstin|cgst|sgst|igst)\b/i.test(text)
  const rows = lines.map(parseRow).filter(Boolean)
  for (const r of rows) if (isGst) r.gst_rate = 18
  const total = amountAfter(lines, KW_TOTAL)
  // Two-number rows: read as qty × rate, unless "qty + amount" fits the written total better.
  if (total && rows.some((r) => r.alt)) {
    const sum = (asAmt) => rows.reduce((t, r) => t + (r.alt && asAmt ? r.rate : r.qty * r.rate), 0)
    if (Math.abs(sum(true) - total) < Math.abs(sum(false) - total)) for (const r of rows) if (r.alt) r.rate = Math.round((r.rate / r.qty) * 100) / 100
  }
  for (const r of rows) delete r.alt
  return {
    party_name: parseParty(lines, kind),
    party_mobile: parseMobile(text),
    bill_no: parseBillNo(text),
    bill_date: parseDate(text),
    bill_type: isGst ? 'GST' : 'NONGST',
    lines: matchItems(rows, items, isGst),
    paid_amount: amountAfter(lines, KW_PAID),
    total,
    notes: '',
  }
}
