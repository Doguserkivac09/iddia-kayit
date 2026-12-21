// Bağımsız doğrulayıcı — şema ve zincir (spec 2026-12-21-ileriye-donuk-kayit §2.1, §4). YALNIZ Node yerleşikleri.
// Sabitler, satır şemaları (tür başına kesin), olay içerikleri, satır boyut sınırı, hesap dizilerinin iç tutarlılığı, zincir okuma.
// Hata: Red(kod, dosya, satır); satır içeriği hiçbir yerde basılmaz.
import { createHash } from 'node:crypto'

export const PARAM_OZETI = 'e7a08238b825a81375272a5a2cb4a74d09f597469f92837017e54d557290a680'
export const HESAP_IZI = '73702d96d74b1396fc1abc835de98686b138fbfc10e5b540eb6ec0b133746032'
export const OLCUM_IZI = '37d46b90799afb9e00d917d17af6a87e13f2903c00622ca1c704eaa4a20ba740'
export const KAYIT_SURUMU = 'pazar-yuzdesi-v1'
export const LISTE_SURUMU = 'bugun-liste-v1'
export const LIGLER = ['tur.1', 'eng.1', 'esp.1', 'ger.1', 'ita.1', 'fra.1', 'por.1', 'ned.1']
export const SECENEKLER = ['msEv', 'msBerabere', 'msDep', 'csEvYenilmez', 'csDepYenilmez', 'csBeraberlikYok', 'golEnAz2', 'golEnCok1', 'golEnAz3', 'golEnCok2', 'golEnAz4', 'golEnCok3', 'ikisiDeGol', 'enAzBiriGolsuz', 'iyEv', 'iyBerabere', 'iyDep', 'iyGolEnAz1', 'iyGolsuz', 'iyGolEnAz2', 'iyGolEnCok1']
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
export const ZINCIRLER = {
  hesaplar: 'pazar/hesaplar.jsonl',
  sonuclar: 'pazar/sonuclar.jsonl',
  fark: 'pazar/fark.jsonl',
  hukmen: 'pazar/hukmen.jsonl',
  tanik: 'pazar/tanik.jsonl',
  olaylar: 'pazar/olaylar.jsonl',
  listeler: 'gunun/listeler.jsonl',
}
export const OZETLER = { ozet: 'ozet-v1.json', listeOzeti: 'gunun/liste-ozet-v1.json', bakisRaporu: 'rapor/bakis-1.md' }
export const SINIR = { 'ozet-v1.json': 64 * 1024, 'gunun/liste-ozet-v1.json': 256 * 1024 }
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

/** Aynı olayın tümleyen seçenekleri (SECENEKLER sırasında indeks): toplamları 1 (6 basamak yuvarlama payıyla). */
export const TUMLEYENLER = [[0, 1, 2], [2, 3], [0, 4], [1, 5], [6, 7], [8, 9], [10, 11], [12, 13], [14, 15, 16], [17, 18], [19, 20]]
const PAY = 5e-6
/** Dizi iç tutarlılığı: her tümleyen kümede değerler ya hep null ya hep dolu; doluysa toplam 1 ± pay. */
export const tutarli = (d) =>
  TUMLEYENLER.every((k) => k.every((i) => d[i] === null) || (k.every((i) => d[i] !== null) && Math.abs(k.reduce((t, i) => t + Number(d[i]), 0) - 1) <= PAY))
/** İlk 3 hesap değerine göre azalmaz ve birincisi dizinin en büyüğü. */
export const ilkUcSirali = (d, ilk3) => {
  const v = ilk3.map((k) => Number(d[SECENEKLER.indexOf(k)]))
  return v[0] >= v[1] && v[1] >= v[2] && d.every((x) => x === null || Number(x) <= v[0])
}
const p6Dizi = (d) => Array.isArray(d) && d.length === 21 && d.every((x) => x === null || dize(x, R.p6))
const ucluSecim = (d) => Array.isArray(d) && d.length === 3 && new Set(d).size === 3 && d.every((x) => SECENEKLER.includes(x))
const ikili = (v) => v === null || (Array.isArray(v) && v.length === 2 && v.every((x) => dize(x, R.gol)))

