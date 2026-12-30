// Bağımsız doğrulayıcı — şema ve zincir (spec 2026-12-21-ileriye-donuk-kayit §2.1, §4; çok sürüm spec 2026-12-26-kayit-v2-gol
// §2.1, §2.2, §2.6). YALNIZ Node yerleşikleri. Ortak ve sürüm başına dosya yolları, satır şemaları (tür başına kesin; hesap satırı
// sürüm tablosuyla), olay içerikleri, satır boyut sınırı, hesap dizilerinin iç tutarlılığı, zincir okuma.
// Hata: Red(kod, dosya, satır); satır içeriği hiçbir yerde basılmaz.
import { createHash } from 'node:crypto'

import { ilkUcDenetle, surumBul } from './surumler.mjs'

export const LISTE_SURUMU = 'bugun-liste-v1'
export const LIGLER = ['tur.1', 'eng.1', 'esp.1', 'ger.1', 'ita.1', 'fra.1', 'por.1', 'ned.1']
export const SIFIR = '0'.repeat(64)
export const SA = 3_600_000

export const ALANLAR = {
  hesap: ['surum', 'tur', 'mac_id', 'lig', 'ev_id', 'dep_id', 'baslama_planli', 'kayit_zamani', 'run_id', 'hesap', 'ortalama', 'poisson', 't1', 'ilk3', 't2', 'girdi_ozeti', 'param_ozeti', 'hesap_izi', 'kod_sha', 'onceki_ozet', 'ozet'],
  hesapsiz: ['surum', 'tur', 'mac_id', 'lig', 'ev_id', 'dep_id', 'baslama_planli', 'kayit_zamani', 'run_id', 'neden', 'param_ozeti', 'hesap_izi', 'kod_sha', 'onceki_ozet', 'ozet'],
  iptal: ['surum', 'tur', 'mac_id', 'lig', 'ev_id', 'dep_id', 'baslama_planli', 'kayit_zamani', 'run_id', 'iptal_edilen', 'kod_sha', 'onceki_ozet', 'ozet'],
  sonuc: ['mac_id', 'lig', 'ev_id', 'dep_id', 'skor_90', 'iy_skor', 'baslama', 'durum', 'gol_olayi', 'eklenme_zamani', 'run_id', 'onceki_ozet', 'ozet'],
  fark: ['mac_id', 'run_id', 'zaman', 'kalan_sa', 'en_buyuk_puan_farki', 'ilk3_ayni', 'onceki_ozet', 'ozet'],
  hukmen: ['tarih', 'ev_id', 'dep_id', 'mac_id', 'tur', 'saha_skoru', 'masa_skoru', 'kaynak', 'talep_zamani', 'eklenme_zamani', 'run_id', 'onceki_ozet', 'ozet'],
  tanik: ['run_id', 'event', 'run_attempt', 'status', 'conclusion', 'created_at', 'updated_at', 'head_sha', 'tanik_run_id', 'tanik_zamani', 'onceki_ozet', 'ozet'],
  olay: ['tur', 'run_id', 'zaman', 'icerik', 'onceki_ozet', 'ozet'],
  liste: ['surum', 'islem_gunu', 'kayit_zamani', 'run_id', 'mac_idleri', 'hesap_ozetleri', 'dusen', 'kod_sha', 'onceki_ozet', 'ozet'],
}
/** Ortak zincir dosyaları (tek kopya). */
export const ORTAK = {
  sonuclar: 'pazar/sonuclar.jsonl',
  hukmen: 'pazar/hukmen.jsonl',
  tanik: 'pazar/tanik.jsonl',
  olaylar: 'pazar/olaylar.jsonl',
}
export const TALEP = 'girdi/hukmen-talep.jsonl'
/** Tek sürüm düzeninin hesap dosyası; çok sürüm düzeninde bulunmamalı (`E-DOSYA`). */
export const ESKI_HESAP = 'pazar/hesaplar.jsonl'
/** Sürümün dosyaları; ad yalnız tablodan (yol girdiden kurulmaz). */
export function surumYollari(s) {
  if (!/^[a-z0-9-]{1,64}$/.test(s)) throw new Red('E-SURUM')
  const k = `surum/${s}`
  return {
    hesaplar: `${k}/hesaplar.jsonl`,
    fark: `${k}/fark.jsonl`,
    listeler: `${k}/listeler.jsonl`,
    ozet: `${k}/ozet.json`,
    listeOzeti: `${k}/liste-ozet.json`,
    bakislar: [1, 2, 3].map((i) => `${k}/rapor/bakis-${i}.md`),
    h2Bakislar: [1, 2, 3].map((i) => `${k}/rapor/h2-bakis-${i}.md`),
  }
}
/** Kayda yazılabilen bütün yollar (aday listesi; `kaydet.yml` kopyalama listesi bununla aynı). */
export const kayitYollari = (tablo) => [
  ...Object.values(ORTAK),
  ...tablo.flatMap((t) => {
    const d = surumYollari(t.surum)
    return [d.hesaplar, d.fark, d.listeler, d.ozet, d.listeOzeti, ...d.bakislar, ...d.h2Bakislar]
  }),
]
export const SINIR = { ozet: 64 * 1024, listeOzeti: 256 * 1024 }
/** Zincir satırı başına üst sınır (bayt). En uzun meşru satır (günün listesi) birkaç KB'tır. */
export const SATIR_SINIRI = 16 * 1024

