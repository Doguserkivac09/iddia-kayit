// Bağımsız doğrulayıcı (spec 2026-12-21-ileriye-donuk-kayit §2.1, §2.2 `yaz` adım 2, `kontrol.yml`). YALNIZ Node yerleşikleri.
// Uygulama kodunu ve npm paketlerini kullanmaz; kuralları kendisi yazar. Modüller: `sema.mjs` (sabitler, satır ve olay şeması,
// zincir), `liste.mjs` (tek satır kuralı, liste türetimi), bu dosya (özetler, bütün kayıt, aday ve koşu bağı, komut satırı).
// Kapsam (v3): şema, alan sırası, sayı biçimi, aralıklar, hesap dizilerinin iç tutarlılığı, zincir, ekle-sadece önek kontrolü,
// sabitler (`param_ozeti`, `hesap_izi`, `olcum_izi`), sayı tutarlılığı, liste türetimi ve aday kipinde koşu bağı (yeni her satır
// bu koşunun `run_id`'sini ve koşu başlangıcı ile şimdi arasında bir zamanı taşır). `ozet-v1.json`'un ölçüm tablosu ve bakış
// burada TÜRETİLMEZ; uygulama deposundaki `kayit-yeniden.yml` yeniden üretir.
//
//   node dogrula/dogrula.mjs aday <eski kayıt> <aday klasörü> <run_id> <run_attempt> <koşu başlangıcı>
//   node dogrula/dogrula.mjs kontrol <kayıt>
// Çıktı yalnız sabit kodlar ve dosya/satır numarası; satır içeriği basılmaz. Çıkış 0 = geçti (`TAMAM`, kayıt boşsa `BOS`).
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { listeOzetiDenetle, listeSatiriDenetle, tekSatir } from './liste.mjs'
import {
  anahtarlar, assertle, dize, HESAP_IZI, jsonOku, KAYIT_SURUMU, OLCUM_IZI, OZETLER, PARAM_OZETI, R, Red, SA, SINIR, satirDenetle, sha256,
  zamanMi, ZINCIRLER, zincirOku,
} from './sema.mjs'

export * from './sema.mjs'
export * from './liste.mjs'

const sayiMi = (x) => typeof x === 'number' && Number.isFinite(x) && x >= 0
const tamMi = (x) => Number.isSafeInteger(x) && x >= 0

function ozetDenetle(o, olaylar, kip) {
  const d = OZETLER.ozet
  const A = '["surum","param_ozeti","hesap_izi","olcum_izi","son_kosu","son_kosu_run_id","kontrol","pencere_baslangici","olcum","bakis"]'
  if (anahtarlar(o) !== A || o.surum !== KAYIT_SURUMU || o.param_ozeti !== PARAM_OZETI || o.hesap_izi !== HESAP_IZI || o.olcum_izi !== OLCUM_IZI) throw new Red('E-SEMA', d)
  if (!zamanMi(o.son_kosu) || !dize(o.son_kosu_run_id, R.run)) throw new Red('E-SEMA', d)
  if (!(kip === 'aday' ? o.kontrol === null : [null, 'yesil', 'kirmizi'].includes(o.kontrol))) throw new Red('E-SEMA', d)
  const p = olaylar.find((x) => x.tur === 'pencere_baslangici')
  if (o.pencere_baslangici !== (p ? p.zaman : null)) throw new Red('E-SAYI', d)
  const m = o.olcum
  if (!m || anahtarlar(m) !== '["sonuclanan","kapsam","tablo","iy_dusen","saat","fark"]' || !tamMi(m.sonuclanan) || !tamMi(m.iy_dusen)) throw new Red('E-SEMA', d)
  if (anahtarlar(m.kapsam) !== '["alinamadi","yetersiz","satirsiz","sayilmayan","gecersiz"]' || !Object.values(m.kapsam).every(tamMi)) throw new Red('E-SEMA', d)
  const t = m.tablo
  if (t !== null) {
    if (anahtarlar(t) !== '["mac","secim","gerceklesen","lig_gerceklesen","ucu_birden","hesap_ort","bantlar"]') throw new Red('E-SEMA', d)
    if (![t.mac, t.secim, t.gerceklesen, t.lig_gerceklesen, t.ucu_birden].every(tamMi) || !sayiMi(t.hesap_ort) || t.hesap_ort > 1) throw new Red('E-SEMA', d)
    if (t.gerceklesen > t.secim || t.lig_gerceklesen > t.secim || t.ucu_birden > t.mac || t.mac > m.sonuclanan || m.sonuclanan < 30) throw new Red('E-SAYI', d)
    if (!Array.isArray(t.bantlar) || t.bantlar.length > 10) throw new Red('E-SEMA', d)
    for (const b of t.bantlar)
      if (anahtarlar(b) !== '["alt","ust","n","gerceklesen","hesap_ort","az_veri"]' || !tamMi(b.n) || !tamMi(b.gerceklesen) || b.gerceklesen > b.n || !(b.hesap_ort === null || (sayiMi(b.hesap_ort) && b.hesap_ort <= 1)) || typeof b.az_veri !== 'boolean')
        throw new Red('E-SAYI', d)
  } else if (m.sonuclanan >= 30) throw new Red('E-SAYI', d)
  if (m.saat !== null && (anahtarlar(m.saat) !== '["en_az","a","b"]' || !(tamMi(m.saat.en_az) && m.saat.en_az >= 2 && m.saat.en_az <= m.saat.a && m.saat.a <= m.saat.b && m.saat.b <= 36)))
    throw new Red('E-SAYI', d)
  if (m.fark !== null && (anahtarlar(m.fark) !== '["ortalama","ilk3_farkli","mac"]' || !sayiMi(m.fark.ortalama) || !tamMi(m.fark.mac) || !tamMi(m.fark.ilk3_farkli) || m.fark.ilk3_farkli > m.fark.mac))
    throw new Red('E-SAYI', d)
  const b = olaylar.find((x) => x.tur === 'bakis')
  if (JSON.stringify(o.bakis) !== JSON.stringify(b ? { ...b.icerik, zaman: b.zaman, run_id: b.run_id } : null)) throw new Red('E-SAYI', d)
}

