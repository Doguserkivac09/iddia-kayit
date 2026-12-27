// Bağımsız doğrulayıcı — bakışlar (spec 2026-12-26-kayit-v2-gol §1.3–§1.5, §2.6 `E-BAKIS`, `E-BAKIS-GEC`). YALNIZ Node yerleşikleri.
// Bakış ölçülerini burada TÜRETMEYİZ (z ve bantlar `kayit-yeniden.yml`'de yeniden üretilir). Burada: rapor yalnız yazıcının şablon
// satırlarından oluşur, içerik raporla aynıdır, koşullar ve sonuç rapordaki z ve sınırdan türer (iç tutarlılık), bakış sırası
// (k ⇒ k − 1, aynı k bir kez, kapı bitince yok), örneklemin 300·k'ncı maçı kaydın sayımıyla aynıdır ve bakış anı kaçırılmamıştır.
import { anahtarlar, R, Red, SA, sha256 } from './sema.mjs'
import { olculenSatir, grupla } from './liste.mjs'

/** Raporun sabit anlam satırları; uygulamadaki `lib/kayit/bakis.ts` `BAKIS_ANLAMI` / `H2_ANLAMI` ile aynı (test eder). */
export const BAKIS_ANLAMI =
  '"geçti" yalnız bu bakışta önceden yazılmış ölçütlerin (a, b, c, d, kapsama, duyarlılık, tanık) sağlandığını söyler; bahis oranıyla kıyas değildir, gelecek maçlar için güvence değildir. Sayıların adı yine "hesap"tır.'
export const H2_ANLAMI =
  '"geçti" yalnız bu eşli maçlarda önceden yazılmış ölçütün sağlandığını söyler; hiçbir sürümün sayılarının adını değiştirmez, bahis oranıyla kıyas değildir.'
export const BAKIS_RAPOR_SINIRI = 64 * 1024
export const SON_SONUCLAR = ['gecti', 'gecmedi', 'olculemedi']
const ON_DORT_GUN = 14 * 24 * SA
const ESIK = 0.9

const kacis = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const F4 = '(\\d\\.\\d{4})'
const ZD = '(-?\\d{1,2}\\.\\d{4})'
const SAY = '(0|[1-9]\\d{0,8})'
const IDLER = '(yok|\\d{1,12}(?:, \\d{1,12})*)'
const ZAMAN = '(\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}Z)'
const DURUM = '(gecti|gecmedi)'
const SONUC = '(gecti|surer|gecmedi|harcandi|olculemedi)'
const D = (x) => new RegExp(`^${x}$`)

function kapiSablonu(k, surum, c) {
  const ust = [
    D(`# Bakış ${k} — ${kacis(surum)}`),
    D(''),
    D(`- n: ${SAY} · son maç: (\\d{1,12}) · başlama: ${ZAMAN}`),
    D(`- kapsama: ${F4} \\(paydada geçerli hesabı olmayan ${SAY}\\) · tanıklı oran: ${F4} · geçersiz satır: ${SAY}`),
    D(`- kontrol edilmemiş 3-0 / 0-3 \\(kaynaktaki sonuçla sayıldı\\): ${IDLER}`),
    D(`- çözülmemiş \\(örneklem dışı\\): ${IDLER}`),
    D(`- İY bilinmediği için ilk 3–T2 kıyasından düşen: ${SAY}`),
    D(`- sınır c_${k}: ${kacis(String(c))}`),
    D(`- \\(a\\) Brier-12 farkı: z_a = ${ZD}`),
    D(`- \\(b\\) ilk 3: ${SAY} · T2: ${SAY}`),
    D(`- \\(d\\) birinci seçim, n_d = ${SAY}: z_d = ${ZD}`),
    D(`- duyarlılık: z = ${ZD}`),
    D(''),
    D('\\| bant \\| çift \\| farklı maç \\| hesap ort\\. \\| gerçekleşen \\| %95 aralık \\| içinde \\|'),
    D('\\|---\\|---\\|---\\|---\\|---\\|---\\|---\\|'),
  ]
  const bant = D(`\\| (\\d{1,3})–(\\d{1,3}) \\| ${SAY} \\| ${SAY} \\| ${F4} \\| ${F4} \\| \\[${F4}, ${F4}\\] \\| (az veri|evet|hayır) \\|`)
  const alt = [D(''), D(`- \\(a\\) ${DURUM} · \\(b\\) ${DURUM} · \\(c\\) ${DURUM} · \\(d\\) ${DURUM} · duyarlılık ${DURUM} · sonuç: ${SONUC}`), D(''), D(kacis(BAKIS_ANLAMI)), D('')]
  return { ust, bant, alt }
}