export class Red extends Error {
  constructor(kod, dosya = '', satir = 0) {
    super(kod)
    Object.assign(this, { kod, dosya, satir })
  }
}

export const sha256 = (s) => createHash('sha256').update(s).digest('hex')
export function assertle(kosul, kod, dosya, satir) {
  if (!kosul) throw new Red(kod, dosya, satir)
}
export function jsonOku(m, dosya, satir) {
  try {
    return JSON.parse(m)
  } catch {
    throw new Red('E-JSON', dosya, satir)
  }
}
export const anahtarlar = (o) => JSON.stringify(Object.keys(o))

export const R = {
  id: /^\d{1,12}$/,
  run: /^\d{1,20}$/,
  zaman: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/,
  gun: /^\d{4}-\d{2}-\d{2}$/,
  hex64: /^[0-9a-f]{64}$/,
  hex40: /^[0-9a-f]{40}$/,
  p6: /^(0\.\d{6}|1\.000000)$/,
  tam: /^(0|[1-9]\d{0,8})$/,
  gol: /^\d{1,2}$/,
}
export const dize = (v, r) => typeof v === 'string' && r.test(v)
export const zamanMi = (v) => dize(v, R.zaman) && !Number.isNaN(Date.parse(v))

/** Zincir dosyası: kanonik satır, `onceki_ozet` zinciri, `ozet`. Hata: Red(kod, dosya, satır). */
export function zincirOku(metin, dosya) {
  if (metin === '') return { satirlar: [], bas: SIFIR }
  if (!metin.endsWith('\n') || metin.includes('\r')) throw new Red('E-SATIR-SONU', dosya, 0)
  const satirlar = []
  let onceki = SIFIR
  const parca = metin.slice(0, -1).split('\n')
  for (let i = 0; i < parca.length; i++) {
    if (Buffer.byteLength(parca[i], 'utf8') > SATIR_SINIRI) throw new Red('E-BOYUT', dosya, i + 1)
    const n = jsonOku(parca[i], dosya, i + 1)
    if (!n || typeof n !== 'object' || Array.isArray(n) || JSON.stringify(n) !== parca[i]) throw new Red('E-KANONIK', dosya, i + 1)
    if (n.onceki_ozet !== onceki) throw new Red('E-ZINCIR', dosya, i + 1)
    const { ozet, ...ozetsiz } = n
    if (Object.keys(n).at(-1) !== 'ozet' || sha256(JSON.stringify(ozetsiz)) !== ozet) throw new Red('E-OZET', dosya, i + 1)
    satirlar.push(n)
    onceki = ozet
  }
  return { satirlar, bas: onceki }
}