/** Oynanmış sayılan sonuç durumları (sonucu bilinen maç). */
const OYNANMIS = ['saha', 'duzeltme', 'yarida_tamamlandi']

/**
 * Seçici iptal (Y-1): sonucu görülen maçın satırı iptal edilemez. İptal edilen satırın planlı saatinin ±24 sa içinde oynanmış
 * sonucu olan maçta, iptal o sonucun başlamasından en geç 2 sa önce yazılmamışsa (`kayit_zamani ≥ baslama − 2 sa`) kayıt reddedilir
 * (iki kipte bütün kayıt). Maçtan önce yazılmış meşru iptal (çift erteleme, kaynağın geçici tarih kayması) sonuç sonradan gelse de
 * geçer.
 */
function seciciIptal(hesaplar, sonuclar) {
  const ozetle = new Map(hesaplar.map((s) => [s.ozet, s]))
  hesaplar.forEach((s, i) => {
    if (s.tur !== 'iptal') return
    const planli = Date.parse(ozetle.get(s.iptal_edilen)?.baslama_planli ?? s.baslama_planli)
    const yazim = Date.parse(s.kayit_zamani)
    const oynanmis = sonuclar.some(
      (r) => r.mac_id === s.mac_id && OYNANMIS.includes(r.durum) && Math.abs(Date.parse(r.baslama) - planli) <= 24 * SA && yazim >= Date.parse(r.baslama) - 2 * SA,
    )
    if (oynanmis) throw new Red('E-IPTAL', ZINCIRLER.hesaplar, i + 1)
  })
}

// ── Bakış (Y-2) ────────────────────────────────────────────────────────────────────────────────────────────────────
// Bakış ölçülerini burada TÜRETMEYİZ (ölçüler ve bantlar `kayit-yeniden.yml`'de yeniden üretilir). Burada: rapor yalnız
// yazıcının şablonundaki satırlardan oluşur (serbest metin, bağlantı, işaretleme yok), içerik raporla aynıdır, rapordaki sayılardan
// türeyen (a), (b), (c) ve sonuç tutarlıdır, ve kayıtta hesabı ve sonucu olan en az 300 maç vardır.

/** Raporun sabit anlam satırı; uygulamadaki `lib/kayit/bakis.ts` `BAKIS_ANLAMI` ile aynı (test eder). */
export const BAKIS_ANLAMI =
  '"geçti" yalnız bu 300 maçta önceden yazılmış ölçütlerin (a, b, c, kapsama, duyarlılık, tanık) sağlandığını söyler; bahis oranıyla kıyas değildir, gelecek maçlar için güvence değildir. Sayıların adı yine "hesap"tır.'
export const BAKIS_RAPOR_SINIRI = 64 * 1024
export const BAKIS_N = 300