/** Uygulamanın `kapiSonucu`'yla aynı karar (biçimlenmiş değerlerle; eşit z geçmez). */
export function kapiSonucu({ bakisNo, son, gecmis, tanikli, kapsama, a, b, c, d, duy }) {
  if (gecmis || tanikli < ESIK || kapsama < ESIK) return son ? 'olculemedi' : 'harcandi'
  return a && b && c && d && duy ? 'gecti' : son || bakisNo >= 3 ? 'gecmedi' : 'surer'
}

/** Kapı raporu ve içeriği. Döner: rapordan okunan son maç kimliği. */
export function kapiRaporu(i, rapor, T, dosya, gecmis) {
  if (typeof rapor !== 'string' || sha256(rapor) !== i.rapor_sha256) throw new Red('E-RAPOR', dosya)
  if (Buffer.byteLength(rapor, 'utf8') > BAKIS_RAPOR_SINIRI) throw new Red('E-BOYUT', dosya)
  const k = Number(i.bakis_no)
  const c = T.kapi.sinirlar[k - 1]
  const s = kapiSablonu(k, T.surum, c)
  const satirlar = rapor.split('\n')
  const nb = satirlar.length - s.ust.length - s.alt.length
  // Bant kümesi tablodan: tam bu bantlar, bu sırayla (eksik, fazla, yeniden adlandırılmış ya da yer değiştirmiş bant yok).
  if (nb !== T.kapi.bantlar.length) throw new Red('E-RAPOR', dosya)
  const m = s.ust.map((r, j) => r.exec(satirlar[j]))
  const bant = satirlar.slice(s.ust.length, s.ust.length + nb).map((x) => s.bant.exec(x))
  const son = s.alt.map((r, j) => r.exec(satirlar[s.ust.length + nb + j]))
  if (![...m, ...bant, ...son].every(Boolean)) throw new Red('E-RAPOR', dosya)
  if (bant.some((x, j) => x[1] !== String(T.kapi.bantlar[j][0]) || x[2] !== String(T.kapi.bantlar[j][1]))) throw new Red('E-RAPOR', dosya)
  const [, n, sonMac] = m[2]
  const [, kapsama, , tanikli] = m[3]
  const [, za] = m[8]
  const [, ilk3, t2] = m[9]
  const [, nd, zd] = m[10]
  const [, zu] = m[11]
  const [, ka, kb, kc, kd, kdu, sonuc] = son[1]
  const ayni =
    i.n === n && i.c === String(c) && i.son_mac_id === sonMac && i.kapsama === kapsama && i.tanikli_oran === tanikli && i.z_a === za && i.n_d === nd && i.z_d === zd &&
    i.z_duy === zu && i.kosul_a === ka && i.kosul_b === kb && i.kosul_c === kc && i.kosul_d === kd && i.kosul_duy === kdu && i.sonuc === sonuc
  if (!ayni || Number(kapsama) > 1 || Number(tanikli) > 1) throw new Red('E-BAKIS', dosya)
  // İç tutarlılık: koşullar z ve c_k'dan; (b) ilk 3 ≥ T2; (c) hiçbir ölçülen bant "hayır" değil; bant etiketi aralıkla ve eşikle tutarlı.
  const ust = (z) => Number(z) > c
  if (ust(za) !== (ka === 'gecti') || ust(zd) !== (kd === 'gecti') || ust(zu) !== (kdu === 'gecti')) throw new Red('E-BAKIS', dosya)
  if ((Number(ilk3) >= Number(t2)) !== (kb === 'gecti')) throw new Red('E-BAKIS', dosya)
  if (bant.every((x) => x[9] !== 'hayır') !== (kc === 'gecti')) throw new Red('E-BAKIS', dosya)
  for (const x of bant) {
    const [cift, mac, h, lo, hi, etiket] = [Number(x[3]), Number(x[4]), x[5], x[7], x[8], x[9]]
    const kenar = h === lo || h === hi
    const icinde = Number(h) >= Number(lo) && Number(h) <= Number(hi)
    // "az veri" yalnız eşiğin altında (çift ya da farklı maç); her ölçülen maç banda en az bir çift katar.
    const azVeri = cift < T.kapi.bantEnAzCift || mac < T.kapi.bantEnAzMac
    if (mac > cift || (etiket === 'az veri') !== azVeri) throw new Red('E-BAKIS', dosya)
    if (Number(lo) > Number(hi) || (!kenar && ((etiket === 'evet' && !icinde) || (etiket === 'hayır' && icinde)))) throw new Red('E-BAKIS', dosya)
  }
  const beklenen = kapiSonucu({
    bakisNo: k,
    son: k === T.kapi.bakislar.length,
    gecmis,
    tanikli: Number(tanikli),
    kapsama: Number(kapsama),
    a: ka === 'gecti',
    b: kb === 'gecti',
    c: kc === 'gecti',
    d: kd === 'gecti',
    duy: kdu === 'gecti',
  })
  if (beklenen !== sonuc) throw new Red('E-BAKIS', dosya)
  return sonMac
}