/** Satıra zincir alanlarını ekler (yazıcı ile aynı bayt). */
export function zincirSatiri(onceki, govde) {
  const ozetsiz = { ...govde, onceki_ozet: onceki }
  const n = { ...ozetsiz, ozet: sha256(JSON.stringify(ozetsiz)) }
  return { nesne: n, metin: JSON.stringify(n) }
}

const PAY = 5e-6
/** Dizi iç tutarlılığı: her tümleyen kümede değerler ya hep null ya hep dolu; doluysa toplam 1 ± pay. */
export const tutarli = (d, T) =>
  T.tumleyenler.every((k) => k.every((i) => d[i] === null) || (k.every((i) => d[i] !== null) && Math.abs(k.reduce((t, i) => t + Number(d[i]), 0) - 1) <= PAY))
const p6Dizi = (d, T) => Array.isArray(d) && d.length === T.secenekler.length && d.every((x) => x === null || dize(x, R.p6))
const ikili = (v) => v === null || (Array.isArray(v) && v.length === 2 && v.every((x) => dize(x, R.gol)))

/** Satır şeması. `T`: hesap ve liste satırları için sürüm tablosu satırı (sürüm dosyasının sahibi). */
export function satirDenetle(tip, s, T = null) {
  const ortak = () =>
    T !== null && s.surum === T.surum && dize(s.mac_id, R.id) && LIGLER.includes(s.lig) && dize(s.ev_id, R.id) && dize(s.dep_id, R.id) &&
    zamanMi(s.baslama_planli) && zamanMi(s.kayit_zamani) && dize(s.run_id, R.run) && dize(s.kod_sha, R.hex40)
  switch (tip) {
    case 'hesaplar': {
      // Hesap satırının alanları sürümün tablosundan (v3: `ortalama` ve `poisson` yok); öteki türler ortak.
      const a = s.tur === 'hesap' && T !== null ? T.alanlar.hesap : ALANLAR[s.tur]
      if (!a || anahtarlar(s) !== JSON.stringify(a) || !ortak()) return false
      const sabit = () => s.param_ozeti === T.param_ozeti && s.hesap_izi === T.hesap_izi
      if (s.tur === 'hesap') {
        const bos = (d) => d.map((x) => x === null).join()
        const diziler = ['hesap', 'ortalama', 'poisson', 't1'].filter((x) => a.includes(x))
        return (
          diziler.every((x) => p6Dizi(s[x], T)) && diziler.every((x) => bos(s[x]) === bos(s.hesap)) && diziler.every((x) => tutarli(s[x], T)) &&
          ilkUcDenetle(s.ilk3, s.hesap, T.ilk3, T) && ilkUcDenetle(s.t2, s.t1, T.t2, T) && dize(s.girdi_ozeti, R.hex64) && sabit()
        )
      }
      if (s.tur === 'hesapsiz') return ['yetersiz', 'alinamadi'].includes(s.neden) && sabit()
      return dize(s.iptal_edilen, R.hex64)
    }
    case 'sonuclar': {
      if (anahtarlar(s) !== JSON.stringify(ALANLAR.sonuc)) return false
      const sayisiz = s.durum === 'iptal' || s.durum === 'yarida_kaldi'
      return (
        dize(s.mac_id, R.id) && LIGLER.includes(s.lig) && dize(s.ev_id, R.id) && dize(s.dep_id, R.id) && zamanMi(s.baslama) &&
        ['saha', 'yarida_tamamlandi', 'yarida_kaldi', 'iptal', 'duzeltme'].includes(s.durum) && ikili(s.skor_90) && ikili(s.iy_skor) &&
        ikili(s.gol_olayi) && (sayisiz ? s.skor_90 === null && s.iy_skor === null && s.gol_olayi === null : s.skor_90 !== null) &&
        zamanMi(s.eklenme_zamani) && dize(s.run_id, R.run)
      )
    }
    case 'fark':
      return (
        anahtarlar(s) === JSON.stringify(ALANLAR.fark) && dize(s.mac_id, R.id) && dize(s.run_id, R.run) && zamanMi(s.zaman) &&
        dize(s.kalan_sa, R.tam) && dize(s.en_buyuk_puan_farki, R.tam) && Number(s.en_buyuk_puan_farki) <= 100 && ['0', '1'].includes(s.ilk3_ayni)
      )
    case 'hukmen':
      return (
        anahtarlar(s) === JSON.stringify(ALANLAR.hukmen) && dize(s.tarih, R.gun) && dize(s.ev_id, R.id) && dize(s.dep_id, R.id) &&
        dize(s.mac_id, R.id) && ['hukmen_oynanmadi', 'saha_sonra_hukmen', 'saha_dogrulandi'].includes(s.tur) && ikili(s.saha_skoru) &&
        ikili(s.masa_skoru) && typeof s.kaynak === 'string' && s.kaynak.length <= 200 && zamanMi(s.talep_zamani) &&
        zamanMi(s.eklenme_zamani) && dize(s.run_id, R.run)
      )
    case 'tanik':
      return (
        anahtarlar(s) === JSON.stringify(ALANLAR.tanik) && dize(s.run_id, R.run) && typeof s.event === 'string' && dize(s.run_attempt, R.tam) &&
        typeof s.status === 'string' && (s.conclusion === null || typeof s.conclusion === 'string') && zamanMi(s.created_at) &&
        zamanMi(s.updated_at) && dize(s.head_sha, R.hex40) && dize(s.tanik_run_id, R.run) && zamanMi(s.tanik_zamani)
      )
    case 'olaylar':
      return anahtarlar(s) === JSON.stringify(ALANLAR.olay) && dize(s.run_id, R.run) && zamanMi(s.zaman) && olayIcerigi(s, T ?? [])
    case 'listeler':
      return (
        anahtarlar(s) === JSON.stringify(ALANLAR.liste) && s.surum === LISTE_SURUMU && dize(s.islem_gunu, R.gun) && zamanMi(s.kayit_zamani) &&
        dize(s.run_id, R.run) && Array.isArray(s.mac_idleri) && s.mac_idleri.every((x) => dize(x, R.id)) && Array.isArray(s.hesap_ozetleri) &&
        s.hesap_ozetleri.length === s.mac_idleri.length && s.hesap_ozetleri.every((x) => dize(x, R.hex64)) && s.dusen &&
        anahtarlar(s.dusen) === '["hesapsiz","satirsiz","gecersiz"]' && Object.values(s.dusen).every((x) => dize(x, R.tam)) && dize(s.kod_sha, R.hex40)
      )
  }
  return false
}

