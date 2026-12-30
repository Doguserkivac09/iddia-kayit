// Bağımsız doğrulayıcı — tek satır kuralı ve günün listesinin kayıttan türetimi (spec 2026-12-21-ileriye-donuk-kayit §2.10, §2.11).
// Çok sürümde kurallar sürüm başına uygulanır (spec 2026-12-26-kayit-v2-gol §2.6): `d` sürümün dosya yolları.
// YALNIZ Node yerleşikleri ve bu klasörün modülleri.
import { anahtarlar, dize, LIGLER, R, Red, SA, zamanMi, LISTE_SURUMU } from './sema.mjs'

const gunBicimi = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' })
/** İşlem günü: TR takvim günü, 06:00'da döner. */
export const islemGunu = (t) => gunBicimi.format(new Date(Date.parse(t) - 6 * SA))

/** Maçın ölçülen satırı: son iptalden sonra ilk `hesap`; yoksa `yetersiz`; yoksa son satır. */
export function olculenSatir(satirlar) {
  const son = satirlar.map((s) => s.tur).lastIndexOf('iptal')
  const k = satirlar.slice(son + 1)
  for (const s of k) if (s.tur === 'hesap' || (s.tur === 'hesapsiz' && s.neden === 'yetersiz')) return s
  return k.at(-1) ?? null
}

export const grupla = (x) => x.reduce((m, s) => m.set(s.mac_id, [...(m.get(s.mac_id) ?? []), s]), new Map())

/** Hesap zincirinin tek satır kuralı: ölçülen satırı kesin olan maça yeni satır yalnız `iptal` ile gelir; iptal ölçülen satırı iptal eder. */
export function tekSatir(hesaplar, dosya) {
  const once = new Map()
  hesaplar.forEach((s, i) => {
    const onceki = once.get(s.mac_id) ?? []
    const o = olculenSatir(onceki)
    const kesin = o && (o.tur === 'hesap' || (o.tur === 'hesapsiz' && o.neden === 'yetersiz'))
    if (s.tur === 'iptal') {
      if (!o || o.ozet !== s.iptal_edilen || !kesin) throw new Red('E-TEK-SATIR', dosya, i + 1)
    } else if (kesin) throw new Red('E-TEK-SATIR', dosya, i + 1)
    once.set(s.mac_id, [...onceki, s])
  })
}

/** Liste anında geçerlilik: ölçülen satır, `hesap`, kayıt < planlı − 2 sa, tanık varsa izinli olay ve ilk deneme. */
function geciciGecerli(s, satirlar, tanik) {
  if (s.tur !== 'hesap' || olculenSatir(satirlar) !== s) return false
  if (!(Date.parse(s.kayit_zamani) < Date.parse(s.baslama_planli) - 2 * SA)) return false
  const t = tanik.get(s.run_id)
  return !t || (['schedule', 'workflow_dispatch'].includes(t.event) && t.run_attempt === '1')
}

const sira = (a, b) => Date.parse(a.baslama_planli) - Date.parse(b.baslama_planli) || LIGLER.indexOf(a.lig) - LIGLER.indexOf(b.lig) || Number(a.mac_id) - Number(b.mac_id)

/** Kayıttaki satırların `run_id` ≤ koşu olan kısmı (listenin yazıldığı andaki hal). */
const kosuyaKadar = (hesaplar, run) => hesaplar.filter((s) => Number(s.run_id) <= Number(run))

/**
 * Liste anında bilinen tanıklar (M3 denetimi 8. tur): yazıcı koşusundan önce yazılmış olanlar (`tanik_run_id` < koşu; `bakis.mjs`,
 * `kume.mjs` kesitiyle aynı kural). Geçici geçerlilik "liste anı" kuralıdır (spec §2.4): sonradan gelen tanık (ör. koşu elle yeniden
 * denendi, `run_attempt=2`) satırı yalnız ölçümden düşürür; o anda doğru yazılmış listeyi geriye dönük bozmaz.
 */
const bilinenTanik = (tanik, run) => new Map([...tanik].filter(([, t]) => Number(t.tanik_run_id) < Number(run)))

export function listeSatiriDenetle(l, i, hesaplar, tumTanik, dosya) {
  const tanik = bilinenTanik(tumTanik, l.run_id)
  const anlik = kosuyaKadar(hesaplar, l.run_id)
  const g = grupla(anlik)
  const ozetle = new Map(anlik.map((s) => [s.ozet, s]))
  const maclar = l.hesap_ozetleri.map((o, j) => {
    const s = ozetle.get(o)
    if (!s || s.mac_id !== l.mac_idleri[j] || islemGunu(s.baslama_planli) !== l.islem_gunu || !geciciGecerli(s, g.get(s.mac_id), tanik))
      throw new Red('E-LISTE', dosya, i + 1)
    return s
  })
  for (let j = 1; j < maclar.length; j++) if (sira(maclar[j - 1], maclar[j]) >= 0) throw new Red('E-LISTE-SIRA', dosya, i + 1)
}