export function h2Raporu(i, rapor, T, dosya, gecmis) {
  if (typeof rapor !== 'string' || sha256(rapor) !== i.rapor_sha256) throw new Red('E-RAPOR', dosya)
  if (Buffer.byteLength(rapor, 'utf8') > BAKIS_RAPOR_SINIRI) throw new Red('E-BOYUT', dosya)
  const k = Number(i.bakis_no)
  const c = T.kapi.sinirlar[k - 1]
  const S = [
    D(`# H2 bakış ${k} — ${kacis(T.surum)} / ${kacis(T.esli.ortak)}`),
    D(''),
    D(`- n \\(eşli maç\\): ${SAY} · son maç: (\\d{1,12}) · başlama: ${ZAMAN}`),
    D(`- sınır c_${k}: ${kacis(String(c))}`),
    D(`- Brier-12 farkı \\(${kacis(T.esli.ortak)} − ${kacis(T.surum)}\\): z = ${ZD}`),
    D(''),
    D(`- sonuç: ${SONUC}`),
    D(''),
    D(kacis(H2_ANLAMI)),
    D(''),
  ]
  const satirlar = rapor.split('\n')
  const m = S.map((r, j) => r.exec(satirlar[j]))
  if (satirlar.length !== S.length || !m.every(Boolean)) throw new Red('E-RAPOR', dosya)
  const son = k === T.kapi.bakislar.length
  const beklenen = gecmis ? (son ? 'olculemedi' : 'harcandi') : Number(m[4][1]) > c ? 'gecti' : son ? 'gecmedi' : 'surer'
  if (i.n !== m[2][1] || i.son_mac_id !== m[2][2] || i.z !== m[4][1] || i.sonuc !== m[6][1] || beklenen !== i.sonuc) throw new Red('E-BAKIS', dosya)
  // n takvimden (300·k eşli maç), sınır ve ortak tablodan.
  if (i.n !== String(T.kapi.bakislar[k - 1]) || i.c !== String(c) || i.ortak !== T.esli.ortak) throw new Red('E-BAKIS', dosya)
  return m[2][2]
}

/** Eşli maçlar (uygulamanın `esliMaclar` kuralı): tanımlayan sürümün açılışından sonra başlayan, iki sürümde de geçerli ve ölçülen maçlar;
 * tanımlayanın sırasıyla. `kb`/`ka`: tanımlayanın ve ortağın kesiti (kendi hesaplarıyla). */
