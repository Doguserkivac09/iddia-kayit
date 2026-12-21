# iddia-kayit — maç yüzdesi hesaplarının maçtan önce kaydı

Bu depo, iddia-analiz uygulamasının maç yüzdesi hesaplarını ("hesap", ön kayıt DD-4, sürüm `pazar-yuzdesi-v1`) **maç başlamadan
önce** kaydeder ve sonuçla kıyaslar. Amaç, hesabın sonradan seçilmiş maçlarla değil, önceden yazılmış kurallarla ölçülmesidir.

Her satır bir öncekinin özetini taşır. Dosyalar ekle-sadece yazılır; bu bir depo ayarıdır (kural seti: force-push ve silme engeli),
sahip kaldırabilir; ihlali `kontrol.yml` ve damgalar görünür kılar. Her başarılı koşunun sonunda zincir başları OpenTimestamps ile
Bitcoin'e damgalanmak üzere gönderilir; damga başarısız olursa koşu yine yazılır ve hata kodu logda kalır.

**Sicil durumu:** bu kayıt tamamlanana kadar hesabın sicili yoktur; sayılar olasılık değildir. Ölçüm, 300 maç birikince **bir kez**
yapılır ve sonucu ne olursa olsun yazılır (blok zamanı okuyucusu hazır olunca; ön kayıt eki m.21). Bakış raporundaki "geçti" yalnız o 300 maçta önceden yazılmış ölçütlerin sağlandığını
söyler; bahis oranıyla kıyas ya da gelecek maçlar için güvence değildir.

Bu depo bahis önerisi değildir. Kayıtta bahis sitelerinin oranları yoktur; kıyas lig genelinin sıklığıyladır. Günün listesi bir kupon
değildir; seçenekler birleştirilmez. 18 yaşından küçükler için değildir. Yardım: YEDAM 115.

## Dosyalar

