// `yaz` işinin yardımcısı (spec 2026-12-21-ileriye-donuk-kayit §2.2 `yaz` adım 3–5). YALNIZ Node yerleşikleri; uygulama kodu yok.
//   node dogrula/yaz.mjs <kayıt kökü>
// 1. Hesap satırı yazmış ama henüz tanıklanmamış `kaydet` koşularını GitHub API'den okur, `pazar/tanik.jsonl`'a ekler (sunucu saati).
// 2. Son tamamlanmış `kontrol.yml` koşusunun sonucunu `ozet-v1.json` ve `gunun/liste-ozet-v1.json`'a `kontrol` olarak yazar.
// 3. Zincir başlarını `damga/<run_id>.json`'a yazar (OTS ile bu dosya damgalanır; başlar bütün önceki satırları bağlar).
// Belirteç yalnız istek başlığında; loga yalnız sabit kodlar ve sayılar yazılır.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { OZETLER, ZINCIRLER, zincirOku, zincirSatiri } from './dogrula.mjs'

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
  const hesaplar = zincirOku(oku(ZINCIRLER.hesaplar), ZINCIRLER.hesaplar).satirlar
  const tanik = zincirOku(oku(ZINCIRLER.tanik), ZINCIRLER.tanik)
  const tanikli = new Set(tanik.satirlar.map((t) => t.run_id))
  const bekleyen = [...new Set(hesaplar.map((s) => s.run_id))].filter((r) => !tanikli.has(r)).sort((a, b) => Number(a) - Number(b))
  let metin = oku(ZINCIRLER.tanik)
  let bas = tanik.bas
  let yazilan = 0
  let hata = 0
  for (const id of bekleyen) {
    let r
    try {
      r = await api(`/actions/runs/${id}`)
    } catch {
      hata++
      continue
    }
    if (String(r.id) !== id || !/^\d+$/.test(String(r.run_attempt)) || !/^[0-9a-f]{40}$/.test(r.head_sha)) {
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
  writeFileSync(join(kok, ZINCIRLER.tanik), metin)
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
  for (const d of [OZETLER.ozet, OZETLER.listeOzeti]) {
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
  for (const [ad, d] of Object.entries(ZINCIRLER)) baslar[ad] = zincirOku(oku(d), d).bas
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