export function esliMaclar(kb, acB, ka, acA) {
  const a = new Set(olculenMaclar(ka, acA).map((x) => x.mac_id))
  return olculenMaclar(kb, acB).filter((x) => a.has(x.mac_id))
}

// ── Ölçülen maç sayımı (uygulamanın `olcumMaclari` kuralı; ölçü türetilmez, yalnız hangi maçın sayıldığı) ──────────────

const sayi = (s) => (s === null ? null : [Number(s[0]), Number(s[1])])
const ucSifir = (s) => s !== null && ((s[0] === '3' && s[1] === '0') || (s[0] === '0' && s[1] === '3'))

/** Tek maçın ölçülen durumu (sonuç satırları, hükmen satırları); sonuç yoksa null. */
export function olculenDurum(sonuclar, hukmen) {
  const son = sonuclar.at(-1)
  if (!son) return null
  const h = hukmen.at(-1)
  if (h) {
    if (h.tur === 'hukmen_oynanmadi') return { olculur: false, baslama: son.baslama }
    if (h.tur === 'saha_sonra_hukmen' && sonuclar.some((s) => s.durum === 'saha' || s.durum === 'yarida_tamamlandi')) return { olculur: true, baslama: son.baslama }
    if (h.tur === 'saha_dogrulandi' && son.skor_90) return { olculur: true, baslama: son.baslama }
  }
  if (son.durum === 'yarida_kaldi' || son.durum === 'iptal') return { olculur: false, baslama: son.baslama }
  return { olculur: true, baslama: son.baslama, skor: sayi(son.skor_90) }
}

/** Kontrol listesi (kayıtlı hükmen kararı olmayan, kuşkulu 3-0 / 0-3). */
export function kontrolListesi(sonuclar, hukmen) {
  const kayitli = new Set(hukmen.map((h) => h.mac_id))
  const out = []
  for (const [id, satirlar] of grupla(sonuclar)) {
    if (kayitli.has(id)) continue
    const son = satirlar.at(-1)
    if (!ucSifir(son.skor_90) || son.durum === 'iptal' || son.durum === 'yarida_kaldi') continue
    const ilk = satirlar.find((s) => s.durum === 'saha' || s.durum === 'yarida_tamamlandi')
    const donen = son.durum === 'duzeltme' && ilk !== undefined && !ucSifir(ilk.skor_90)
    if (donen || JSON.stringify(son.gol_olayi) !== JSON.stringify(son.skor_90)) out.push(id)
  }
  return out
}

/** Koşunun gördüğü kayıt (satır `run_id` ≤ koşu; tanıkta tanıklayan koşu < koşu). */
export function kesit(z, run) {
  const r = Number(run)
  const ic = (x) => x.filter((s) => Number(s.run_id) <= r)
  return { hesaplar: ic(z.hesaplar), sonuclar: ic(z.sonuclar), hukmen: ic(z.hukmen), olaylar: ic(z.olaylar), tanik: z.tanik.filter((t) => Number(t.tanik_run_id) < r) }
}

const IZINLI = ['schedule', 'workflow_dispatch']
/** Geçerli ve ölçülen maçlar, kesinleşmiş başlama sırasıyla (eşitlikte kimlik); pencere sürümün açılış zamanından. */
export function olculenMaclar(k, acilis) {
  const satirlar = grupla(k.hesaplar)
  const hukmen = grupla(k.hukmen)
  const tanik = new Map(k.tanik.map((t) => [t.run_id, t]))
  const out = []
  for (const [id, sonuclar] of grupla(k.sonuclar)) {
    const d = olculenDurum(sonuclar, hukmen.get(id) ?? [])
    if (!d || !d.olculur || Date.parse(d.baslama) < Date.parse(acilis)) continue
    const s = olculenSatir(satirlar.get(id) ?? [])
    const t = s ? tanik.get(s.run_id) : undefined
    const sinir = Date.parse(d.baslama) - 2 * SA
    const gecerli = s?.tur === 'hesap' && Date.parse(s.kayit_zamani) < sinir && t !== undefined && IZINLI.includes(t.event) && t.run_attempt === '1' && Date.parse(t.updated_at) < sinir
    if (gecerli) out.push({ mac_id: id, baslama: d.baslama })
  }
  return out.sort((a, b) => Date.parse(a.baslama) - Date.parse(b.baslama) || Number(a.mac_id) - Number(b.mac_id))
}

