// Bağımsız doğrulayıcı — sürüm kümesi ve sürüm özeti (spec 2026-12-26-kayit-v2-gol §2.2, §2.6). YALNIZ Node yerleşikleri.
// Durum (`bos` / `acik` / `kapi_bitti` / `kapali`) zincirden türer; kapanış ayrı bir olay değildir. Eşitlik (`E-SURUM-EKSIK`) yazan
// (`acik` + `kapi_bitti`) bütün sürümler arasında, koşu başına.
import { anahtarlar, dize, R, Red, zamanMi } from './sema.mjs'
import { grupla, olculenSatir } from './liste.mjs'
import { olculenMaclar, SON_SONUCLAR } from './bakis.mjs'
import { surumBul } from './surumler.mjs'

const acilis = (olaylar, s) => olaylar.find((o) => o.tur === 'surum_acildi' && o.icerik.surum === s) ?? null
const bitti = (b) => b.some((o) => SON_SONUCLAR.includes(o.icerik.sonuc))
const kapiBakislari = (olaylar, s) => olaylar.filter((o) => o.tur === 'bakis' && o.icerik.surum === s && o.icerik.hipotez === 'kapi')

/** Koşudan önceki kayıt: satır `run_id` < koşu; tanıkta tanıklayan koşu < koşu. */
export function oncesi(z, surumHesaplari, run) {
  const r = Number(run)
  const ic = (x) => x.filter((s) => Number(s.run_id) < r)
  return {
    sonuclar: ic(z.sonuclar),
    hukmen: ic(z.hukmen),
    olaylar: ic(z.olaylar),
    tanik: z.tanik.filter((t) => Number(t.tanik_run_id) < r),
    hesap: Object.fromEntries(Object.entries(surumHesaplari).map(([s, h]) => [s, ic(h)])),
  }
}

/** Sürümün durumu (uygulamanın `surumDurumu` kuralı). `k`: `oncesi(...)` biçiminde kayıt. */
export function surumDurumu(k, s, tablo) {
  const T = surumBul(tablo, s)
  if (!acilis(k.olaylar, s)) return 'bos'
  if (!bitti(kapiBakislari(k.olaylar, s))) return 'acik'
  if (!T) return 'kapali'
  const sonN = T.kapi.bakislar.at(-1)
  const olculen = (x, sinir) => {
    const a = acilis(k.olaylar, x)
    const m = olculenMaclar({ hesaplar: k.hesap[x] ?? [], sonuclar: k.sonuclar, hukmen: k.hukmen, tanik: k.tanik }, a.zaman)
    return m.filter((y) => Date.parse(y.baslama) < sinir).length
  }
  const tanimlayan = T.esli ? s : tablo.find((x) => x.esli?.ortak === s)?.surum
  // Eşli kıyası (henüz) tanımlı değil: ortağı açılmamış sürüm gibi, son bakış sayısındaki ölçülen maçla kapanır (m.15).
  if (!tanimlayan) return olculen(s, Infinity) >= sonN ? 'kapali' : 'kapi_bitti'
  const ortak = tanimlayan === s ? T.esli.ortak : tanimlayan
  if (bitti(k.olaylar.filter((o) => o.tur === 'bakis' && o.icerik.surum === tanimlayan && o.icerik.hipotez === 'H2'))) return 'kapali'
  const kapandi = (x, oteki) => {
    const a = acilis(k.olaylar, oteki)
    return bitti(kapiBakislari(k.olaylar, x)) && olculen(x, a ? Date.parse(a.zaman) : Infinity) >= sonN
  }
  if (kapandi(s, ortak)) return 'kapali'
  if (acilis(k.olaylar, ortak) && kapandi(ortak, s)) return 'kapali'
  return 'kapi_bitti'
}

/**
 * Koşu başına sürüm kümesi: koşuda satır yazan sürüm yazan kümede olmalı (`E-SURUM`); yazan sürümler arasında eşitlik
 * (`E-SURUM-EKSIK`): koşuda herhangi bir yazan sürümün iptal-dışı satır yazdığı her maç için her yazan sürümün o koşu sonunda güncel
 * ölçülen satırı vardır; bir sürümün iptali ötekinde aynı koşuda iptal ya da taze satırla eşlenir.
 * `surumSatirlari`: sürüm → { hesaplar, fark, listeler }.
 */