const F4 = '(\\d\\.\\d{4})'
const F6 = '(-?\\d+\\.\\d{6})'
const SAY = '(0|[1-9]\\d{0,8})'
const IDLER = '(yok|\\d{1,12}(?:, \\d{1,12})*)'
const D = (x) => new RegExp(`^${x}$`)
/** Şablon: [düzenli ifade] sırayla; bant satırları 1–10 arası. */
const UST = [
  D('# Bakış 1 — pazar-yuzdesi-v1'),
  D(''),
  D(`- n: 300 · son maç: (\\d{1,12}) · başlama: (\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}Z)`),
  D(`- kapsama: ${F4} \\(paydada geçerli hesabı olmayan ${SAY}\\) · duyarlılık Δ alt uç: ${F6}`),
  D(`- geçersiz satır: ${SAY} · tanıklı oran: ${F4}`),
  D(`- kontrol edilmemiş 3-0 / 0-3 \\(kaynaktaki sonuçla sayıldı\\): ${IDLER}`),
  D(`- çözülmemiş \\(örneklem dışı\\): ${IDLER}`),
  D(`- İY bilinmediği için ilk 3–T2 kıyasından düşen: ${SAY}`),
  D(`- Brier\\(T1\\): ${F6} · Brier\\(hesap\\): ${F6} · Δ: ${F6} · %95 aralık: \\[${F6}, ${F6}\\]`),
  D(`- ilk 3: ${SAY} · T2: ${SAY}`),
  D(''),
  D('\\| bant \\| n \\| hesap ort\\. \\| gerçekleşen \\| %95 aralık \\| içinde \\|'),
  D('\\|---\\|---\\|---\\|---\\|---\\|---\\|'),
]
const BANT = D(`\\| (\\d{1,3})–(\\d{1,3}) \\| ${SAY} \\| ${F4} \\| ${F4} \\| \\[${F4}, ${F4}\\] \\| (az veri|evet|hayır) \\|`)
const DURUM = '(gecti|gecmedi)'
const ALT = [D(''), D(`- \\(a\\) ${DURUM} · \\(b\\) ${DURUM} · \\(c\\) ${DURUM} · sonuç: (gecti|gecmedi|harcandi_tanik|harcandi_kapsama|harcandi_gecmis)`), D(''), D(BAKIS_ANLAMI.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), D('')]

/** Yuvarlanmış eşik: değer eşiğe eşit yazılmışsa iki yanı da olabilir (uygulama tam değerle karar verir). */
const esik = (metin, sinir, ustu) => (Number(metin) === sinir ? [true, false] : [ustu(Number(metin))])

/** Uygulamanın `bakisSonucu`'yla aynı öncelik: geçmiş → tanık → kapsama → (a, b, c, duyarlılık). */
function sonucu(gecmis, tanik, kapsama, a, b, c, duy) {
  if (gecmis) return 'harcandi_gecmis'
  if (!tanik) return 'harcandi_tanik'
  if (!kapsama) return 'harcandi_kapsama'
  return a && b && c && duy ? 'gecti' : 'gecmedi'
}

/**
 * Bakış olayı ve raporu. `z`: kaydın zincir satırları (hesaplar, sonuclar, olaylar).
 * E-RAPOR: özet tutmaz, 64 KB'ı aşar ya da şablon dışı satır. E-BAKIS: içerik raporla ya da kendi içinde tutarsız, ya da kayıtta
 * hesabı ve sonucu olan 300 maç yok, ya da 300. maç (son_mac_id) onlardan biri değil.
 */