export function listeOzetiDenetle(o, hesaplar, tumTanik, kip, d) {
  if (anahtarlar(o) !== '["surum","son_kosu","son_kosu_run_id","kontrol","gunler","geri_kiyas"]' || o.surum !== LISTE_SURUMU || !zamanMi(o.son_kosu) || !dize(o.son_kosu_run_id, R.run))
    throw new Red('E-SEMA', d)
  if (!(kip === 'aday' ? o.kontrol === null : [null, 'yesil', 'kirmizi'].includes(o.kontrol))) throw new Red('E-SEMA', d)
  if (!Array.isArray(o.gunler) || o.gunler.length > 3) throw new Red('E-SEMA', d)
  const tanik = bilinenTanik(tumTanik, o.son_kosu_run_id)
  const g = grupla(hesaplar)
  const ozetle = new Map(hesaplar.map((s) => [s.ozet, s]))
  // Maç alanları satırın dizileriyle (v3 satırında `ortalama` ve `poisson` yok).
  const diziler = (s) => ['hesap', 'ortalama', 'poisson', 't1'].filter((x) => x in s)
  const MAC = (s) => JSON.stringify(['mac_id', 'lig', 'baslama_planli', 'kayit_zamani', 'secenek', 'ilk3', 't2', ...diziler(s), 'ozet'])
  // Tamlık (M3 denetimi 5. tur G-R5-1, 6. tur Y-R6-1, 7. tur Y-R7-1): listenin yazıldığı koşuya kadarki satırlarda ölçülen ve liste
  // anında geçerli her `hesap` satırı kendi işlem gününün `maclar`'ında olmalı. Tek meşru istisna öne çekilen maçtır (spec: "öne çekilen
  // maç → geçersiz"); güncel saat kayıtta yoktur: listede olmayan beklenen maç yalnız o günün `kaydi_olmayan`'ındaysa kabul edilir.
  // `kaydi_olmayan`'daki her kimliğin sınıfı kayıttan türer (yazıcının kuralı: ölçülen satır `hesap` → gecersiz, `hesapsiz` → hesapsiz,
  // satır yok ya da son satır iptal → satirsiz; `olculenSatir` son iptalden sonrasını döndürür, iptalde null) ve `dusen` ile sınıf sınıf eşit olmalı. Kalan sınır: geçerli maç `kaydi_olmayan`'a konup
  // `gecersiz` 1 artırılırsa (sınıfı zaten `gecersiz`) doğrulanamaz (README).
  const anlik = kosuyaKadar(hesaplar, o.son_kosu_run_id)
  const ga = grupla(anlik)
  const beklenen = anlik.filter((s) => geciciGecerli(s, ga.get(s.mac_id), tanik))
  for (const gun of o.gunler) {
    if (anahtarlar(gun) !== '["islem_gunu","maclar","dusen","kaydi_olmayan"]' || !dize(gun.islem_gunu, R.gun)) throw new Red('E-SEMA', d)
    if (anahtarlar(gun.dusen) !== '["hesapsiz","satirsiz","gecersiz"]' || !Object.values(gun.dusen).every((x) => dize(x, R.tam))) throw new Red('E-SEMA', d)
    const toplam = Object.values(gun.dusen).reduce((t, x) => t + Number(x), 0)
    if (!Array.isArray(gun.kaydi_olmayan) || gun.kaydi_olmayan.length !== toplam || !gun.kaydi_olmayan.every((x) => dize(x, R.id))) throw new Red('E-DUSEN', d)
    const kimlik = new Set()
    let onceki = null
    for (const m of gun.maclar) {
      const s = ozetle.get(m.ozet)
      if (!s || anahtarlar(m) !== MAC(s) || s.mac_id !== m.mac_id || s.lig !== m.lig || s.baslama_planli !== m.baslama_planli) throw new Red('E-LISTE-OZETI', d)
      for (const k of ['kayit_zamani', 'ilk3', 't2', ...diziler(s)])
        if (JSON.stringify(m[k]) !== JSON.stringify(s[k])) throw new Red('E-LISTE-OZETI', d)
      if (m.secenek !== (s.ilk3[0] ?? null) || islemGunu(s.baslama_planli) !== gun.islem_gunu || !geciciGecerli(s, g.get(s.mac_id), tanik)) throw new Red('E-LISTE-OZETI', d)
      if (onceki && sira(onceki, s) >= 0) throw new Red('E-LISTE-SIRA', d)
      onceki = s
      kimlik.add(m.mac_id)
    }
    if (gun.kaydi_olmayan.some((x) => kimlik.has(x))) throw new Red('E-DUSEN', d)
    const listede = new Set(gun.maclar.map((m) => m.ozet))
    const eksik = beklenen.filter((s) => islemGunu(s.baslama_planli) === gun.islem_gunu && !listede.has(s.ozet))
    if (eksik.some((s) => !gun.kaydi_olmayan.includes(s.mac_id))) throw new Red('E-LISTE-OZETI', d)
    const sinif = { hesapsiz: 0, satirsiz: 0, gecersiz: 0 }
    for (const id of gun.kaydi_olmayan) {
      const s = olculenSatir(ga.get(id) ?? [])
      sinif[!s ? 'satirsiz' : s.tur === 'hesap' ? 'gecersiz' : 'hesapsiz']++
    }
    if (Object.keys(sinif).some((k) => sinif[k] !== Number(gun.dusen[k]))) throw new Red('E-LISTE-OZETI', d)
  }
  const k = o.geri_kiyas
  if (k !== null) {
    const say = ['lig_sayisi', 'n', 'a', 'b', 'iy_dusen']
    if (anahtarlar(k) !== JSON.stringify([...say, 'ligler']) || !say.every((x) => dize(k[x], R.tam))) throw new Red('E-SEMA', d)
    if (!Array.isArray(k.ligler) || !k.ligler.every((x) => LIGLER.includes(x)) || new Set(k.ligler).size !== k.ligler.length) throw new Red('E-SEMA', d)
    if (Number(k.lig_sayisi) !== k.ligler.length || Number(k.a) > Number(k.n) || Number(k.b) > Number(k.n) || k.ligler.length === 0) throw new Red('E-SAYI', d)
  }
}

