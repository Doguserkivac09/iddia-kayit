// Bağımsız doğrulayıcı (spec 2026-12-21-ileriye-donuk-kayit §2.1, §2.2 `yaz` adım 2, `kontrol.yml`; çok sürüm spec
// 2026-12-26-kayit-v2-gol §2.1–§2.8). YALNIZ Node yerleşikleri. Uygulama kodunu ve npm paketlerini kullanmaz; kuralları kendisi yazar.
// Modüller: `sema.mjs` (şema, zincir, yollar), `surumler.mjs` (sürüm tablosu, gösterim, ilk 3 kuralı), `liste.mjs` (tek satır,
// liste türetimi), `bakis.mjs` (bakış raporu, sırası, anı), `kume.mjs` (sürüm durumu, eşitlik, sürüm özeti), bu dosya (bütün kayıt,
// aday ve koşu bağı, komut satırı). Bakış ölçüleri burada TÜRETİLMEZ; uygulama deposundaki `kayit-yeniden.yml` yeniden üretir.
//
//   node dogrula/dogrula.mjs aday <eski kayıt> <aday klasörü> <run_id> <run_attempt> <koşu başlangıcı> [--kuru]
//   node dogrula/dogrula.mjs kontrol <kayıt>
// `--kuru` (yalnız kuru+doğrula): hazırlık aşamasındaki sürümün açılışı kabul edilir (aday geçici klasörde kalır, kayda girmez).
// Çıktı yalnız sabit kodlar ve dosya/satır numarası; satır içeriği basılmaz. Çıkış 0 = geçti (`TAMAM`, kayıt boşsa `BOS`).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { bakislarDenetle } from './bakis.mjs'
import { kumeDenetle, ozetDenetle } from './kume.mjs'
import { listeOzetiDenetle, listeSatiriDenetle, tekSatir } from './liste.mjs'
import { assertle, dize, ESKI_HESAP, jsonOku, kayitYollari, ORTAK, R, Red, SA, SINIR, satirDenetle, sha256, surumYollari, TALEP, zamanMi, zincirOku } from './sema.mjs'
import { acilisPenceresinde, SURUMLER, surumBul } from './surumler.mjs'

export * from './sema.mjs'
export * from './liste.mjs'
export * from './bakis.mjs'
export * from './kume.mjs'
export * from './surumler.mjs'

/** Bu doğrulayıcının dosyalarının SHA-256 değerleri (dosya adına göre sıralı; yeni `pencere_baslangici` / `surum_acildi` bununla). */
export function kendiOzetleri() {
  const k = dirname(fileURLToPath(import.meta.url))
  return Object.fromEntries(readdirSync(k).filter((a) => a.endsWith('.mjs')).sort().map((a) => [a, sha256(readFileSync(join(k, a)))]))
}

/** Oynanmış sayılan sonuç durumları (sonucu bilinen maç). */
const OYNANMIS = ['saha', 'duzeltme', 'yarida_tamamlandi']

/**
 * Seçici iptal (Y-1): sonucu görülen maçın satırı iptal edilemez. İptal edilen satırın planlı saatinin ±24 sa içinde oynanmış
 * sonucu olan maçta, iptal o sonucun başlamasından en geç 2 sa önce yazılmamışsa (`kayit_zamani ≥ baslama − 2 sa`) kayıt reddedilir
 * (iki kipte bütün kayıt). Maçtan önce yazılmış meşru iptal (çift erteleme, kaynağın geçici tarih kayması) sonuç sonradan gelse de
 * geçer.
 */
export function seciciIptal(hesaplar, sonuclar, dosya) {
  const ozetle = new Map(hesaplar.map((s) => [s.ozet, s]))
  hesaplar.forEach((s, i) => {
    if (s.tur !== 'iptal') return
    const planli = Date.parse(ozetle.get(s.iptal_edilen)?.baslama_planli ?? s.baslama_planli)
    const yazim = Date.parse(s.kayit_zamani)
    const oynanmis = sonuclar.some(
      (r) => r.mac_id === s.mac_id && OYNANMIS.includes(r.durum) && Math.abs(Date.parse(r.baslama) - planli) <= 24 * SA && yazim >= Date.parse(r.baslama) - 2 * SA,
    )
    if (oynanmis) throw new Red('E-IPTAL', dosya, i + 1)
  })
}