export const PENCERE_ALANLARI = ['kod_sha', 'dogrulayici_sha256']
export const SURUM_ACILDI_ALANLARI = ['surum', 'secenek_sayisi', 'param_ozeti', 'hesap_izi', 'olcum_izi', 'muhur_zamani', 'ek_md_sha256', 'ek_json_sha256', 'dd_json_sha256', 'olcum_blob', 'bakis_blob', 'kod_sha', 'dogrulayici_sha256']
export const KAPI_ALANLARI = ['surum', 'hipotez', 'bakis_no', 'n', 'n_d', 'son_mac_id', 'kapsama', 'tanikli_oran', 'z_a', 'z_d', 'z_duy', 'c', 'kosul_a', 'kosul_b', 'kosul_c', 'kosul_d', 'kosul_duy', 'sonuc', 'rapor_sha256']
export const H2_ALANLARI = ['surum', 'hipotez', 'ortak', 'bakis_no', 'n', 'son_mac_id', 'z', 'c', 'sonuc', 'rapor_sha256']
export const SONUCLAR = ['gecti', 'surer', 'gecmedi', 'harcandi', 'olculemedi']
const Z = /^-?\d{1,2}\.\d{4}$/
const ozetNesnesi = (o) => o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length > 0 && JSON.stringify(Object.keys(o)) === JSON.stringify(Object.keys(o).sort()) &&
  Object.entries(o).every(([k, v]) => /^[a-z0-9-]{1,40}\.mjs$/.test(k) && dize(v, R.hex64))

