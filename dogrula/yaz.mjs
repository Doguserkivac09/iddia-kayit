// `yaz` işinin yardımcısı (spec 2026-12-21-ileriye-donuk-kayit §2.2 `yaz` adım 3–5). YALNIZ Node yerleşikleri; uygulama kodu yok.
//   node dogrula/yaz.mjs <kayıt kökü>
// 1. Hesap satırı yazmış (herhangi bir sürümde) ama henüz tanıklanmamış `kaydet` koşularını GitHub API'den okur, `pazar/tanik.jsonl`'a
//    ekler (sunucu saati). Tanık, satırı yazan denemeyi kaydeder: yalnız ilk deneme yazar (spec 2026-12-21 §2.4 m.300), bu yüzden
//    koşunun son denemesi değil `attempts/1` okunur; koşu sonradan elle yeniden denense de ilk denemenin satırları geçersiz olmaz
//    Yanıt ilk denemeyi göstermezse tanık yazılmaz (satır tanıksız kalır, ölçümde geçersiz).
// 2. Son tamamlanmış `kontrol.yml` koşusunun sonucunu her sürümün `ozet.json` ve `liste-ozet.json`'una `kontrol` olarak yazar.
// 3. Bütün zincir başlarını (ortak + sürüm başına) `damga/<run_id>.json`'a yazar (OTS ile bu dosya damgalanır).
// Belirteç yalnız istek başlığında; loga yalnız sabit kodlar ve sayılar yazılır.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { ORTAK, SURUMLER, surumYollari, zincirOku, zincirSatiri } from './dogrula.mjs'

const kok = process.argv[2]
const ortam = process.env
const API = ortam.GITHUB_API_URL || 'https://api.github.com'
const DEPO = ortam.GITHUB_REPOSITORY || ''
const RUN = ortam.GITHUB_RUN_ID || ''
const zaman = (t) => new Date(t).toISOString().slice(0, 19) + 'Z'
const oku = (d) => (existsSync(join(kok, d)) ? readFileSync(join(kok, d), 'utf8') : '')

async function api(yol) {
  const r = await fetch(`${API}/repos/${DEPO}${yol}`, {
    headers: { authorization: `Bearer ${ortam.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'iddia-kayit' },
    redirect: 'error',
  })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}

async function tanikla() {
  const hesaplar = SURUMLER.flatMap((t) => zincirOku(oku(surumYollari(t.surum).hesaplar), surumYollari(t.surum).hesaplar).satirlar)
  const tanik = zincirOku(oku(ORTAK.tanik), ORTAK.tanik)
  const tanikli = new Set(tanik.satirlar.map((t) => t.run_id))
  const bekleyen = [...new Set(hesaplar.map((s) => s.run_id))].filter((r) => !tanikli.has(r)).sort((a, b) => Number(a) - Number(b))
  let metin = oku(ORTAK.tanik)
  let bas = tanik.bas
  let yazilan = 0
  let hata = 0
  for (const id of bekleyen) {
    let r
    try {
      r = await api(`/actions/runs/${id}/attempts/1`)
    } catch {
      hata++
      continue
    }
    if (String(r.id) !== id || String(r.run_attempt) !== '1' || !/^[0-9a-f]{40}$/.test(r.head_sha)) {
      hata++
      continue
    }
    const s = zincirSatiri(bas, {
      run_id: id,
      event: String(r.event),
      run_attempt: String(r.run_attempt),
      status: String(r.status),
      conclusion: r.conclusion === null ? null : String(r.conclusion),
      created_at: zaman(r.created_at),
      updated_at: zaman(r.updated_at),
      head_sha: r.head_sha,
      tanik_run_id: RUN,
      tanik_zamani: zaman(Date.now()),
    })
    metin += s.metin + '\n'
    bas = s.nesne.ozet
    yazilan++
  }
  writeFileSync(join(kok, ORTAK.tanik), metin)
  console.log(`tanik=${yazilan} tanik_hata=${hata}`)
  if (hata) console.log('E-TANIK-API')
}

async function kontrolYaz() {
  let kontrol = 'kirmizi'
  try {
    const r = await api('/actions/workflows/kontrol.yml/runs?status=completed&per_page=1')
    if (r.workflow_runs?.[0]?.conclusion === 'success') kontrol = 'yesil'
  } catch {
    console.log('E-KONTROL-API')
  }
  for (const d of SURUMLER.flatMap((t) => [surumYollari(t.surum).ozet, surumYollari(t.surum).listeOzeti])) {
    const m = oku(d)
    if (!m) continue
    const o = JSON.parse(m)
    o.kontrol = kontrol
    writeFileSync(join(kok, d), JSON.stringify(o) + '\n')
  }
  console.log(`kontrol=${kontrol}`)
}

function damga() {
  const baslar = {}
  for (const [ad, d] of Object.entries(ORTAK)) baslar[ad] = zincirOku(oku(d), d).bas
  for (const t of SURUMLER)
    for (const ad of ['hesaplar', 'fark', 'listeler']) baslar[`${t.surum}/${ad}`] = zincirOku(oku(surumYollari(t.surum)[ad]), surumYollari(t.surum)[ad]).bas
  const p = join(kok, 'damga', `${RUN}.json`)
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, JSON.stringify({ run_id: RUN, baslar }) + '\n')
}

async function ana() {
  if (!kok || !/^\d+$/.test(RUN) || !/^[\w.-]+\/[\w.-]+$/.test(DEPO) || !ortam.GITHUB_TOKEN) {
    console.log('E-ORTAM')
    return 1
  }
  // Ö-3: "Re-run failed jobs" önceki denemenin adayını yeniden kullanır; yazan iş deneme koşulunu kendisi denetler.
  if (ortam.GITHUB_RUN_ATTEMPT !== '1') {
    console.log('E-KOSU')
    return 1
  }
  await tanikla()
  await kontrolYaz()
  damga()
  return 0
}

ana().then(
  (k) => process.exit(k),
  () => {
    console.log('E-BEKLENMEYEN')
    process.exit(1)
  },
)