export function kumeDenetle(z, surumSatirlari, tablo, yollar) {
  const hesaplar = Object.fromEntries(Object.entries(surumSatirlari).map(([s, x]) => [s, x.hesaplar]))
  const kosular = new Set()
  for (const x of Object.values(surumSatirlari)) for (const d of [x.hesaplar, x.fark, x.listeler]) for (const s of d) kosular.add(s.run_id)
  for (const o of z.olaylar) if (o.tur === 'surum_acildi') kosular.add(o.run_id)
  const durumlar = new Map()
  for (const run of [...kosular].sort((a, b) => Number(a) - Number(b))) {
    const k = oncesi(z, hesaplar, run)
    const acilanlar = new Set(z.olaylar.filter((o) => o.tur === 'surum_acildi' && o.run_id === run).map((o) => o.icerik.surum))
    const yazan = tablo.map((t) => t.surum).filter((s) => acilanlar.has(s) || ['acik', 'kapi_bitti'].includes(surumDurumu(k, s, tablo)))
    durumlar.set(run, Object.fromEntries(tablo.map((t) => [t.surum, acilanlar.has(t.surum) ? 'acik' : surumDurumu(k, t.surum, tablo)])))
    for (const [s, x] of Object.entries(surumSatirlari))
      for (const [ad, d] of [['hesaplar', x.hesaplar], ['fark', x.fark], ['listeler', x.listeler]]) {
        const i = d.findIndex((y) => y.run_id === run)
        if (i >= 0 && !yazan.includes(s)) throw new Red('E-SURUM', yollar(s)[ad], i + 1)
      }
    const taze = (s) => new Set(hesaplar[s].filter((y) => y.run_id === run && y.tur !== 'iptal').map((y) => y.mac_id))
    const iptal = (s) => new Set(hesaplar[s].filter((y) => y.run_id === run && y.tur === 'iptal').map((y) => y.mac_id))
    const birlesim = new Set(yazan.flatMap((s) => [...taze(s)]))
    for (const s of yazan) {
      const g = grupla(hesaplar[s].filter((y) => Number(y.run_id) <= Number(run)))
      for (const m of birlesim) {
        const o = olculenSatir(g.get(m) ?? [])
        if (!o || o.tur === 'iptal') throw new Red('E-SURUM-EKSIK', yollar(s).hesaplar)
      }
      for (const m of iptal(s)) for (const t of yazan) if (t !== s && !iptal(t).has(m) && !taze(t).has(m)) throw new Red('E-SURUM-EKSIK', yollar(t).hesaplar)
    }
  }
  /** Sürümün koşudan önceki durumu (koşuda açıldıysa `acik`). */
  return (s) => (run) => durumlar.get(run)?.[s] ?? surumDurumu(oncesi(z, hesaplar, run), s, tablo)
}

const sayiMi = (x) => typeof x === 'number' && Number.isFinite(x) && x >= 0
const tamMi = (x) => Number.isSafeInteger(x) && x >= 0

/** Sürüm özeti (`surum/<s>/ozet.json`). Ara görünüm: Δ, z ve aralık alanı yok; bakışlar olaylarla aynı. */
export function ozetDenetle(o, T, olaylar, kip, d) {
  const A = '["surum","param_ozeti","hesap_izi","olcum_izi","son_kosu","son_kosu_run_id","kontrol","pencere_baslangici","olcum","bakislar"]'
  if (anahtarlar(o) !== A || o.surum !== T.surum || o.param_ozeti !== T.param_ozeti || o.hesap_izi !== T.hesap_izi || o.olcum_izi !== T.olcum_izi) throw new Red('E-SEMA', d)
  if (!zamanMi(o.son_kosu) || !dize(o.son_kosu_run_id, R.run)) throw new Red('E-SEMA', d)
  if (!(kip === 'aday' ? o.kontrol === null : [null, 'yesil', 'kirmizi'].includes(o.kontrol))) throw new Red('E-SEMA', d)
  const a = acilis(olaylar, T.surum)
  if (o.pencere_baslangici !== (a ? a.zaman : null)) throw new Red('E-SAYI', d)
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
  const b = olaylar.filter((x) => x.tur === 'bakis' && x.icerik.surum === T.surum).map((x) => ({ ...x.icerik, zaman: x.zaman, run_id: x.run_id }))
  if (JSON.stringify(o.bakislar) !== JSON.stringify(b)) throw new Red('E-SAYI', d)
}