// ── Bütün kayıt ────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Bir kayıt klasörünü (ya da aday klasörünü) denetler; geçerse okunan satırları döner.
 * b: { tablo (sürüm tablosu), kuru (hazırlık sürümünün açılışı kabul) }.
 */
export function kayitDenetle(oku, kip, b = {}) {
  const tablo = b.tablo ?? SURUMLER
  if (oku(ESKI_HESAP) !== '') throw new Red('E-DOSYA', ESKI_HESAP)
  const z = {}
  for (const [ad, dosya] of Object.entries(ORTAK)) {
    z[ad] = zincirOku(oku(dosya), dosya).satirlar
    z[ad].forEach((s, i) => {
      // Hazırlıktaki sürümün açılışı (kuru dışında) içerik denetiminden önce: izleri boş olduğundan içerik zaten tutmaz.
      const T = ad === 'olaylar' && s.tur === 'surum_acildi' ? surumBul(tablo, s.icerik?.surum) : null
      if (T && T.asama !== 'acik' && !b.kuru) throw new Red('E-SURUM', dosya, i + 1)
      assertle(satirDenetle(ad, s, ad === 'olaylar' ? tablo : null), 'E-SEMA', dosya, i + 1)
    })
  }
  // Olaylar: pencere başlangıcı ilk ve tek; sürüm başına bir açılış, pencereden sonra; açılan sürüm tabloda ve açık.
  const pencere = z.olaylar.filter((x) => x.tur === 'pencere_baslangici')
  if (pencere.length > 1 || (pencere.length === 1 && z.olaylar[0].tur !== 'pencere_baslangici')) throw new Red('E-OLAY', ORTAK.olaylar)
  const acilan = new Set()
  z.olaylar.forEach((o, i) => {
    if (o.tur !== 'surum_acildi') return
    const T = surumBul(tablo, o.icerik.surum)
    if (!T || acilan.has(T.surum) || pencere.length === 0 || (T.asama !== 'acik' && !b.kuru)) throw new Red('E-SURUM', ORTAK.olaylar, i + 1)
    // Mühür zamanı beyandır (Y3): açılış olayı tablodaki değeri taşır; farklıysa ya da pencere dışındaysa E-SURUM.
    if (o.icerik.muhur_zamani !== T.muhur_zamani || !acilisPenceresinde(T, o.zaman, b.kuru)) throw new Red('E-SURUM', ORTAK.olaylar, i + 1)
    acilan.add(T.surum)
  })
  // Sürüm başına zincirler: satır kuralları; sonra sürüm kümesi ve eşitlik (türetilmiş özetlerden önce: küme kuralı kendi koduyla düşer).
  const surumSatirlari = {}
  for (const T of tablo) {
    const d = surumYollari(T.surum)
    const x = {}
    for (const ad of ['hesaplar', 'fark', 'listeler']) {
      x[ad] = zincirOku(oku(d[ad]), d[ad]).satirlar
      if (!acilan.has(T.surum) && x[ad].length > 0) throw new Red('E-SEMA', d[ad], 1)
      x[ad].forEach((s, i) => assertle(satirDenetle(ad, s, T), 'E-SEMA', d[ad], i + 1))
    }
    tekSatir(x.hesaplar, d.hesaplar)
    seciciIptal(x.hesaplar, z.sonuclar, d.hesaplar)
    const ac = z.olaylar.find((o) => o.tur === 'surum_acildi' && o.icerik.surum === T.surum)
    x.hesaplar.forEach((s, i) => assertle(Date.parse(s.kayit_zamani) >= Date.parse(ac.zaman) && Number(s.run_id) >= Number(ac.run_id), 'E-SURUM-ONCE', d.hesaplar, i + 1))
    const hesapli = new Set(x.hesaplar.filter((s) => s.tur === 'hesap').map((s) => s.mac_id))
    x.fark.forEach((f, i) => assertle(hesapli.has(f.mac_id), 'E-SAYI', d.fark, i + 1))
    surumSatirlari[T.surum] = x
  }
  const durumOnce = kumeDenetle(z, surumSatirlari, tablo, (s) => surumYollari(s))
  const tanik = new Map(z.tanik.map((t) => [t.run_id, t]))
  for (const T of tablo) {
    const d = surumYollari(T.surum)
    const x = surumSatirlari[T.surum]
    const gunler = new Set()
    x.listeler.forEach((l, i) => {
      if (gunler.has(l.islem_gunu)) throw new Red('E-LISTE-GUN', d.listeler, i + 1)
      gunler.add(l.islem_gunu)
      listeSatiriDenetle(l, i, x.hesaplar, tanik, d.listeler)
    })
    for (const [ad, dosya] of [['ozet', d.ozet], ['listeOzeti', d.listeOzeti]]) {
      const metin = oku(dosya)
      if (metin === '') {
        if (x.hesaplar.length > 0) throw new Red('E-EKSIK', dosya)
        continue
      }
      if (!acilan.has(T.surum)) throw new Red('E-SEMA', dosya)
      if (Buffer.byteLength(metin, 'utf8') > SINIR[ad] || !metin.endsWith('\n')) throw new Red('E-BOYUT', dosya)
      const o = jsonOku(metin, dosya, 0)
      if (JSON.stringify(o) + '\n' !== metin) throw new Red('E-KANONIK', dosya)
      if (ad === 'ozet') ozetDenetle(o, T, z.olaylar, kip, dosya)
      else listeOzetiDenetle(o, x.hesaplar, tanik, kip, dosya)
    }
  }
  // Bakışlar sürüm başına (bakış olayının sürümü tabloda ve açılmış).
  z.olaylar.forEach((o, i) => {
    if (o.tur === 'bakis' && !acilan.has(o.icerik.surum)) throw new Red('E-BAKIS', ORTAK.olaylar, i + 1)
  })
  for (const T of tablo)
    bakislarDenetle({ ...z, hesaplar: surumSatirlari[T.surum].hesaplar }, T, oku, surumYollari(T.surum), durumOnce(T.surum), T.esli ? (surumSatirlari[T.esli.ortak]?.hesaplar ?? []) : [])
  return { ...z, surumler: surumSatirlari, tablo, durumOnce }
}

