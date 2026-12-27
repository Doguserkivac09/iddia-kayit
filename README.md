# iddia-kayit — maç yüzdesi hesaplarının maçtan önce kaydı

Bu depo, iddia-analiz uygulamasının maç yüzdesi hesaplarını ("hesap") **maç başlamadan önce** kaydeder ve sonuçla kıyaslar. Amaç,
hesabın sonradan seçilmiş maçlarla değil, önceden yazılmış kurallarla ölçülmesidir. Her hesap sürümü (motor + ön kayıt) ayrı klasörde,
ayrı zincirde kaydedilir; maç sonuçları bütün sürümler için ortaktır.

Her satır bir öncekinin özetini taşır. Dosyalar ekle-sadece yazılır; bu bir depo ayarıdır (kural seti: force-push ve silme engeli),
sahip kaldırabilir; ihlali `kontrol.yml` ve damgalar görünür kılar. Her başarılı koşunun sonunda zincir başları OpenTimestamps ile
Bitcoin'e damgalanmak üzere gönderilir; damga başarısız olursa koşu yine yazılır ve hata kodu logda kalır.

**Sicil durumu:** bu kayıt tamamlanana kadar hiçbir sürümün sicili yoktur; sayılar olasılık değildir. Her sürüm 300, 600 ve 900
ölçülen maçta, önceden yazılmış sınırlarla (O'Brien-Fleming) en çok üç kez bakılır; her bakışın sonucu ne olursa olsun yazılır (blok
zamanı okuyucusu hazır olunca). Bakış raporundaki "geçti" yalnız o bakışta önceden yazılmış ölçütlerin sağlandığını söyler; bahis
oranıyla kıyas ya da gelecek maçlar için güvence değildir. "Sürer" sonuç değildir: bir sonraki bakışa kadar ölçüm devam eder.

## Sürümler

Sürüm listesi `dogrula/surumler.mjs`'tedir (uygulama deposunda `lib/kayit/surumler.ts` ile alan alan aynı olduğu test edilir).

| Sürüm | Aşama | Durum |
|---|---|---|
| `pazar-yuzdesi-v2-gol` | açık | Mühürlü (2026-12-27T04:46:38Z); açılış en geç mühürden 30 gün sonra. İzler `dogrula/surumler.mjs`'te. |

