// Bağımsız doğrulayıcı — sürüm tablosu (spec 2026-12-26-kayit-v2-gol §2.6). YALNIZ Node yerleşikleri; uygulama koduna bağlanmaz.
// Uygulamadaki `lib/kayit/surumler.ts` ile alan alan eşlenir (uygulama deposunda test). İçerik: seçenekler, grup, tümleyenler,
// gösterim kuralı, ilk 3 ve T2 kuralı, kapı (bakışlar, c_k, koşullar, açılış penceresi, bantlar), üç sabit, mühür zamanı, aşama. Sürüm yalnız bu tablodaki adlardan olabilir.

const V2_SECENEKLER = ['msEv', 'msBerabere', 'msDep', 'golEnAz2', 'golEnCok1', 'golEnAz3', 'golEnCok2', 'golEnAz4', 'golEnCok3', 'ikisiDeGol', 'enAzBiriGolsuz', 'iyEv', 'iyBerabere', 'iyDep', 'iyGolEnAz1', 'iyGolsuz', 'iyGolEnAz2', 'iyGolEnCok1']
const V2_AILE = ['MS', 'MS', 'MS', 'AU', 'AU', 'AU', 'AU', 'AU', 'AU', 'KG', 'KG', 'IY', 'IY', 'IY', 'IAU', 'IAU', 'IAU', 'IAU']
const V2_ILK3 = { adet: [0, 3], adayBandi: [10, 66], gruplar: { MS: 'MS', AU: 'AU', KG: 'KG', IY: 'IY', IAU: 'IAU' }, siralamaAlani: 'hesap' }
const V2_TUMLEYEN = [[0, 1, 2], [3, 4], [5, 6], [7, 8], [9, 10], [11, 12, 13], [14, 15], [16, 17]]
const ZINCIR = ['onceki_ozet', 'ozet']
const V2_HESAP = ['surum', 'tur', 'mac_id', 'lig', 'ev_id', 'dep_id', 'baslama_planli', 'kayit_zamani', 'run_id', 'hesap', 'ortalama', 'poisson', 't1', 'ilk3', 't2', 'girdi_ozeti', 'param_ozeti', 'hesap_izi', 'kod_sha', ...ZINCIR]
// v3 (DD-6): ilk 3 K-10 B (AU ile KG tek grup), G4'ün donmuş `kotu` aileleri aday değil (bu sürümde yok); hesap satırında `ortalama` ve
// `poisson` yok.
const V3_ILK3 = { adet: [0, 3], adayBandi: [10, 66], gruplar: { MS: 'MS', AU: 'AU+KG', KG: 'AU+KG', IY: 'IY', IAU: 'IAU' }, siralamaAlani: 'hesap', haricAileler: [] }
const V3_HESAP = V2_HESAP.filter((a) => a !== 'ortalama' && a !== 'poisson')

export const SURUMLER = [
  {
    surum: 'pazar-yuzdesi-v2-gol',
    asama: 'acik',
    secenekler: V2_SECENEKLER,
    aileler: V2_AILE,
    /** Toplamı 1 olan kümeler (seçenek dizinleri); uçlu kümeler en büyük kalanla, ikililer yuvarlamayla gösterilir. */
    tumleyenler: V2_TUMLEYEN,
    gosterim: { yuvarlama: 'en-buyuk-kalan-esitlikte-secenek-sirasi', enAz: 1, enCok: 99 },
    ilk3: V2_ILK3,
    t2: { ...V2_ILK3, siralamaAlani: 't1' },
    /** Hesap satırının alanları (zincir alanları dahil, sırayla). */
    alanlar: { hesap: V2_HESAP },
    // Bantlar ve eşikler (c) koşulunun bant kümesi: rapor tam bu bantları bu sırayla taşır; "az veri" çift < bantEnAzCift ya da maç < bantEnAzMac.
    kapi: {
      bakislar: [300, 600, 900],
      sinirlar: [3.471, 2.454, 2.004],
      kosullar: ['a', 'b', 'c', 'd'],
      dEsik: -5,
      acilisSuresiGun: 30,
      bantlar: [[50, 60], [60, 70], [70, 80], [80, 100]],
      bantEnAzCift: 30,
      bantEnAzMac: 30,
    },
    esli: null,
    param_ozeti: '74034d37e157604754837275d4cdbe616a2b22c72debc5dddd5014c75dc0ed94',
    hesap_izi: '5fe3cea9fbda94b7cb7dc8cb73497eeb9a4d6d5948dfceedab5f9e77003391cd',
    olcum_izi: '52554f1a1a9c35def19e38d6f2071669e3fa9aa55eed5e20cc0df067a240d3be',
    /** Mühür commit'inin zamanı (izlerle aynı commit); açılış bundan önce olamaz ve en geç `kapi.acilisSuresiGun` gün sonradır. Hazırlıkta null. */
    muhur_zamani: '2026-12-30T21:56:55Z',
  },
  {
    surum: 'pazar-yuzdesi-v3',
    asama: 'hazirlik',
    secenekler: V2_SECENEKLER,
    aileler: V2_AILE,
    tumleyenler: V2_TUMLEYEN,
    gosterim: { yuvarlama: 'en-buyuk-kalan-esitlikte-secenek-sirasi', enAz: 1, enCok: 99 },
    ilk3: V3_ILK3,
    t2: { ...V3_ILK3, siralamaAlani: 't1' },
    alanlar: { hesap: V3_HESAP },
    kapi: {
      bakislar: [300, 600, 900],
      sinirlar: [3.471, 2.454, 2.004],
      kosullar: ['a', 'b', 'c', 'd'],
      dEsik: -5,
      acilisSuresiGun: 30,
      bantlar: [[50, 60], [60, 70], [70, 80], [80, 100]],
      bantEnAzCift: 30,
      bantEnAzMac: 30,
    },
    /** Eşli kıyas H2 bu sürümün ön kaydında; ortak v2-gol. */
    esli: { hipotez: 'H2', ortak: 'pazar-yuzdesi-v2-gol' },
    param_ozeti: 'ad43d188f94720713076c6194f19cae874ff9fe609ead92ce0f9f355eec48fda',
    hesap_izi: '2573a6ea8324201a04f65aa0b74e2b14d232e1f987abbec815764eb7fa7f665f',
    olcum_izi: '6289ca82dd3a911d17d797547be2c1214189578601b7aa08dfb83088b1f11298',
    muhur_zamani: '2026-12-30T21:56:55Z',
  },
]