const dosyaMi = (p) => existsSync(p) && statSync(p).isFile()
const okuyucu = (kok) => (d) => (dosyaMi(join(kok, d)) ? readFileSync(join(kok, d), 'utf8') : '')

/** Yeni satırın zamanı (dosya türüne göre alan). */
const ZAMAN_ALANI = { hesaplar: 'kayit_zamani', sonuclar: 'eklenme_zamani', fark: 'zaman', hukmen: 'eklenme_zamani', olaylar: 'zaman', listeler: 'kayit_zamani' }
/** Koşu başlangıcından önce kabul edilen pay (saat farkı) ve şimdiden sonra kabul edilen pay. */
const ONCE_PAY = 5 * 60_000
const SONRA_PAY = 60_000

/** Zincir dosyaları: [tür, yol]. */
const zincirler = (tablo) => [
  ...Object.entries(ORTAK),
  ...tablo.flatMap((t) => ['hesaplar', 'fark', 'listeler'].map((ad) => [ad, surumYollari(t.surum)[ad]])),
]

/**
 * Koşu bağı (B-1): adayın eski kayda eklediği her satır bu koşunun `run_id`'sini ve [başlangıç − 5 dk, şimdi + 1 dk] aralığında bir
 * zamanı taşır; yeni hesap satırı pencerede yazılmıştır. Yazan durumdaki (açık, kapı bitti) sürümün değişen özetleri bu koşuya
 * aittir, yeni satırı olmasa da (sessiz koşu); yazmayan (açılmamış, kapalı) sürümün özetleri değişmez.
 */