Aşama `hazirlik` olan sürüm açılamaz (`E-SURUM`); `acik` olan sürüm ilk koşusunda `surum_acildi` olayıyla açılır ve örneklem penceresi
o andan başlar. Açılış, tablodaki mühür zamanından (`muhur_zamani`, `YYYY-MM-DDTHH:MM:SSZ`) en geç 30 gün sonra olmalıdır; açılış olayı
bu değeri taşır ve tablodakiyle aynı olmalıdır (`E-SURUM`). Mühür zamanı, izlerle aynı commit'in (mühür commit'i) zamanıdır.
Mühür zamanı beyandır; mühür commit'inin yazar zamanıyla (`git log -1 --format=%aI <mühür commit'i>`) karşılaştırılarak elle denetlenebilir, otomatik denetlenmez. Mühür PR'ı GitHub'da
"Create a merge commit" ile birleşir (squash ya da rebase yok); böylece mühür commit'i hash'i ve tarihleriyle olduğu gibi kalır. Commit tarihi ve git geçmişi de beyandır; hiçbiri Bitcoin damgası gibi bağımsız bir kanıt değildir. Bir sürümün durumu (`acik`, `kapi_bitti`, `kapali`) kayıttan türetilir; tabloya yazılmaz.

**Bir sürüm erken kapanmaz:** yeni sürüm açılsa bile her açık sürüm kendi son bakışına dek yazar. Kapısı biten sürüm (`kapi_bitti`),
kendisini kullanan eşli kıyasın son bakışına ya da o kıyasın ortak sürümü kapanana dek yazmayı sürdürür; bu satırlar kendi kapısına
girmez. Ortak sürüm kendi 900. ölçülen maçına kadar açılmadıysa sürüm o maçla kapanır. Aynı koşuda yazan sürümlerin maç kümesi ve
iptal kümesi aynıdır (`E-SURUM-EKSIK`).

Bu depo bahis önerisi değildir. Kayıtta bahis sitelerinin oranları yoktur; kıyas lig genelinin sıklığıyladır. Günün listesi bir kupon
değildir; seçenekler birleştirilmez. 18 yaşından küçükler için değildir. Yardım: YEDAM 115.

## Dosyalar

| Dosya | İçerik |
|---|---|
| `pazar/sonuclar.jsonl` | Bitmiş maçların sonucu (90 dk skoru, ilk yarı skoru, durum); bütün sürümler için ortak. |
| `pazar/hukmen.jsonl` | Hükmen kayıtları (sahibin `girdi/hukmen-talep.jsonl`'a eklediği taleplerden). |
| `pazar/tanik.jsonl` | Satırı yazan koşunun GitHub'daki kaydı (olay, deneme, saatler) — sunucu saati tanığı. |
| `pazar/olaylar.jsonl` | `pencere_baslangici` (kod ve doğrulayıcı özetleri), `surum_acildi` (sürüm başına bir kez; ön kayıt eki ve izler), `kalp`, `bakis`. |
| `surum/<s>/hesaplar.jsonl` | Sürümün hesap satırları (`tur`: `hesap`, `hesapsiz`, `iptal`; `surum` alanı klasörünki). Maç başına ölçülen satır tektir. |
| `surum/<s>/fark.jsonl` | Kayıttan sonra hesabın ne kadar değiştiği (puan farkı, ilk 3 aynı mı). Hesap değeri yazılmaz. |
| `surum/<s>/listeler.jsonl` | Her işlem günü için günün listesinin hangi hesap satırlarından oluştuğu (yalnız `ozet` başvurusu). |
| `surum/<s>/liste-ozet.json` | Site için dün/bugün/yarın listesi ve geriye dönük kıyas sayıları (zincirsiz, her koşuda baştan). |
| `surum/<s>/ozet.json` | Site için ölçüm özeti ve yazılmış bakışlar (zincirsiz, her koşuda baştan; ara koşuda z ya da fark yok). |
| `surum/<s>/rapor/bakis-<k>.md` | Kapı bakışı k (1–3) raporu; bir kez yazılır, değişmez. |
| `surum/<s>/rapor/h2-bakis-<k>.md` | Eşli kıyas (H2) bakışı k raporu; yalnız ön kaydında eşli kıyas tanımlı sürümde. |
| `damga/<koşu>.json(.ots)` | O koşudan sonraki zincir başları ve OpenTimestamps damgası. |

Tek sürüm düzeninin dosyası (`pazar/hesaplar.jsonl`) kayıtta bulunamaz (`E-DOSYA`).

Kanonik biçim: UTF-8, LF, satır başına bir JSON nesnesi, boşluksuz, sabit alan sırası, sayılar dize (hesap değerleri 6 basamak),
zaman `YYYY-MM-DDTHH:MM:SSZ`; `ozet = sha256(ozet alanı hariç satır)`, `onceki_ozet` önceki satırın özeti (ilk satırda 64 sıfır).
Alan sıraları ve kurallar `dogrula/*.mjs`'tedir; bağlayıcı metin uygulama deposundaki sürümün ön kayıt ekidir
(`docs/deney/<sürüm>-kayit.md` + `.json`), SHA-256'ları sürümün `surum_acildi` satırında yazar.

## Nasıl doğrulanır

```
node dogrula/dogrula.mjs kontrol .        # zincir, şema, sürüm kümesi, tek satır kuralı, liste türetimi, bakışlar (TAMAM; kayıt boşsa BOS)
node dogrula/derlem.mjs                   # derlem: yeşil vakalar kabul, kırmızı vakalar beklenen kodla ret (DERLEM yesil=… kirmizi=…)
sha256sum dogrula/*.mjs                   # aşağıdaki değerlerle aynı olmalı
ots verify damga/<koşu>.json.ots          # damga; bir Bitcoin düğümü gerekir
```

bakis.mjs SHA-256: `b91e3c40fe848c7fd374eec104fd9a17ff8effd9617bd02902bd1d00059f54b9`
derlem.mjs SHA-256: `ffa164ba76b5113c46ef245802ea60287fbbd7a3a4cd786b835ea958c237de25`
dogrula.mjs SHA-256: `3c2fe8411cd2e399855e239cfbbb030bf21574d7204aefba02e2152b0f1721b1`
kume.mjs SHA-256: `dbf7bdf07917ec19022fa47783affd0e9b3ad0edaa4d1cbf207339a0375c684f`
liste.mjs SHA-256: `0d5309e82fbccc88e4d3e172b99241c3945dcb30027a7b0e4823a38eb30afff2`
sema.mjs SHA-256: `099a45ce8169b8bdb6cbcf60bdcb0d2328b38041bd8b37d03648d56942860d99`
surumler.mjs SHA-256: `ea51dbebb6aa82be1c7552a7eec8563bf11e5b226fe91321d53238cfc4a4487e`
yaz.mjs SHA-256: `f2ec8a4b18c377952bcc8902b5609fa11c38a60f05a35c80b81d9105a8430b1a`

Doğrulayıcı ayrıca şunları reddeder: sonucu görüldükten sonra yazılan iptal (planlı saatin ±24 saati içinde oynanmış maçta, iptal
başlamadan 2 saatten az önce ya da sonra yazılmışsa; `E-IPTAL`; maçtan önce yazılmış iptal geçer); sürüm açılışından önce yazılmış
satır (`E-SURUM-ONCE`); tabloda olmayan, hazırlıktaki ya da kapanmış sürümün yazması (`E-SURUM`); aynı koşuda yazan sürümlerden
birinin eksik kalması (`E-SURUM-EKSIK`); şablon dışı ya da kendi içinde tutarsız bakış raporu, sırası bozuk ya da 300·k'nıncı ölçülen
maçla tutmayan bakış (`E-BAKIS`); bakış anı gelmiş koşuda ne bakış ne bekleme işareti (`E-BAKIS-GEC`). İlk 3 seçimi her sürümün
tablodaki kuralıyla denetlenir (0–3 seçim, aday bandı, grup başına bir, sıralama). Doğrulayıcı yalnız Node yerleşiklerini kullanır.
Ölçüm tablosunu ve bakış z değerlerini **türetmez**; onları uygulama deposundaki `kayit-yeniden.yml` her gün açık kayıttan uygulama
koduyla yeniden üretir ve karşılaştırır. Uygulama kodu özel olduğu için bu yeniden üretimi yalnız sahip yapabilir.

**Derlem** (`dogrula/derlem/`): sabit, yapay üç kayıt (tek sürüm; iki sürüm, biri kapısı bitmiş ve H2 sürüyor; eşli kıyası olmayan,
kapısı bitmiş ve yazmayı sürdüren tek sürüm) ve kurcalama listeleri. Kırmızı vakalar (yabancı koşu kimliği, sonuçtan sonra iptal,
bakış no tekrarı, satır silme, açılıştan önce satır, açık sürümün yazmaması, kapısı biten sürümün erken susması, kapısı bitende yeni
kapı bakışı, iptal kümesi eşitsizliği, 0–3 dışı seçim, aday bandı dışı birinci seçim, geç bakış, kapalı sürümün yazması, hazırlık
açılışı, açılmamış sürümün dosyası, açılış penceresinin aşılması ve mühürden önce açılış, raporda bant düşürme ve "az veri" etiketiyle
gizleme, H2 son maçının ve n'sinin değişmesi, anı gelen H2'nin yazılmaması, iki olası gösterimi de bantta olan kenar değerin ilk 3'ten
düşürülmesi, açılış olayında tablodakinden farklı, ofsetli ya da takvimde olmayan (24:00, 30 Şubat) mühür zamanı) her doğrulayıcı sürümünde reddedilmeli; yeşil vakalar kabul
edilmeli. Bir doğrulayıcı değişikliği derlemi gevşetemez; derlem yalnız yeni vaka eklemek ya da kural sıkılaştırmak için yeniden üretilir.

Herkesin doğrulayabildiği şey, her satırın en geç damganın Bitcoin blok zamanında var olduğu ve damgalanmış hâlinden sonra
değişmediğidir. Damga yalnız bu üst sınırı verir; satırın daha önce yazıldığını kanıtlamaz. Tanık satırı (`pazar/tanik.jsonl`)
GitHub API'sinin beyanıdır, kriptografik kanıt değildir. Damgası olmayan ya da doğrulanamayan koşu sayılır: `kontrol.yml` bugün
damgaları doğrulayamaz (koşucuda Bitcoin düğümü yok), doğrulanamayan sayısını loga yazar ve uyarı bırakır.

## İşler

- `kaydet.yml` (06:17 ve 18:17 TR): `hesapla` işi yalnız okur, uygulama kodunu çalıştırıp aday dosyaları üretir; `yaz` işi uygulama
  kodu ve npm olmadan adayı doğrular, tanıklar, damgalar ve push eder. Push reddedilirse rebase yapılmaz; kırmızı + Issue (açık Issue
  varsa ona yorum).
  - **Kapı:** depo değişkeni `KAYIT_ACIK` (Settings → Secrets and variables → Actions → Variables) `true` değilse her koşu **kuru**
    koşar: çeker, hesaplar, sayıları basar; adayı geçici klasörde bu deponun doğrulayıcısına denetletir (kuru+doğrula); artifact ve
    kayıt yazmaz. Kuru günler (C1b) geçince sahip `KAYIT_ACIK=true` yapar. `--kayit ../kayit` kayıt deposundaki .mjs'yi okuma
    anahtarlı işte çalıştırır; yeni yetki vermez.
  - "Adayı kayda koy" dosya listesi doğrulayıcı tablosundan yazılır (ortak dosyalar + her sürümün dosyaları ve raporları).
  - `yaz` yalnız ilk denemede çalışır ("Re-run" adayı yazmaz). Doğrulayıcı adayın her yeni satırının bu koşunun kimliğini ve koşu
    başlangıcı ile şimdi arasında bir zamanı taşıdığını denetler.
- `kontrol.yml` (günlük, `kaydet` sonrası, `main`'e push): bütün kaydı doğrular, doğrulayıcının kendi özetini bu README ile karşılaştırır,
  son yeşil kontrolün commit'inin bugünkü `main`'in atası olduğunu denetler (geçmiş yeniden yazılmadı). Hiçbir dosyaya yazmaz.

## Durduran değişiklikler

- **`lib/analiz/mac-yuzdesi-gecmis.ts`'e dokunan PR kaydı durdurur** (geriye dönük kıyas onu kullanır ve `olcum_izi`'ne girer). Böyle
  bir PR `olcum_izi` değişikliğini ve yeni sürüm gereğini açıklamasında yazar.
- Hesap kodu (`hesap_izi`), ölçüm kodu (`olcum_izi`) ya da sürümün ön kayıt parametreleri (`param_ozeti`) değişirse yazıcı ön denetimde
  durur: açık sürümde bütün koşu durur, hazırlıktaki sürüm yalnız atlanır. Değişiklik yalnız yeni sürümle (yeni klasör) olur.

## Bilinen risk: dal tetikleme

Yazma izni olan bir kimlik `main`'e geçerli biçimli satır ekleyebilir ya da değiştirilmiş bir dal `kaydet.yml`'si ile
`workflow_dispatch` tetikleyebilir. Doğrulayıcı biçimi ve zinciri denetler, yazanın kimliğini denetlemez. Önerilen çözüm (ayrı iş):
yazma kimliğini `main` dal politikalı bir environment sırrına bağlamak ve `GITHUB_TOKEN` push'unu kural setiyle kapatmak.

## Bilinen risk: bakışın sınırsız ertelenmesi

Bakış anı gelmiş koşu ya bakışı ya da bekleme işaretini (`kalp`) yazmalıdır (`E-BAKIS-GEC`). Bekleme işaretinin bir üst sınırı bugün
yoktur: yazıcı her koşuda işaret bırakarak bakışı süresiz erteleyebilir. Sınır (blok zamanıyla en çok kaç gün) OpenTimestamps
okuyucusuyla birlikte gelir (C1d); o zamana dek bakışın gecikmesi kayıtta görünür ama reddedilmez. Şimdi bir sınır koymak, damga
okuyucusu olmadan meşru beklemeyi de durdurur.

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