export function bakisDenetle(icerik, rapor, z) {
  const d = OZETLER.bakisRaporu
  if (typeof rapor !== 'string' || sha256(rapor) !== icerik.rapor_sha256) throw new Red('E-RAPOR', d)
  if (Buffer.byteLength(rapor, 'utf8') > BAKIS_RAPOR_SINIRI) throw new Red('E-BOYUT', d)
  const satirlar = rapor.split('\n')
  const k = satirlar.length - UST.length - ALT.length
  if (k < 1 || k > 10) throw new Red('E-RAPOR', d)
  const m = UST.map((r, i) => r.exec(satirlar[i]))
  const bant = satirlar.slice(UST.length, UST.length + k).map((x) => BANT.exec(x))
  const son = ALT.map((r, i) => r.exec(satirlar[UST.length + k + i]))
  if (![...m, ...bant, ...son].every(Boolean)) throw new Red('E-RAPOR', d)
  const [, sonMac] = m[2]
  const [, kapsama, , duy] = m[3]
  const [, , tanikli] = m[4]
  const [, , , , dAlt] = m[8]
  const [, ilk3, t2] = m[9]
  const [, a, b, c, sonuc] = son[1]
  // İçerik raporla aynı; oranlar [0, 1].
  const ayni = icerik.n === String(BAKIS_N) && icerik.son_mac_id === sonMac && icerik.kapsama === kapsama && icerik.duyarlilik === duy &&
    icerik.tanikli_oran === tanikli && icerik.a === a && icerik.b === b && icerik.c === c && icerik.sonuc === sonuc
  if (!ayni || Number(kapsama) > 1 || Number(tanikli) > 1) throw new Red('E-BAKIS', d)
  // (a): aralığın alt ucu > 0; (b): ilk 3 ≥ T2; (c): hiçbir bant "hayır" değil; bant etiketi aralıkla tutarlı.
  if (!esik(dAlt, 0, (x) => x > 0).includes(a === 'gecti')) throw new Red('E-BAKIS', d)
  if ((Number(ilk3) >= Number(t2)) !== (b === 'gecti')) throw new Red('E-BAKIS', d)
  if (bant.every((x) => x[8] !== 'hayır') !== (c === 'gecti')) throw new Red('E-BAKIS', d)
  for (const x of bant) {
    const [h, lo, hi, etiket] = [x[4], x[6], x[7], x[8]]
    const kenar = h === lo || h === hi
    const icinde = Number(h) >= Number(lo) && Number(h) <= Number(hi)
    if (Number(lo) > Number(hi) || (!kenar && ((etiket === 'evet' && !icinde) || (etiket === 'hayır' && icinde)))) throw new Red('E-BAKIS', d)
  }
  // Sonuç eşiklerden türer (tanıklı oran ve kapsama ≥ 0,9; duyarlılık alt ucu > 0).
  const gecmis = z.olaylar.some((x) => x.tur === 'gecmis_yeniden_yazildi')
  const olasi = new Set()
  for (const tk of esik(tanikli, 0.9, (x) => x >= 0.9))
    for (const kp of esik(kapsama, 0.9, (x) => x >= 0.9))
      for (const du of esik(duy, 0, (x) => x > 0)) olasi.add(sonucu(gecmis, tk, kp, a === 'gecti', b === 'gecti', c === 'gecti', du))
  if (!olasi.has(sonuc)) throw new Red('E-BAKIS', d)
  // Kayıtta hesabı ve sonucu olan en az 300 farklı maç; 300. maç onlardan biri.
  const sonuclu = new Set(z.sonuclar.map((s) => s.mac_id))
  const kume = new Set(z.hesaplar.filter((s) => s.tur === 'hesap' && sonuclu.has(s.mac_id)).map((s) => s.mac_id))
  if (kume.size < BAKIS_N || !kume.has(sonMac)) throw new Red('E-BAKIS', d)
}

// ── Bütün kayıt ────────────────────────────────────────────────────────────────────────────────────────────────────

/** Bir kayıt klasörünü (ya da aday klasörünü) denetler; geçerse okunan satırları döner. */
export function kayitDenetle(oku, kip) {
  const z = {}
  for (const [ad, dosya] of Object.entries(ZINCIRLER)) {
    z[ad] = zincirOku(oku(dosya), dosya).satirlar
    z[ad].forEach((s, i) => assertle(satirDenetle(ad, s), 'E-SEMA', dosya, i + 1))
  }
  tekSatir(z.hesaplar)
  seciciIptal(z.hesaplar, z.sonuclar)
  const pencere = z.olaylar.filter((x) => x.tur === 'pencere_baslangici')
  if (pencere.length > 1 || (pencere.length === 1 && z.olaylar[0].tur !== 'pencere_baslangici')) throw new Red('E-OLAY', ZINCIRLER.olaylar)
  if (z.olaylar.filter((x) => x.tur === 'bakis').length > 1) throw new Red('E-OLAY', ZINCIRLER.olaylar)
  const hesapli = new Set(z.hesaplar.filter((s) => s.tur === 'hesap').map((s) => s.mac_id))
  z.fark.forEach((f, i) => assertle(hesapli.has(f.mac_id), 'E-SAYI', ZINCIRLER.fark, i + 1))
  const tanik = new Map(z.tanik.map((t) => [t.run_id, t]))
  const gunler = new Set()
  z.listeler.forEach((l, i) => {
    if (gunler.has(l.islem_gunu)) throw new Red('E-LISTE-GUN', ZINCIRLER.listeler, i + 1)
    gunler.add(l.islem_gunu)
    listeSatiriDenetle(l, i, z.hesaplar, tanik)
  })
  for (const [ad, dosya] of Object.entries(OZETLER)) {
    if (ad === 'bakisRaporu') continue
    const metin = oku(dosya)
    if (metin === '') {
      if (z.olaylar.length > 0) throw new Red('E-EKSIK', dosya)
      continue
    }
    if (Buffer.byteLength(metin, 'utf8') > SINIR[dosya] || !metin.endsWith('\n')) throw new Red('E-BOYUT', dosya)
    const o = jsonOku(metin, dosya, 0)
    if (JSON.stringify(o) + '\n' !== metin) throw new Red('E-KANONIK', dosya)
    if (ad === 'ozet') ozetDenetle(o, z.olaylar, kip)
    else listeOzetiDenetle(o, z.hesaplar, tanik, kip)
  }
  const b = z.olaylar.find((x) => x.tur === 'bakis')
  const rapor = oku(OZETLER.bakisRaporu)
  if (b) bakisDenetle(b.icerik, rapor, z)
  else if (rapor !== '') throw new Red('E-RAPOR', OZETLER.bakisRaporu)
  return z
}