export const surumBul = (tablo, s) => tablo.find((t) => t.surum === s) ?? null

// ── Gösterim (ham değerden tam sayı) ───────────────────────────────────────────────────────────────────────────────

const yuzdeHam = (p) => {
  const v = p * 100
  const r = Math.round(v)
  return Math.abs(v - r) < 1e-9 ? r : v
}

/** Üçlü: en büyük kalan (eşitlikte dizi sırası), sonra enAz–enCok kırpması; fark en büyük değerden. */
export function ucluGosterim(p, g) {
  const v = p.map(yuzdeHam)
  const t = v.map(Math.floor)
  let kalan = 100 - t.reduce((a, b) => a + b, 0)
  const sira = [0, 1, 2].sort((a, b) => v[b] - t[b] - (v[a] - t[a]) || a - b)
  for (let i = 0; kalan > 0 && i < 3; i++, kalan--) t[sira[i]]++
  const k = t.map((x) => Math.min(g.enCok, Math.max(g.enAz, x)))
  let fark = 100 - k.reduce((a, b) => a + b, 0)
  while (fark !== 0) {
    const adaylar = [0, 1, 2].filter((i) => (fark < 0 ? k[i] > g.enAz : k[i] < g.enCok))
    const en = adaylar.reduce((a, b) => (k[b] > k[a] ? b : a))
    k[en] += Math.sign(fark)
    fark -= Math.sign(fark)
  }
  return k
}

export const ikiliGosterim = (p, g) => Math.min(g.enCok, Math.max(g.enAz, Math.round(yuzdeHam(p))))

/**
 * 6 basamaklı değerlerin gösterimi ve sınıra yakınlık (yazıcı ham değerle hesaplar; 5e-7 farkın gösterimi değiştirebildiği yer).
 * `olasi[i]`: ikili kümede yakın değerin iki olası gösterimi (yuvarlamanın iki yönü; tümleyende 100 − u); üçlüde null (bilinmez).
 */
export function gosterim(d, T) {
  const out = d.map(() => null)
  const belirsiz = d.map(() => false)
  const olasi = d.map(() => null)
  const PAY = 2e-4
  for (const k of T.tumleyenler) {
    if (k.some((i) => d[i] === null)) continue
    const p = k.map((i) => Number(d[i]))
    if (k.length === 3) {
      const g = ucluGosterim(p, T.gosterim)
      const v = p.map((x) => x * 100)
      const kesir = v.map((x) => x - Math.floor(x))
      const yakin = kesir.some((x) => x < PAY || x > 1 - PAY) || [0, 1, 2].some((a) => [0, 1, 2].some((b) => a < b && Math.abs(kesir[a] - kesir[b]) < PAY))
      k.forEach((i, j) => {
        out[i] = g[j]
        belirsiz[i] = yakin
      })
    } else {
      const u = ikiliGosterim(p[0], T.gosterim)
      const yakin = Math.abs((p[0] * 100) % 1 - 0.5) < PAY
      out[k[0]] = u
      out[k[1]] = 100 - u
      belirsiz[k[0]] = belirsiz[k[1]] = yakin
      if (yakin) {
        const kirp = (x) => Math.min(T.gosterim.enCok, Math.max(T.gosterim.enAz, x))
        const iki = [kirp(Math.floor(p[0] * 100)), kirp(Math.floor(p[0] * 100) + 1)]
        olasi[k[0]] = iki
        olasi[k[1]] = iki.map((x) => 100 - x)
      }
    }
  }
  return { deger: out, belirsiz, olasi }
}

