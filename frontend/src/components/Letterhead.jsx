import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { fileUrl } from '../lib/api'
import { dmy } from '../lib/format'
import { RigArt, PumpArt } from './SideArt'

export function QR({ text, size = 96 }) {
  const [src, setSrc] = useState('')
  useEffect(() => { if (text) QRCode.toDataURL(text, { margin: 1, width: size * 2 }).then(setSrc).catch(() => {}) }, [text, size])
  return src ? <img src={src} width={size} height={size} alt="QR" /> : null
}

/** Client's letterhead header (GST, MSME, logo, tagline, notes). */
export function LetterheadTop({ b }) {
  if (b.letterhead_image) return <img src={fileUrl(b.letterhead_image)} alt="" style={{ width: '100%', display: 'block' }} />
  return (
    <>
      <div className="lh-top"><div>GST- {b.gstin}<br />MSME - {b.msme}</div><div style={{ textAlign: 'right' }}>📞 {b.mobiles}</div></div>
      <div className="lh-head">
        <div className="lh-side">{b.side_image_left ? <img src={fileUrl(b.side_image_left)} alt="" /> : <RigArt />}</div>
        <div className="lh-brand">
          <div className="big">जलधारा<span>बोरवेल्स & पम्प</span></div>
          <div className="latin">J A L D H A R A</div>
          <div className="lh-tag">{b.tagline_hi}</div>
        </div>
        <div className="lh-side">{b.side_image_right ? <img src={fileUrl(b.side_image_right)} alt="" /> : <PumpArt />}</div>
      </div>
      <div className="lh-notes"><span>● {b.note1_hi}</span><span>● {b.note2_hi}</span></div>
    </>
  )
}

export function LetterheadBottom({ b }) {
  return <div className="lh-bottom">📍 {b.address_hi}<br />📞 {b.mobiles}</div>
}

const LBL = [
  ['बोरवेल परमिट क्र.', 'permit_no'], ['मशीन कैपेसिटी', 'machine_capacity'],
  ['बोरवेल साइज', 'borewell_size', (v) => v && v.replace('"', ' इंच')], ['कुल गहराई', 'total_depth', (v) => v && v + ' फीट'],
  ['केसिंग पाइप', 'casing'], ['रिग घंटे', 'rig_hours'],
  ['डेवलपमेंट घंटे', 'dev_hours'], ['स्थिर जल स्तर', 'static_level'],
  ['समर्सिबल सेटअप', 'submersible_setup', (v, c) => [v, c.pump_details].filter(Boolean).join(' · ')], ['जल प्रवाह', 'water_flow'],
  ['पानी की गुणवत्ता', 'water_quality'], ['GPS', 'lat', (v, c) => v ? `${Number(v).toFixed(4)}, ${Number(c.lng).toFixed(4)}` : ''],
  ['ऑपरेटर', 'operator_name'],
]

/** Positions (mm from the top of an F4 sheet) of the client's pre-printed letterhead paper. */
const mm = (v, d) => (Number(v) > 0 ? Number(v) : d) + 'mm'
const lhVars = (b) => ({
  '--lh-meta': mm(b.lh_meta_top, 69), '--lh-top': mm(b.lh_content_top, 76),
  '--lh-bottom': mm(b.lh_content_bottom, 64), '--lh-no-left': mm(b.lh_no_left, 22), '--lh-date-right': mm(b.lh_date_right, 3), '--lh-qr': mm(b.lh_qr_top, 266),
})

/** Jal Kshamta Pramaan Patra — laid out to fill one F4 (8.5 × 13 in) sheet. */
export function CertificateDoc({ c, b, verifyUrl, onLetterhead }) {
  const cells = LBL.map(([l, k, fmt]) => [l, fmt ? fmt(c[k], c) : c[k]])
  const pairs = []
  for (let i = 0; i < cells.length; i += 2) pairs.push([cells[i], cells[i + 1]])
  return (
    <div className={'doc-page cert' + (onLetterhead ? ' lh-paper' : '')} style={onLetterhead ? lhVars(b) : undefined}>
      {onLetterhead ? <>
        <div className="lh-guide top no-print">पहले से छपा लेटरहेड (ये हिस्सा प्रिंट नहीं होगा)</div>
        <div className="lh-guide bottom no-print">पहले से छपा नीचे का हिस्सा</div>
      </> : <>
        <div className="watermark">जलधारा</div>
        <LetterheadTop b={b} />
      </>}
      <div className="cert-main">
        <div>
          <div className="cert-meta"><span><span className="lbl">क्रमांक </span>{c.cert_no}</span><span><span className="lbl">दिनांक </span>{dmy(c.cert_date, 'hi')}</span></div>
          <div className="cert-title">जल क्षमता प्रमाण पत्र</div>
        </div>
        <div className="cert-body">
          प्रमाणित किया जाता है कि श्री <b>{c.c_name}</b>{c.c_father && <>, पिता <b>{c.c_father}</b></>}{c.c_caste && <>, जाति <b>{c.c_caste}</b></>},
          निवासी ग्राम <b>{c.c_village}</b>{c.c_block && <>, ब्लॉक <b>{c.c_block}</b></>}{c.c_district && <>, जिला <b>{c.c_district}</b></>}{c.c_state && <>, राज्य <b>{c.c_state}</b></>} के
          {c.khasra_no && <> खसरा क्र. <b>{c.khasra_no}</b> पर</>} हमारे द्वारा दिनांक <b>{dmy(c.cert_date, 'hi')}</b> को बोरवेल खनन एवं जल परीक्षण किया गया, जिसका विवरण निम्न है —
        </div>
        <table className="cert-grid"><tbody>
          {pairs.map(([a, z], i) => z
            ? <tr key={i}><td>{a[0]}</td><td><b>{a[1] || '—'}</b></td><td>{z[0]}</td><td><b>{z[1] || '—'}</b></td></tr>
            : <tr key={i}><td>{a[0]}</td><td colSpan={3}><b>{a[1] || '—'}</b></td></tr>)}
        </tbody></table>
        <div className="cert-two">
          <div>
            <div className="bold" style={{ marginBottom: 4 }}>बोरवेल स्ट्रेटा (मिट्टी की परतें)</div>
            <table className="cert-strata"><thead><tr><th>से (फीट)</th><th>तक (फीट)</th><th>स्तर</th></tr></thead>
              <tbody>{(c.strata || []).map((s, i) => <tr key={i}><td>{s.from}</td><td>{s.to}</td><td>{s.layer}</td></tr>)}
                {!(c.strata || []).length && <tr><td colSpan={3}>—</td></tr>}</tbody></table>
          </div>
          <div>
            <div className="bold" style={{ marginBottom: 4 }}>टिप्पणी</div>
            <div className="cert-remarks">{c.remarks}</div>
          </div>
        </div>
        <div className="cert-sign">
          <div className="cert-slogan" style={{ textAlign: 'center', fontSize: 13, fontWeight: 600, color: '#0d47a1' }}>💧🤲<br />{b.slogan_hi}</div>
          <div className="cert-qr" style={{ textAlign: 'center', fontSize: 10 }}>{verifyUrl && <QR text={verifyUrl} size={onLetterhead ? 80 : 96} />}<br />QR · verify + video</div>
          <div className="cert-for" style={{ textAlign: 'center', fontWeight: 700, fontSize: 14 }}><br /><br />वास्ते/<br />{b.business_name_hi?.replace('&', 'एण्ड')}</div>
        </div>
      </div>
      {!onLetterhead && <LetterheadBottom b={b} />}
    </div>
  )
}