const dosyaMi = (p) => existsSync(p) && statSync(p).isFile()
const okuyucu = (kok) => (d) => (dosyaMi(join(kok, d)) ? readFileSync(join(kok, d), 'utf8') : '')

/** Yeni satırın zamanı (dosyaya göre alan). */
const ZAMAN_ALANI = { hesaplar: 'kayit_zamani', sonuclar: 'eklenme_zamani', fark: 'zaman', hukmen: 'eklenme_zamani', olaylar: 'zaman', listeler: 'kayit_zamani' }
/** Koşu başlangıcından önce kabul edilen pay (saat farkı) ve şimdiden sonra kabul edilen pay. */
const ONCE_PAY = 5 * 60_000
const SONRA_PAY = 60_000

/**
 * Koşu bağı (B-1): adayın eski kayda eklediği her satır bu koşunun `run_id`'sini ve [başlangıç − 5 dk, şimdi + 1 dk] aralığında bir
 * zamanı taşır; yeni hesap satırı pencerede yazılmıştır (başlamaya 2 saatten fazla, 36 saatten az). Özetler de bu koşuya aittir.
 */
function kosuBagi(eski, aday, kosu) {
  const alt = Date.parse(kosu.baslangic) - ONCE_PAY
  const ust = kosu.simdi + SONRA_PAY
  const aralikta = (t) => zamanMi(t) && Date.parse(t) >= alt && Date.parse(t) <= ust
  for (const [ad, alan] of Object.entries(ZAMAN_ALANI)) {
    const dosya = ZINCIRLER[ad]
    const once = eski(dosya).split('\n').filter(Boolean).length
    aday(dosya).split('\n').filter(Boolean).slice(once).forEach((m, i) => {
      const s = jsonOku(m, dosya, once + i + 1)
      assertle(s.run_id === kosu.run_id, 'E-KOSU-BAG', dosya, once + i + 1)
      assertle(aralikta(s[alan]), 'E-ZAMAN', dosya, once + i + 1)
      if (ad === 'hesaplar' && s.tur !== 'iptal') {
        const kalan = Date.parse(s.baslama_planli) - Date.parse(s.kayit_zamani)
        assertle(kalan > 2 * SA && kalan <= 36 * SA + SONRA_PAY, 'E-PENCERE', dosya, once + i + 1)
      }
    })
  }
  const ozet = aday(OZETLER.ozet)
  if (ozet !== '') {
    const o = jsonOku(ozet, OZETLER.ozet, 0)
    assertle(o.son_kosu_run_id === kosu.run_id, 'E-KOSU-BAG', OZETLER.ozet)
    assertle(aralikta(o.son_kosu), 'E-ZAMAN', OZETLER.ozet)
  }
  const liste = aday(OZETLER.listeOzeti)
  if (liste !== '') assertle(aralikta(jsonOku(liste, OZETLER.listeOzeti, 0).son_kosu), 'E-ZAMAN', OZETLER.listeOzeti)
}