/**
 * İlk 3 / T2 kuralı (v2-gol: 0–3 seçim, aday gösterilen 10–66, grup başına bir, sıralama alanı ham değer büyükten küçüğe, eşitlikte
 * seçenek sırası). Aday bandı her zaman alanın kendi gösteriminden (`hesap`; T2 için `t1`). Kayıttaki 6 basamaklı değer ham değerin
 * yuvarlamasıdır; bu yüzden iki belirsizlik kabul edilir, başka hiçbiri:
 * - 6 basamakta TAM eşit adaylar arasında sıra serbesttir (ham değerde hangisinin büyük olduğu bilinemez);
 * - gösterimi sınıra yakın (5e-7 farkın gösterimi değiştirebildiği) ve iki olası gösteriminden yalnız biri aday bandında olan seçeneğin
 *   aday olup olmadığı iki yönlü kabul edilir. İkili kümede iki gösterim yuvarlamanın iki yönüdür (ör. 0.655000 → 65 ya da 66: ikisi de
 *   bantta, kesin aday; 0.665000 → 66 ya da 67: belirsiz); üçlüde olası gösterim bilinmediğinden bant kenarı (alt − 1, alt, üst, üst + 1).
 * Her adımda seçim, grubu alınmamış adaylar içinde en büyük değerli (eşitlerden biri) olmalıdır; aday kaldıkça ve üst sayıya dek seçim
 * sürer (`[]` ya da erken biten seçim reddedilir).
 */
export function ilkUcDenetle(secim, dizi, kural, T) {
  const [enAz, enCok] = kural.adet
  if (!Array.isArray(secim) || secim.length < enAz || secim.length > enCok || new Set(secim).size !== secim.length) return false
  const idx = secim.map((k) => T.secenekler.indexOf(k))
  if (idx.some((i) => i < 0 || dizi[i] === null)) return false
  const grup = (i) => kural.gruplar[T.aileler[i]]
  const haric = new Set(kural.haricAileler ?? [])
  if (idx.some((i) => haric.has(T.aileler[i]))) return false
  const g = gosterim(dizi, T)
  const [alt, ust] = kural.adayBandi
  const kesin = []
  const belki = []
  dizi.forEach((x, i) => {
    const v = g.deger[i]
    if (x === null || v === null || haric.has(T.aileler[i])) return
    const bantta = (y) => y >= alt && y <= ust
    if (g.belirsiz[i] && g.olasi[i] !== null) {
      const [a, b] = g.olasi[i].map(bantta)
      if (a !== b) belki.push(i)
      else if (a) kesin.push(i)
    } else if (g.belirsiz[i] && ((v >= alt - 1 && v <= alt) || (v >= ust && v <= ust + 1))) belki.push(i)
    else if (bantta(v)) kesin.push(i)
  })
  if (belki.length > 8) return false
  for (let m = 0; m < 1 << belki.length; m++) {
    const aday = [...kesin, ...belki.filter((_, j) => m & (1 << j))]
    if (adimAdim(idx, aday, dizi, grup, enCok)) return true
  }
  return false
}

/** Seçim adım adım: her adımda grubu alınmamış adayların en büyüğü (tam eşitlerden herhangi biri); aday bitince ya da üst sayıda biter. */
function adimAdim(idx, aday, dizi, grup, enCok) {
  const alinan = new Set()
  for (let j = 0; ; j++) {
    const uygun = aday.filter((i) => !alinan.has(grup(i)))
    if (j === enCok || uygun.length === 0) return idx.length === j
    if (j >= idx.length) return false
    const en = Math.max(...uygun.map((i) => Number(dizi[i])))
    if (!uygun.includes(idx[j]) || Number(dizi[idx[j]]) !== en) return false
    alinan.add(grup(idx[j]))
  }
}

const GUN_MS = 86_400_000
const MUHUR_BICIMI = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/
/** Biçime uyan ve takvimde var olan an (gidiş-dönüş: 30 Şubat, 24:00, :60 reddedilir). */
export const muhurGecerli = (x) => typeof x === 'string' && MUHUR_BICIMI.test(x) && !Number.isNaN(Date.parse(x)) && new Date(x).toISOString().replace('.000Z', 'Z') === x
/** Açılış penceresi (§1.4): açık sürümün mühür zamanı zorunlu; açılış mühürden önce değil, en geç `acilisSuresiGun` gün sonra. Mühürsüz
 * hazırlık sürümü yalnız kuru açılışta (pencere denetlenmez). */
export function acilisPenceresinde(T, acilis, kuru) {
  if (T.muhur_zamani === null) return T.asama !== 'acik' && kuru === true
  // Biçim katı (Y4): yalnız `YYYY-MM-DDTHH:MM:SSZ`; ofsetli ya da kesirli değer pencereyi geçirmez.
  if (!muhurGecerli(T.muhur_zamani)) return false
  const fark = Date.parse(acilis) - Date.parse(T.muhur_zamani)
  return Number.isFinite(fark) && fark >= 0 && fark <= T.kapi.acilisSuresiGun * GUN_MS
}