function kosuBagi(eski, aday, kosu, z) {
  const alt = Date.parse(kosu.baslangic) - ONCE_PAY
  const ust = kosu.simdi + SONRA_PAY
  const aralikta = (t) => zamanMi(t) && Date.parse(t) >= alt && Date.parse(t) <= ust
  for (const [tur, dosya] of zincirler(z.tablo)) {
    const alan = ZAMAN_ALANI[tur]
    if (!alan) continue
    const once = eski(dosya).split('\n').filter(Boolean).length
    aday(dosya).split('\n').filter(Boolean).slice(once).forEach((m, i) => {
      const s = jsonOku(m, dosya, once + i + 1)
      assertle(s.run_id === kosu.run_id, 'E-KOSU-BAG', dosya, once + i + 1)
      assertle(aralikta(s[alan]), 'E-ZAMAN', dosya, once + i + 1)
      if (tur === 'hesaplar' && s.tur !== 'iptal') {
        const kalan = Date.parse(s.baslama_planli) - Date.parse(s.kayit_zamani)
        assertle(kalan > 2 * SA && kalan <= 36 * SA + SONRA_PAY, 'E-PENCERE', dosya, once + i + 1)
      }
    })
  }
  // Sürüm özetleri (spec 2026-12-21 §liste-ozet: "her koşuda baştan üretilir", `son_kosu` son başarılı koşu, bayatlık bugünün işlem
  // gününü arar; 2026-12-26 §E-KOSU-BAG): bu koşuda yazan (açık ya da kapı bitti; bu koşuda açılan dahil) sürümün özeti, yeni satırı
  // olmasa da (sessiz koşu, M3 denetimi 4. tur N-2) bu koşuya bağlı yeniden yazılabilir. Yazmayan (açılmamış, kapalı) sürümünki değişmez.
  const yazan = (s) => ['acik', 'kapi_bitti'].includes(z.durumOnce(s)(kosu.run_id))
  for (const T of z.tablo) {
    const d = surumYollari(T.surum)
    for (const dosya of [d.ozet, d.listeOzeti]) {
      const metin = aday(dosya)
      const acik = z.olaylar.some((o) => o.tur === 'surum_acildi' && o.icerik.surum === T.surum)
      if (!acik || !yazan(T.surum) || metin === eski(dosya)) {
        if (metin !== eski(dosya)) throw new Red('E-KOSU-BAG', dosya)
        continue
      }
      const o = jsonOku(metin, dosya, 0)
      assertle(o.son_kosu_run_id === kosu.run_id, 'E-KOSU-BAG', dosya)
      assertle(aralikta(o.son_kosu), 'E-ZAMAN', dosya)
    }
  }
}

/**
 * Aday: her zincir dosyasında eski hal yeninin bayt öneki; tanık dosyasına aday dokunmaz; raporlar değişmez; hükmen satırları yalnız
 * eski kayıttaki taleplerden ve her talep bir kez; aday bu koşunun ilk denemesinin ürünüdür (`kosu.json`) ve koşuya bağlıdır; yeni
 * `pencere_baslangici` / `surum_acildi` bu doğrulayıcının dosya özetlerini taşır; bütün aday geçerli.
 * kosu: { run_id, run_attempt, baslangic (ISO), simdi (ms, varsayılan şimdi) }; b: { tablo, kuru, dogrulayici (özetler) }.
 */