| Dosya | İçerik |
|---|---|
| `pazar/hesaplar.jsonl` | Hesap satırları (`tur`: `hesap`, `hesapsiz`, `iptal`). Maç başına ölçülen satır tektir. |
| `pazar/sonuclar.jsonl` | Bitmiş maçların sonucu (90 dk skoru, ilk yarı skoru, durum). |
| `pazar/fark.jsonl` | Kayıttan sonra hesabın ne kadar değiştiği (puan farkı, ilk 3 aynı mı). Hesap değeri yazılmaz. |
| `pazar/hukmen.jsonl` | Hükmen kayıtları (sahibin `girdi/hukmen-talep.jsonl`'a eklediği taleplerden). |
| `pazar/tanik.jsonl` | Satırı yazan koşunun GitHub'daki kaydı (olay, deneme, saatler) — sunucu saati tanığı. |
| `pazar/olaylar.jsonl` | `pencere_baslangici` (ön kayıt eki ve izler), `kalp`, `bakis` (300 maçta tek bakış). |
| `gunun/listeler.jsonl` | Her işlem günü için günün listesinin hangi hesap satırlarından oluştuğu (yalnız `ozet` başvurusu). |
| `gunun/liste-ozet-v1.json` | Site için dün/bugün/yarın listesi ve geriye dönük kıyas sayıları (zincirsiz, her koşuda baştan). |
| `ozet-v1.json` | Site için ölçüm özeti (zincirsiz, her koşuda baştan). |
| `damga/<koşu>.json(.ots)` | O koşudan sonraki zincir başları ve OpenTimestamps damgası. |

Kanonik biçim: UTF-8, LF, satır başına bir JSON nesnesi, boşluksuz, sabit alan sırası, sayılar dize (hesap değerleri 6 basamak),
zaman `YYYY-MM-DDTHH:MM:SSZ`; `ozet = sha256(ozet alanı hariç satır)`, `onceki_ozet` önceki satırın özeti (ilk satırda 64 sıfır).
Alan sıraları ve kurallar `dogrula/dogrula.mjs`'tedir; bağlayıcı metin uygulama deposundaki ön kayıt ekidir
(`docs/deney/pazar-yuzdesi-v1-kayit.md` + `.json`), SHA-256'ları ilk `pencere_baslangici` satırında yazar.

## Nasıl doğrulanır

```
node dogrula/dogrula.mjs kontrol .        # zincir, şema, aralıklar, tek satır kuralı, liste türetimi (TAMAM; kayıt boşsa BOS)
sha256sum dogrula/*.mjs                   # aşağıdaki değerlerle aynı olmalı
ots verify damga/<koşu>.json.ots          # damga; bir Bitcoin düğümü gerekir
```

dogrula.mjs SHA-256: `574685e00a681ccd670d561b1655a23dc2d2fd9af6b943665fa7605dfc760d64`
liste.mjs SHA-256: `7703ac0c412c10981f6214c9fa3c611cc85b90780ca423be14d15de2d664c421`
sema.mjs SHA-256: `86a9d450c9836bb7d6e114c7187c9b60f8d8fc16dc2bbb0fbb6cef1a73815d85`
yaz.mjs SHA-256: `97e5d79a9ad4b209065b5379dd3f1d11eb41f3bd96fe1c6515e9e5865ba3b9ed`

Doğrulayıcı ayrıca sonucu görüldükten sonra yazılan iptali (planlı saatin ±24 saati içinde oynanmış maçta, iptal başlamadan 2 saatten az önce ya da sonra yazılmışsa; `E-IPTAL`; maçtan önce yazılmış iptal geçer) ve şablon dışı
ya da kendi içinde tutarsız bakış raporunu, kayıtta hesabı ve sonucu olan 300 maç yokken yazılmış bakışı (`E-BAKIS`) reddeder.
Doğrulayıcı yalnız Node yerleşiklerini kullanır. `ozet-v1.json`'un ölçüm tablosunu ve bakışı **türetmez**; onları uygulama
deposundaki `kayit-yeniden.yml` her gün açık kayıttan uygulama koduyla yeniden üretir ve karşılaştırır. Uygulama kodu özel olduğu
için bu yeniden üretimi yalnız sahip yapabilir.

Herkesin doğrulayabildiği şey, her satırın en geç damganın Bitcoin blok zamanında var olduğu ve damgalanmış hâlinden sonra
değişmediğidir. Damga yalnız bu üst sınırı verir; satırın daha önce yazıldığını kanıtlamaz. Tanık satırı (`pazar/tanik.jsonl`)
GitHub API'sinin beyanıdır, kriptografik kanıt değildir. Damgası olmayan ya da doğrulanamayan koşu sayılır: `kontrol.yml` bugün
damgaları doğrulayamaz (koşucuda Bitcoin düğümü yok), doğrulanamayan sayısını loga yazar ve uyarı bırakır.

## İşler

- `kaydet.yml` (06:17 ve 18:17 TR): `hesapla` işi yalnız okur, uygulama kodunu çalıştırıp aday dosyaları üretir; `yaz` işi uygulama
  kodu ve npm olmadan adayı doğrular, tanıklar, damgalar ve push eder. Push reddedilirse rebase yapılmaz; kırmızı + Issue (açık Issue
  varsa ona yorum).
  - **Kapı:** depo değişkeni `KAYIT_ACIK` (Settings → Secrets and variables → Actions → Variables) `true` değilse her koşu **kuru**
    koşar: çeker, hesaplar, sayıları basar; dosya, artifact ve kayıt yazmaz. Kuru günler (C1b) geçince sahip `KAYIT_ACIK=true` yapar.
  - `yaz` yalnız ilk denemede çalışır ("Re-run" adayı yazmaz). Doğrulayıcı adayın her yeni satırının bu koşunun kimliğini ve koşu
    başlangıcı ile şimdi arasında bir zamanı taşıdığını denetler.
- `kontrol.yml` (günlük, `kaydet` sonrası, `main`'e push): bütün kaydı doğrular, doğrulayıcının kendi özetini bu README ile karşılaştırır,
  son yeşil kontrolün commit'inin bugünkü `main`'in atası olduğunu denetler (geçmiş yeniden yazılmadı). Hiçbir dosyaya yazmaz.

## Durduran değişiklikler

- **`lib/analiz/mac-yuzdesi-gecmis.ts`'e dokunan PR kaydı durdurur** (geriye dönük kıyas onu kullanır ve `olcum_izi`'ne girer). Böyle
  bir PR `olcum_izi` değişikliğini ve yeni sürüm gereğini açıklamasında yazar.
- Hesap kodu (`hesap_izi`), ölçüm kodu (`olcum_izi`) ya da DD-4 parametreleri (`param_ozeti`) değişirse yazıcı ön denetimde durur;
  değişiklik yalnız yeni sürümle (`-v2`, ayrı dosyalar) olur. v1, 300. maça ve bakışa kadar sürer.

## Action izin listesi (Settings → Actions → General)

Yalnız şunlar, commit SHA'sıyla sabit:

| Action | Sürüm | SHA |
|---|---|---|
| `actions/checkout` | v7.0.1 | `3d3c42e5aac5ba805825da76410c181273ba90b1` |
| `actions/setup-node` | v7.2.0 | `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` |
| `actions/setup-python` | v7.1.0 | `6d4fd22b20465ccc0f7354476588e8df7c9ca0e0` |
| `actions/upload-artifact` | v7.0.2 | `cf430e030ddbb5b0abf93d22962f4752f3646cd9` |
| `actions/download-artifact` | v8.0.2 | `9000827ccba6bdab643e8b6fd33ac0654aef8333` |

OTS istemcisi `requirements.txt`'te sürüm ve hash ile sabittir (`pip install --require-hashes --only-binary=:all: --no-deps`).

## Sırlar ve anahtar döndürme

- Tek sır: `UYGULAMA_OKUMA_ANAHTARI` (uygulama deposunun **yalnız okuma** dağıtım anahtarı; yalnız `hesapla` işinde). Bu iş yazma izni
  taşımaz; yazma `yaz` işindedir ve orada uygulama kodu çalışmaz.
- Yılda bir kez döndürülür: yeni anahtar çifti yerelde üretilir (`ssh-keygen -t ed25519 -N "" -f iddia-kayit-okuma`), `.pub` uygulama
  deposuna yazma izni olmadan eklenir, gizli dosya bu deponun Actions sırrına konur, eski dağıtım anahtarı silinir, iki dosya
  bilgisayardan silinir. Sırlar sohbete, koda ya da loga yazılmaz.
- Workflow'lar stderr'i loga basmaz; loglarda yalnız sayılar ve sabit hata kodları (`E-…`) görünür.

## Hükmen talebi

Kontrol listesindeki (kaynakta 3-0 / 0-3 biten ve gol olayı tutmayan) maçlar için sahip, resmi karara dayanarak
`girdi/hukmen-talep.jsonl`'a bir satır ekler: `{tarih, ev_id, dep_id, mac_id, tur, saha_skoru, masa_skoru, kaynak, talep_zamani}`.
Dört anahtar (tarih, ev, deplasman, maç kimliği) sonuç kaydıyla eşleşmezse talep reddedilir; aynı talep bir kez aktarılır. 14 gün içinde talep gelmezse maç
kaynaktaki sonuçla sayılır ve bakış raporunda adıyla yazılır. Bilinen sınır: gol olayı verisi geç gelirse maç kontrol listesine
düşer; gol olayı sonradan değişirse yeni satır yazılmaz, ilk yakalanan değer kalır.