export function satirDenetle(tip, s) {
  const ortak = () =>
    s.surum === KAYIT_SURUMU && dize(s.mac_id, R.id) && LIGLER.includes(s.lig) && dize(s.ev_id, R.id) && dize(s.dep_id, R.id) &&
    zamanMi(s.baslama_planli) && zamanMi(s.kayit_zamani) && dize(s.run_id, R.run) && dize(s.kod_sha, R.hex40)
  switch (tip) {
    case 'hesaplar': {
      const a = ALANLAR[s.tur]
      if (!a || anahtarlar(s) !== JSON.stringify(a) || !ortak()) return false
      if (s.tur === 'hesap') {
        const bos = (d) => d.map((x) => x === null).join()
        return (
          p6Dizi(s.hesap) && p6Dizi(s.ortalama) && p6Dizi(s.poisson) && p6Dizi(s.t1) && bos(s.hesap) === bos(s.ortalama) &&
          bos(s.hesap) === bos(s.poisson) && bos(s.hesap) === bos(s.t1) && ucluSecim(s.ilk3) && ucluSecim(s.t2) &&
          s.ilk3.every((k) => s.hesap[SECENEKLER.indexOf(k)] !== null) && ['hesap', 'ortalama', 'poisson', 't1'].every((a) => tutarli(s[a])) &&
          ilkUcSirali(s.hesap, s.ilk3) && dize(s.girdi_ozeti, R.hex64) &&
          s.param_ozeti === PARAM_OZETI && s.hesap_izi === HESAP_IZI
        )
      }
      if (s.tur === 'hesapsiz') return ['yetersiz', 'alinamadi'].includes(s.neden) && s.param_ozeti === PARAM_OZETI && s.hesap_izi === HESAP_IZI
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
      return anahtarlar(s) === JSON.stringify(ALANLAR.olay) && dize(s.run_id, R.run) && zamanMi(s.zaman) && olayIcerigi(s)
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

export const BAKIS_ALANLARI = ['n', 'son_mac_id', 'kapsama', 'duyarlilik', 'tanikli_oran', 'a', 'b', 'c', 'sonuc', 'rapor_sha256']
export const PENCERE_ALANLARI = ['ek_md_sha256', 'ek_json_sha256', 'param_ozeti', 'hesap_izi', 'olcum_izi', 'olcum_blob', 'bakis_blob', 'kod_sha']

export function olayIcerigi(s) {
  const i = s.icerik
  if (!i || typeof i !== 'object' || Array.isArray(i)) return false
  if (s.tur === 'pencere_baslangici')
    return (
      anahtarlar(i) === JSON.stringify(PENCERE_ALANLARI) && dize(i.ek_md_sha256, R.hex64) && dize(i.ek_json_sha256, R.hex64) &&
      i.param_ozeti === PARAM_OZETI && i.hesap_izi === HESAP_IZI && i.olcum_izi === OLCUM_IZI && dize(i.olcum_blob, R.hex40) &&
      dize(i.bakis_blob, R.hex40) && dize(i.kod_sha, R.hex40)
    )
  if (s.tur === 'bakis')
    return (
      anahtarlar(i) === JSON.stringify(BAKIS_ALANLARI) && i.n === '300' && dize(i.son_mac_id, R.id) && /^[01]\.\d{4}$/.test(i.kapsama) &&
      /^-?\d\.\d{6}$/.test(i.duyarlilik) && /^[01]\.\d{4}$/.test(i.tanikli_oran) && ['a', 'b', 'c'].every((k) => ['gecti', 'gecmedi'].includes(i[k])) &&
      ['gecti', 'gecmedi', 'harcandi_tanik', 'harcandi_kapsama', 'harcandi_gecmis'].includes(i.sonuc) && dize(i.rapor_sha256, R.hex64)
    )
  // Kalp atışının içeriği boştur. `gecmis_yeniden_yazildi` ve `surum_acildi` için şema henüz tanımlı değil: tanımlanana kadar
  // reddedilir (serbest metin ya da bağlantı kayda giremez).
  if (s.tur === 'kalp') return anahtarlar(i) === '[]'
  return false
}