/** Bakış anı geldi mi (`simdi` koşunun zamanı). */
export function anGeldi(k, o, n, simdi) {
  if (o.length < n) return false
  const kontrol = new Set(kontrolListesi(k.sonuclar, k.hukmen))
  const ornek = o.slice(0, n)
  return ornek.every((m) => !kontrol.has(m.mac_id)) || Date.parse(simdi) >= Date.parse(ornek[n - 1].baslama) + ON_DORT_GUN
}

/** Koşu kimliği → koşunun zamanı (koşunun yazdığı satırlardan). */
export function kosuZamanlari(z) {
  const m = new Map()
  const koy = (r, t) => (m.has(r) ? null : m.set(r, t))
  for (const s of z.olaylar) koy(s.run_id, s.zaman)
  for (const s of z.sonuclar) koy(s.run_id, s.eklenme_zamani)
  for (const s of z.hukmen) koy(s.run_id, s.eklenme_zamani)
  for (const s of z.hesaplar) koy(s.run_id, s.kayit_zamani)
  return [...m.entries()].sort((a, b) => Number(a[0]) - Number(b[0]))
}

/**
 * Sürümün bakış olayları: sıra, değişmezlik, rapor, örneklem ve bakış anı. `z`: kaydın satırları (sürümün hesapları dahil);
 * `oku`: rapor okuyucu; `yollar`: sürümün rapor yolları; `durumOnce(run)`: sürümün o koşudan önceki durumu.
 */