/**
 * Aday: her zincir dosyasında eski hal yeninin bayt öneki; tanık dosyasına aday dokunmaz; hükmen satırları yalnız eski kayıttaki
 * taleplerden ve her talep bir kez; aday bu koşunun ilk denemesinin ürünüdür (`kosu.json`) ve koşuya bağlıdır; bütün aday geçerli.
 * kosu: { run_id, run_attempt, baslangic (ISO), simdi (ms, varsayılan şimdi) }
 */
export function adayDenetle(eskiKok, adayKok, kosu) {
  if (!kosu || !dize(kosu.run_id, R.run) || !zamanMi(kosu.baslangic)) throw new Red('E-ARGUMAN')
  const k = { ...kosu, simdi: kosu.simdi ?? Date.now() }
  const eski = okuyucu(eskiKok)
  const aday = okuyucu(adayKok)
  if (k.run_attempt !== '1') throw new Red('E-KOSU')
  let bilgi = null
  try {
    bilgi = JSON.parse(aday('kosu.json'))
  } catch {}
  if (!bilgi || anahtarlar(bilgi) !== '["run_id","run_attempt"]' || bilgi.run_id !== k.run_id || bilgi.run_attempt !== '1') throw new Red('E-KOSU', 'kosu.json')
  for (const dosya of Object.values(ZINCIRLER)) if (!aday(dosya).startsWith(eski(dosya))) throw new Red('E-ONEK', dosya)
  if (aday(ZINCIRLER.tanik) !== eski(ZINCIRLER.tanik)) throw new Red('E-TANIK', ZINCIRLER.tanik)
  if (existsSync(join(adayKok, 'girdi'))) throw new Red('E-DOSYA', 'girdi')
  if (eski(OZETLER.bakisRaporu) !== '' && aday(OZETLER.bakisRaporu) !== eski(OZETLER.bakisRaporu)) throw new Red('E-RAPOR', OZETLER.bakisRaporu)
  // Hükmen satırları yalnız eski kayıttaki taleplerden; her talep kayıtta en çok bir kez.
  const talepAnahtari = (s) => {
    const { eklenme_zamani: _e, run_id: _r, onceki_ozet: _o, ozet: _z, ...talep } = s
    return JSON.stringify(talep)
  }
  const talepler = new Set()
  for (const s of eski('girdi/hukmen-talep.jsonl').split('\n').filter(Boolean)) {
    try {
      talepler.add(JSON.stringify(JSON.parse(s)))
    } catch {} // okunamayan talep aktarılamaz; yazıcı da reddeder
  }
  const aktarilmis = new Set(eski(ZINCIRLER.hukmen).split('\n').filter(Boolean).map((s) => talepAnahtari(JSON.parse(s))))
  const yeniHukmen = aday(ZINCIRLER.hukmen).slice(eski(ZINCIRLER.hukmen).length).split('\n').filter(Boolean)
  for (const s of yeniHukmen) {
    const t = talepAnahtari(jsonOku(s, ZINCIRLER.hukmen, 0))
    if (!talepler.has(t) || aktarilmis.has(t)) throw new Red('E-HUKMEN', ZINCIRLER.hukmen)
    aktarilmis.add(t)
  }
  const z = kayitDenetle(aday, 'aday')
  kosuBagi(eski, aday, k)
  return z
}

/** Bütün kayıt. Yol yoksa `E-YOL`; kayıt dosyalarının hiçbiri yoksa `bos` (kayıt başlamamış). */
export function kontrolDenetle(kok) {
  if (!existsSync(kok) || !statSync(kok).isDirectory()) throw new Red('E-YOL')
  const dosyalar = [...Object.values(ZINCIRLER), OZETLER.ozet, OZETLER.listeOzeti]
  if (!dosyalar.some((d) => dosyaMi(join(kok, d)))) return { bos: true }
  kayitDenetle(okuyucu(kok), 'kontrol')
  return { bos: false }
}

function ana(argv) {
  try {
    if (argv[0] === 'aday' && argv.length === 6) {
      adayDenetle(argv[1], argv[2], { run_id: argv[3], run_attempt: argv[4], baslangic: argv[5] })
      console.log('TAMAM')
    } else if (argv[0] === 'kontrol' && argv.length === 2) console.log(kontrolDenetle(argv[1]).bos ? 'BOS' : 'TAMAM')
    else throw new Red('E-ARGUMAN')
    return 0
  } catch (e) {
    if (e instanceof Red) console.log(`${e.kod}${e.dosya ? ` ${e.dosya}` : ''}${e.satir ? `:${e.satir}` : ''}`)
    else console.log('E-BEKLENMEYEN')
    return 1
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(ana(process.argv.slice(2)))
