// Doğrulayıcı derlemi çalıştırıcısı (spec 2026-12-26-kayit-v2-gol §2.6; T9, T19). YALNIZ Node yerleşikleri ve bu doğrulayıcı.
// `derlem/` sabit kayıtlar ve kurcalama listeleri taşır (üretici uygulama deposunda `scripts/kayit-derlem.ts`). Yeşil vakalar
// "bozmaz" (TAMAM), kırmızı vakalar "gevşetmez" (beklenen kod): gelecekteki her doğrulayıcı sürümü aynı sonucu vermeli.
// `gecti` tabanı kayit-yeniden'den geçmez; `esli` tabanı da (bakış 1 elle "geçti"ye çevrildi). Derlem yapısal kuralları sınar, ölçü
// türetimini değil (ölçüleri yalnız sahibin `kayit-yeniden` işi yeniden üretir).
// Kullanım: node dogrula/derlem.mjs   → stdout: `DERLEM yesil=<n> kirmizi=<n>` ya da `E-DERLEM vaka=<sıra>` (çıkış 1).
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { adayDenetle, kontrolDenetle, Red, SIFIR, SURUMLER, zincirOku, zincirSatiri } from './dogrula.mjs'

const KOK = join(dirname(fileURLToPath(import.meta.url)), 'derlem')

/** Derlem tablosu: doğrulayıcının kendi kuralları + sahte izler (+ istenirse sahte üçüncü sürüm) + vakanın üst yazımı. */
export function derlemTablosu(izler, v3, ust = {}) {
  const t = SURUMLER.map((x) => ({ ...x, ...(izler.surumler[x.surum] ?? {}) }))
  if (v3) {
    const { surum, kural, esli, ...iz } = izler.v3
    t.push({ ...t.find((x) => x.surum === kural), surum, esli, ...iz })
  }
  // Üst yazım alan alan; `kapi` kendi içinde alan alan (vaka yalnız değiştirdiği kapı alanını yazar).
  return t.map((x) => {
    const u = ust[x.surum] ?? {}
    return { ...x, ...u, kapi: { ...x.kapi, ...(u.kapi ?? {}) } }
  })
}

function yeniZincir(govdeler) {
  let onceki = SIFIR
  let metin = ''
  for (const g of govdeler) {
    const r = zincirSatiri(onceki, g)
    metin += r.metin + '\n'
    onceki = r.nesne.ozet
  }
  return metin
}
const govdeler = (m, y) => zincirOku(m ?? '', y).satirlar.map(({ onceki_ozet: _o, ozet: _z, ...g }) => g)

/** Vakanın işlemlerini dosyalara uygular (yerinde değil; yeni nesne). */
export function uygula(d, eski, islemler) {
  const x = { ...d }
  for (const i of islemler) {
    if (i.op === 'metin') {
      if (i.metin === null) delete x[i.dosya]
      else x[i.dosya] = i.metin
    } else if (i.op === 'eski') {
      if (eski[i.dosya] === undefined) delete x[i.dosya]
      else x[i.dosya] = eski[i.dosya]
    } else if (i.op === 'kopya') x[i.dosya] = x[i.kaynak]
    else if (i.op === 'json') x[i.dosya] = JSON.stringify({ ...JSON.parse(x[i.dosya]), ...i.alan }) + '\n'
    else {
      const g = govdeler(x[i.dosya], i.dosya)
      if (i.op === 'degistir') g[i.i] = { ...g[i.i], ...i.alan }
      else if (i.op === 'sil') g.splice(i.i, 1)
      else if (i.op === 'ekle') g.push(i.govde)
      else throw new Red('E-ARGUMAN')
      x[i.dosya] = yeniZincir(g)
    }
  }
  return x
}

function klasor(d) {
  const k = mkdtempSync(join(tmpdir(), 'derlem-'))
  for (const [y, m] of Object.entries(d)) {
    mkdirSync(dirname(join(k, y)), { recursive: true })
    writeFileSync(join(k, y), m)
  }
  return k
}

/** Bir vakanın sonucu: `TAMAM` ya da doğrulayıcının kodu. */
export function vakaSonucu(v, taban, izler) {
  const tablo = derlemTablosu(izler, v.v3, v.tablo)
  const tam = { ...taban.eski, ...taban.tam }
  for (const [y, e] of Object.entries(taban.ek)) tam[y] = (taban.eski[y] ?? '') + e
  const aday = uygula(tam, taban.eski, v.islemler)
  const klasorler = []
  try {
    if (v.kip === 'kontrol') {
      const k = klasor(aday)
      klasorler.push(k)
      kontrolDenetle(k, { tablo, kuru: v.kuru === true })
    } else {
      const e = klasor(taban.eski)
      const a = klasor({ ...aday, 'kosu.json': JSON.stringify({ run_id: taban.kosu.run_id, run_attempt: '1' }) + '\n' })
      klasorler.push(e, a)
      const ilk = zincirOku(taban.eski['pazar/olaylar.jsonl'], 'pazar/olaylar.jsonl').satirlar[0]
      adayDenetle(e, a, taban.kosu, { tablo, kuru: v.kuru === true, dogrulayici: ilk.icerik.dogrulayici_sha256 })
    }
    return 'TAMAM'
  } catch (h) {
    if (h instanceof Red) return h.kod
    throw h
  } finally {
    for (const k of klasorler) rmSync(k, { recursive: true, force: true })
  }
}

/** Bütün derlem: her vakanın beklenen ve gerçek sonucu. */
export function derlemCalistir(kok = KOK) {
  const izler = JSON.parse(readFileSync(join(kok, 'izler.json'), 'utf8'))
  const vakalar = JSON.parse(readFileSync(join(kok, 'vakalar.json'), 'utf8'))
  const tabanlar = {}
  const taban = (ad) => (tabanlar[ad] ??= JSON.parse(gunzipSync(readFileSync(join(kok, 'tabanlar', `${ad}.json.gz`))).toString('utf8')))
  return vakalar.map((v) => ({ ad: v.ad, beklenen: v.beklenen, sonuc: vakaSonucu(v, taban(v.taban), izler) }))
}

function ana() {
  try {
    const r = derlemCalistir()
    const i = r.findIndex((x) => x.sonuc !== x.beklenen)
    if (i >= 0) {
      console.log(`E-DERLEM vaka=${i + 1}`)
      return 1
    }
    const yesil = r.filter((x) => x.beklenen === 'TAMAM').length
    console.log(`DERLEM yesil=${yesil} kirmizi=${r.length - yesil}`)
    return 0
  } catch (e) {
    console.log(e instanceof Red ? e.kod : 'E-BEKLENMEYEN')
    return 1
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(ana())