export function adayDenetle(eskiKok, adayKok, kosu, b = {}) {
  const tablo = b.tablo ?? SURUMLER
  if (!kosu || !dize(kosu.run_id, R.run) || !zamanMi(kosu.baslangic)) throw new Red('E-ARGUMAN')
  const k = { ...kosu, simdi: kosu.simdi ?? Date.now() }
  const eski = okuyucu(eskiKok)
  const aday = okuyucu(adayKok)
  if (k.run_attempt !== '1') throw new Red('E-KOSU')
  let bilgi = null
  try {
    bilgi = JSON.parse(aday('kosu.json'))
  } catch {
    bilgi = null // okunamayan koşu bilgisi aşağıda E-KOSU
  }
  if (!bilgi || JSON.stringify(Object.keys(bilgi)) !== '["run_id","run_attempt"]' || bilgi.run_id !== k.run_id || bilgi.run_attempt !== '1') throw new Red('E-KOSU', 'kosu.json')
  for (const [, dosya] of zincirler(tablo)) if (!aday(dosya).startsWith(eski(dosya))) throw new Red('E-ONEK', dosya)
  if (aday(ORTAK.tanik) !== eski(ORTAK.tanik)) throw new Red('E-TANIK', ORTAK.tanik)
  if (existsSync(join(adayKok, 'girdi'))) throw new Red('E-DOSYA', 'girdi')
  for (const t of tablo) {
    const d = surumYollari(t.surum)
    for (const r of [...d.bakislar, ...d.h2Bakislar]) if (eski(r) !== '' && aday(r) !== eski(r)) throw new Red('E-RAPOR', r)
  }
  // Hükmen satırları yalnız eski kayıttaki taleplerden; her talep kayıtta en çok bir kez.
  const talepAnahtari = (s) => {
    const { eklenme_zamani: _e, run_id: _r, onceki_ozet: _o, ozet: _z, ...talep } = s
    return JSON.stringify(talep)
  }
  const talepler = new Set()
  for (const s of eski(TALEP).split('\n').filter(Boolean)) {
    try {
      talepler.add(JSON.stringify(JSON.parse(s)))
    } catch {
      continue // okunamayan talep aktarılamaz; yazıcı da reddeder
    }
  }
  const aktarilmis = new Set(eski(ORTAK.hukmen).split('\n').filter(Boolean).map((s) => talepAnahtari(JSON.parse(s))))
  for (const s of aday(ORTAK.hukmen).slice(eski(ORTAK.hukmen).length).split('\n').filter(Boolean)) {
    const t = talepAnahtari(jsonOku(s, ORTAK.hukmen, 0))
    if (!talepler.has(t) || aktarilmis.has(t)) throw new Red('E-HUKMEN', ORTAK.hukmen)
    aktarilmis.add(t)
  }
  const z = kayitDenetle(aday, 'aday', { tablo, kuru: b.kuru })
  // Yeni pencere / açılış olayları bu doğrulayıcının dosya özetlerini taşır.
  const kendi = JSON.stringify(b.dogrulayici ?? kendiOzetleri())
  const once = eski(ORTAK.olaylar).split('\n').filter(Boolean).length
  z.olaylar.slice(once).forEach((o, i) => {
    if ((o.tur === 'pencere_baslangici' || o.tur === 'surum_acildi') && JSON.stringify(o.icerik.dogrulayici_sha256) !== kendi) throw new Red('E-DOGRULAYICI', ORTAK.olaylar, once + i + 1)
  })
  kosuBagi(eski, aday, k, z)
  return z
}

/** Bütün kayıt. Yol yoksa `E-YOL`; kayıt dosyalarının hiçbiri yoksa `bos` (kayıt başlamamış). */
export function kontrolDenetle(kok, b = {}) {
  if (!existsSync(kok) || !statSync(kok).isDirectory()) throw new Red('E-YOL')
  if (![...kayitYollari(b.tablo ?? SURUMLER), ESKI_HESAP].some((d) => dosyaMi(join(kok, d)))) return { bos: true }
  kayitDenetle(okuyucu(kok), 'kontrol', b)
  return { bos: false }
}

function ana(argv) {
  try {
    const kuru = argv.at(-1) === '--kuru'
    const a = kuru ? argv.slice(0, -1) : argv
    if (a[0] === 'aday' && a.length === 6) {
      adayDenetle(a[1], a[2], { run_id: a[3], run_attempt: a[4], baslangic: a[5] }, { kuru })
      console.log('TAMAM')
    } else if (a[0] === 'kontrol' && a.length === 2 && !kuru) console.log(kontrolDenetle(a[1]).bos ? 'BOS' : 'TAMAM')
    else throw new Red('E-ARGUMAN')
    return 0
  } catch (e) {
    if (e instanceof Red) console.log(`${e.kod}${e.dosya ? ` ${e.dosya}` : ''}${e.satir ? `:${e.satir}` : ''}`)
    else console.log('E-BEKLENMEYEN')
    return 1
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(ana(process.argv.slice(2)))