export function bakislarDenetle(z, T, oku, yollar, durumOnce, ortakHesaplar = []) {
  const ac = z.olaylar.find((o) => o.tur === 'surum_acildi' && o.icerik.surum === T.surum)
  const acOrtak = T.esli ? z.olaylar.find((o) => o.tur === 'surum_acildi' && o.icerik.surum === T.esli.ortak) : undefined
  /** Koşunun gördüğü eşli maçlar (iki sürüm de o koşuda açıksa). */
  const esli = (run) => {
    const ks = kesit(z, run)
    if (!acOrtak || Number(acOrtak.run_id) > Number(run)) return { ks, e: [] }
    return { ks, e: esliMaclar(ks, ac.zaman, kesit({ ...z, hesaplar: ortakHesaplar }, run), acOrtak.zaman) }
  }
  const olaylar = z.olaylar.filter((o) => o.tur === 'bakis' && o.icerik.surum === T.surum)
  // N3: `gecmis_yeniden_yazildi` yalnız zincirde kendinden SONRA yazılan bakışları harcar (önceki bakış dondurulmuştur).
  const ilkGecmis = z.olaylar.findIndex((o) => o.tur === 'gecmis_yeniden_yazildi')
  const gecmisOnce = (o) => ilkGecmis >= 0 && ilkGecmis < z.olaylar.indexOf(o)
  for (const hipotez of ['kapi', 'H2']) {
    const b = olaylar.filter((o) => o.icerik.hipotez === hipotez)
    const dosyalar = hipotez === 'kapi' ? yollar.bakislar : yollar.h2Bakislar
    b.forEach((o, j) => {
      const k = Number(o.icerik.bakis_no)
      // Sıra: k = j + 1 (k ⇒ k − 1, aynı k bir kez); son sonuçtan sonra bakış yok; açılıştan önce bakış yok.
      if (!ac || k !== j + 1 || (j > 0 && SON_SONUCLAR.includes(b[j - 1].icerik.sonuc))) throw new Red('E-BAKIS', dosyalar[k - 1])
      if (hipotez === 'kapi' && durumOnce(o.run_id) !== 'acik') throw new Red('E-BAKIS', dosyalar[k - 1])
      if (hipotez === 'kapi') {
        const sonMac = kapiRaporu(o.icerik, oku(dosyalar[k - 1]), T, dosyalar[k - 1], gecmisOnce(o))
        const ks = kesit(z, o.run_id)
        const om = olculenMaclar(ks, ac.zaman)
        const n = T.kapi.bakislar[k - 1]
        if (om.length < n || om[n - 1].mac_id !== sonMac) throw new Red('E-BAKIS', dosyalar[k - 1])
      } else {
        if (!T.esli) throw new Red('E-BAKIS', dosyalar[k - 1])
        const sonMac = h2Raporu(o.icerik, oku(dosyalar[k - 1]), T, dosyalar[k - 1], gecmisOnce(o))
        const n = T.kapi.bakislar[k - 1]
        const { e } = esli(o.run_id)
        if (e.length < n || e[n - 1].mac_id !== sonMac) throw new Red('E-BAKIS', dosyalar[k - 1])
      }
    })
    for (let k = b.length; k < 3; k++) if (oku(dosyalar[k]) !== '') throw new Red('E-RAPOR', dosyalar[k])
  }
  if (!ac) return
  // Bakış anı (kapı): sıradaki k'nın anı gelen ilk görünür koşuda bakış ya da kalp (OTS bekleme işareti) yoksa `E-BAKIS-GEC`.
  const kapi = olaylar.filter((o) => o.icerik.hipotez === 'kapi')
  for (let k = 1; k <= T.kapi.bakislar.length; k++) {
    const onceki = kapi[k - 2]
    if (k > 1 && (!onceki || SON_SONUCLAR.includes(onceki.icerik.sonuc))) break
    const n = T.kapi.bakislar[k - 1]
    for (const [run, zaman] of kosuZamanlari(z)) {
      if (Number(run) < Number(ac.run_id) || (onceki && Number(run) < Number(onceki.run_id))) continue
      if (durumOnce(run) !== 'acik' && Number(run) !== Number(ac.run_id)) break
      const ks = kesit(z, run)
      if (!anGeldi(ks, olculenMaclar(ks, ac.zaman), n, zaman)) continue
      const isaret = z.olaylar.some((o) => o.run_id === run && (o.tur === 'kalp' || (o.tur === 'bakis' && o.icerik.surum === T.surum && o.icerik.hipotez === 'kapi' && o.icerik.bakis_no === String(k))))
      if (!isaret) throw new Red('E-BAKIS-GEC', yollar.bakislar[k - 1])
      break
    }
  }
  // Bakış anı (H2; tanımlayan sürüm yazarken, ortak açıkken): sıradaki k'nın anı gelen ilk koşuda H2 bakışı yoksa `E-BAKIS-GEC`.
  // H2 tanığa bağlı değildir (kalp ertelemesi yok).
  if (!T.esli || !acOrtak) return
  const h2 = olaylar.filter((o) => o.icerik.hipotez === 'H2')
  const ilk = Math.max(Number(ac.run_id), Number(acOrtak.run_id))
  for (let k = 1; k <= T.kapi.bakislar.length; k++) {
    const onceki = h2[k - 2]
    if (k > 1 && (!onceki || SON_SONUCLAR.includes(onceki.icerik.sonuc))) break
    const n = T.kapi.bakislar[k - 1]
    for (const [run, zaman] of kosuZamanlari(z)) {
      if (Number(run) < ilk || (onceki && Number(run) <= Number(onceki.run_id))) continue
      if (!['acik', 'kapi_bitti'].includes(durumOnce(run)) && Number(run) !== Number(ac.run_id)) break
      const { ks, e } = esli(run)
      if (!anGeldi(ks, e, n, zaman)) continue
      const yazildi = h2.some((o) => o.run_id === run && o.icerik.bakis_no === String(k))
      if (!yazildi) throw new Red('E-BAKIS-GEC', yollar.h2Bakislar[k - 1])
      break
    }
  }
}

export const anahtarlarAyni = (o, a) => anahtarlar(o) === JSON.stringify(a)
export { R }