/** Olay içeriği (tablo: sürüm tablosu). Değerlerin tabloyla ve doğrulayıcı dosyalarıyla aynılığı `dogrula.mjs`'te. */
export function olayIcerigi(s, tablo) {
  const i = s.icerik
  if (!i || typeof i !== 'object' || Array.isArray(i)) return false
  if (s.tur === 'pencere_baslangici') return anahtarlar(i) === JSON.stringify(PENCERE_ALANLARI) && dize(i.kod_sha, R.hex40) && ozetNesnesi(i.dogrulayici_sha256)
  if (s.tur === 'surum_acildi') {
    const T = surumBul(tablo, i.surum)
    return (
      anahtarlar(i) === JSON.stringify(SURUM_ACILDI_ALANLARI) && T !== null && i.secenek_sayisi === String(T.secenekler.length) &&
      i.param_ozeti === T.param_ozeti && i.hesap_izi === T.hesap_izi && i.olcum_izi === T.olcum_izi && (i.muhur_zamani === null || zamanMi(i.muhur_zamani)) &&
      ['ek_md_sha256', 'ek_json_sha256', 'dd_json_sha256'].every((k) => dize(i[k], R.hex64)) && dize(i.olcum_blob, R.hex40) &&
      dize(i.bakis_blob, R.hex40) && dize(i.kod_sha, R.hex40) && ozetNesnesi(i.dogrulayici_sha256)
    )
  }
  if (s.tur === 'bakis') {
    const T = surumBul(tablo, i.surum)
    if (!T || !['1', '2', '3'].includes(i.bakis_no)) return false
    const k = Number(i.bakis_no)
    if (i.hipotez === 'kapi')
      return (
        anahtarlar(i) === JSON.stringify(KAPI_ALANLARI) && k <= T.kapi.bakislar.length && i.n === String(T.kapi.bakislar[k - 1]) && i.c === String(T.kapi.sinirlar[k - 1]) &&
        dize(i.n_d, R.tam) && Number(i.n_d) <= Number(i.n) && dize(i.son_mac_id, R.id) && /^[01]\.\d{4}$/.test(i.kapsama) && /^[01]\.\d{4}$/.test(i.tanikli_oran) &&
        [i.z_a, i.z_d, i.z_duy].every((z) => Z.test(z)) && ['kosul_a', 'kosul_b', 'kosul_c', 'kosul_d', 'kosul_duy'].every((x) => ['gecti', 'gecmedi'].includes(i[x])) &&
        SONUCLAR.includes(i.sonuc) && dize(i.rapor_sha256, R.hex64)
      )
    if (i.hipotez === 'H2')
      return (
        anahtarlar(i) === JSON.stringify(H2_ALANLARI) && T.esli !== null && i.ortak === T.esli.ortak && k <= T.kapi.bakislar.length &&
        i.n === String(T.kapi.bakislar[k - 1]) && i.c === String(T.kapi.sinirlar[k - 1]) && dize(i.son_mac_id, R.id) && Z.test(i.z) &&
        SONUCLAR.includes(i.sonuc) && dize(i.rapor_sha256, R.hex64)
      )
    return false
  }
  // Kalp atışının içeriği boştur. `gecmis_yeniden_yazildi` için şema tanımlı değil: tanımlanana kadar reddedilir.
  if (s.tur === 'kalp') return anahtarlar(i) === '[]'
  return false
}
