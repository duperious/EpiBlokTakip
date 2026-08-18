# Klinik uygulamaları

Anesteziyoloji ve reanimasyon kliniği için iki bağımsız web uygulaması. İkisi de
Google Apps Script üzerinde çalışır, verileri kendi Google hesabınızdaki bir
E-Tablo dosyasında tutar. Sunucu kiralamak, ücret ödemek veya veriyi üçüncü bir
tarafa göndermek gerekmez.

| Uygulama | Ne yapar | Klasör |
|---|---|---|
| **EpiBlokTakip** | Epidural / perinöral kateter ve sinir bloğu takibi, VAS izlemi | [`src/`](src/) — bu dosya |
| **SeminerYoklama** | Seminer programı ve karekodlu yoklama, devam çizelgesi | [`seminer/`](seminer/) — [kurulum rehberi](seminer/README.md) |

Her uygulamanın **kendi E-Tablo dosyası, kendi Apps Script projesi ve kendi
kullanıcı listesi** vardır; birbirinden bağımsız kurulurlar.

---

# EpiBlokTakip

Anestezi ve reanimasyon kliniklerinde **epidural kateter**, **perinöral ağrı kateteri**
ve **sinir bloklarının** takibi için şifre korumalı bir web uygulaması.

---

## Ne işe yarar?

| Sorun | Uygulamadaki karşılığı |
|---|---|
| "Bu kateter kaç gündür takılı, çekildi mi?" | Panelde takılı kateterler süreye göre sıralı; süresi uzayanlar sarı/kırmızı işaretlenir |
| "Hasta ağrısını söylüyor mu, kim ne zaman baktı?" | Her kayda tarih-saatli VAS (istirahat/hareket), Bromage, yan etki ve kurtarma analjezisi girilir; seyir grafik olarak görülür |
| "Vizitte kimin takibi atlandı?" | 24 saattir takip girilmemiş kateterler ayrı bir uyarı sayacında toplanır |
| "Ayda kaç blok yaptık, komplikasyon oranımız ne?" | Rapor sekmesinde tarih aralığına göre sayılar, ortalama kateter süresi, komplikasyon oranı, zaman dilimine göre ortalama VAS |
| "Veriyi tezde/kongrede kullanacağım" | CSV dışa aktarım ve ham verinin durduğu Google E-Tablo |

Ek özellikler: rol bazlı yetki (yönetici / doktor), ilk girişte şifre değiştirme
zorunluluğu, hatalı denemede geçici hesap kilidi, tüm işlemlerin denetim kaydı
(kim, ne zaman, neyi değiştirdi), telefon ve tablette çalışan arayüz, karanlık mod.

---

## Kurulum (yaklaşık 15 dakika)

Geliştirici olmanız gerekmiyor; adımları sırayla izlemeniz yeterli.

### 1. Veri dosyasını oluşturun

1. [drive.google.com](https://drive.google.com) → **Yeni → Google E-Tablolar → Boş e-tablo**
2. Dosyaya bir ad verin, örneğin `EpiBlokTakip Veri`.

> Bu dosyayı kimseyle paylaşmayın. Uygulamayı kullanacak hekimlerin bu dosyaya
> erişmesine gerek yoktur; onlar yalnızca web adresini ve kendi şifrelerini kullanır.

### 2. Betik düzenleyicisini açın

E-tabloda **Uzantılar → Apps Script** menüsüne tıklayın. Açılan projenin adını
sol üstten `EpiBlokTakip` yapın.

### 3. Dosyaları oluşturun

Bu depodaki `src/` klasöründeki dosyaların içeriğini Apps Script projesine
kopyalayacaksınız. Dosya adlarını **birebir aynı** yazın (uzantı yazılmaz).

**Komut dosyaları** — soldaki `+` işareti → **Komut Dosyası**:

| Apps Script'te dosya adı | Bu depodaki dosya |
|---|---|
| `Kod` | `src/Kod.gs` |
| `Sabitler` | `src/Sabitler.gs` |
| `Depo` | `src/Depo.gs` |
| `Kimlik` | `src/Kimlik.gs` |
| `Kurulum` | `src/Kurulum.gs` |
| `Api` | `src/Api.gs` |

> Yeni proje hazır bir `Kod.gs` dosyasıyla gelir; onun içindeki örnek fonksiyonu
> silip `src/Kod.gs` içeriğini yapıştırın.

**HTML dosyaları** — `+` işareti → **HTML**:

| Apps Script'te dosya adı | Bu depodaki dosya |
|---|---|
| `Index` | `src/Index.html` |
| `Stil` | `src/Stil.html` |
| `Uygulama` | `src/Uygulama.html` |

### 4. Ayar dosyasını (manifest) güncelleyin

1. Sol menüden **Proje Ayarları** (dişli simgesi).
2. **"appsscript.json' bildirim dosyasını düzenleyicide göster"** kutusunu işaretleyin.
3. **Düzenleyici**'ye dönün, listede beliren `appsscript.json` dosyasını açın.
4. İçeriğini silip `src/appsscript.json` dosyasının içeriğini yapıştırın.
5. **Kaydet** (disket simgesi).

### 5. Kurulumu çalıştırın

> **Dikkat:** Apps Script'in üstündeki fonksiyon listesi, yalnızca **o anda açık
> olan dosyanın** fonksiyonlarını gösterir. `Kod` dosyası açıkken listede
> `kurulumYap` görünmez; orada `doGet` yazar. Önce soldaki dosya listesinden
> **`Kurulum`** dosyasına tıklayın.

1. Soldaki dosya listesinden **`Kurulum`** dosyasına tıklayın.
2. Üstteki fonksiyon açılır listesinden **`kurulumYap`**'ı seçin, **Çalıştır**'a basın.
3. Google izin isteyecek: **İzinleri İncele → hesabınızı seçin**.
4. "Google bu uygulamayı doğrulamadı" uyarısı çıkarsa: **Gelişmiş → EpiBlokTakip'e git (güvenli değil)**.
   Bu uyarı, uygulamanın Google tarafından incelenmemiş olmasından kaynaklanır;
   kodu siz kurduğunuz için beklenen bir durumdur.
5. İşlem bitince **admin kullanıcı adı ve geçici şifre** gösterilir.
   **Bu şifreyi not alın, bir daha gösterilmez.**

**Şifre nerede görünür?** İki yerde birden yazılır:

- Açık duran e-tablo sekmesinde beliren uyarı kutusunda,
- Düzenleyicinin altındaki **Yürütme günlüğü** panelinde (`Yürütme kaydı` /
  `Execution log`). Uyarı kutusunu kaçırdıysanız buraya bakın.

**Alternatif (daha kolay) yol:** E-tablo sekmesini kapatıp yeniden açın. Üstte
**EpiBlokTakip** menüsü belirir → **1. Kurulumu yap / tamamla**. Aynı işi yapar
ve şifreyi bir pencerede gösterir.

E-tabloya döndüğünüzde `Kayitlar`, `VAS`, `Kullanicilar`, `Log`, `Ayarlar`
sayfalarının oluştuğunu göreceksiniz. Bu sayfalar yoksa `kurulumYap` henüz
çalışmamış demektir.

> Yanlışlıkla başka bir fonksiyonu (`doGet` gibi) çalıştırıp izin verdiyseniz
> sorun değil; hiçbir şey bozulmaz, verdiğiniz izin `kurulumYap` için de
> geçerlidir. Yukarıdaki adımları uygulamanız yeterli.

### 6. Web uygulamasını yayına alın

1. Apps Script'te sağ üstten **Dağıt → Yeni dağıtım**.
2. Dişli simgesi → **Web uygulaması**.
3. Ayarlar:
   - **Açıklama:** `v1`
   - **Yürüten:** `Ben` (kendi hesabınız)
   - **Erişimi olan:** `Herkes`
4. **Dağıt** → çıkan **web uygulaması URL'sini** kopyalayın.

> **"Herkes" seçeneği neden gerekli?** Uygulamaya kendi Google hesabı olmayan
> asistan arkadaşlarınız da girebilsin diye. Bu ayar yalnızca *giriş ekranını*
> herkese açar; kayıtları görmek için kullanıcı adı ve şifre gerekir.
> Yine de adresi kliniğiniz dışında paylaşmayın.

### 7. İlk giriş ve kullanıcılar

1. URL'yi açın, `admin` ve geçici şifreyle girin; sistem yeni şifre isteyecek.
2. **Ayarlar** sekmesinden klinik adını, kateter süre uyarısı ve VAS eşiğini ayarlayın.
3. **Ayarlar → Kullanıcılar → + Kullanıcı ekle** ile hekimleri tanımlayın.
   Her biri için üretilen geçici şifreyi ilgili kişiye iletin.

### 8. Telefona kısayol ekleyin

- **iPhone (Safari):** Paylaş → Ana Ekrana Ekle
- **Android (Chrome):** ⋮ → Ana ekrana ekle

---

## Günlük kullanım

**Kateter takıldığında** → *Yeni kayıt* → işlem tipi `Epidural kateter` veya
`Perinöral kateter` → seviye, ilaç, infüzyon protokolü → *Kaydet*.

**Vizitte** → *Panel* → hastanın kartına dokunun → *+ VAS / takip ekle* →
istirahat ve hareketle VAS, motor blok, yan etki, kurtarma analjezisi.

**Kateter çekilirken** → kayıt kartı → *Kateteri çek* → çekilme saati, ucun tam
çıkıp çıkmadığı, komplikasyon. Kayıt "Çekildi" durumuna geçer ve süre o anda donar.

**Yanlış işaretlediyseniz** → kayıt kartı → *Çekilmeyi geri al*.

**Ay sonu** → *Rapor* → tarih aralığı → sayılar; ham veri için *Kayıtlar → CSV indir*.

### Paneldeki uyarılar

| Uyarı | Anlamı |
|---|---|
| **Süre uzun** (sarı) | Kateter, ayarlardaki gün eşiğini aştı (varsayılan 4 gün) |
| **VAS yüksek** (kırmızı) | Son ölçümdeki VAS, eşiğin üzerinde (varsayılan 4) |
| **Takip yok** (sarı) | Takılı kateter için 24 saattir ölçüm girilmemiş |

Eşikler **Ayarlar** sekmesinden değiştirilir; klinik protokolünüze göre uyarlayın.

---

## Güvenlik

- Şifreler e-tabloda **düz metin tutulmaz**. Her kullanıcı için rastgele bir tuz
  (salt) üretilir; şifre, bu tuz ve yalnızca betiğin özelliklerinde duran gizli
  bir anahtarla (pepper) birleştirilip 4000 tur SHA-256'dan geçirilir.
- Oturumlar 12 saat sonra düşer; kullanımda otomatik uzar. Şifre değiştirildiğinde
  o kullanıcının diğer tüm oturumları kapanır.
- Aynı hesapta 5 hatalı denemeden sonra 15 dakikalık geçici kilit uygulanır.
- Yetkilendirme sunucuda, tek giriş noktasında (`api()`) yapılır; tarayıcıdaki
  hiçbir kontrol atlanarak veriye ulaşılamaz.
- Kullanıcıdan gelen metinler e-tabloya yazılırken formül olarak yorumlanmayacak
  şekilde işaretlenir (formül enjeksiyonu koruması).
- Kayıtlar gerçekten silinmez; "silindi" olarak işaretlenir ve listelerden düşer.
  Yanlışlıkla silinen bir kaydı e-tablodan geri döndürebilirsiniz.
- Her giriş, kayıt, güncelleme ve silme `Log` sayfasına yazılır.

**Bilmeniz gerekenler:**

- Web uygulaması **sizin hesabınızın yetkisiyle** çalışır. Uygulamayı kullanan
  herkes, girdiği veriyi sizin Drive'ınızdaki e-tabloya yazar.
- E-tablo dosyasının kendisini kimseyle paylaşmayın; dosyaya erişimi olan biri
  tüm kayıtları doğrudan görür.
- Bu bir tıbbi cihaz veya onaylı hastane bilgi sistemi değildir. **Resmî hasta
  kaydının yerini tutmaz**; klinik takibinizi desteklemek içindir.

### KVKK notu

Hasta verisi işliyorsunuz. Uygulama, hasta adını **isteğe bağlı** bırakacak ve
protokol numarasıyla çalışabilecek şekilde tasarlandı — mümkün olduğunca ad
girmeden kullanın (`Ayarlar → Hasta adı zorunlu mu? → Hayır`).

Veriler Google altyapısında (yurt dışı sunucular dahil) saklanır. Kimlik
belirtici veri girecekseniz, kurumunuzun bilgi işlem/veri sorumlusu birimine
danışmanız ve kurumunuzun aydınlatma/açık rıza ve yurt dışına veri aktarımı
kurallarına uymanız gerekir. Bu depo hukuki uygunluk garantisi vermez.

---

## Yedekleme

- **Sürüm geçmişi:** E-tabloda `Dosya → Sürüm geçmişi` ile herhangi bir güne dönebilirsiniz.
- **Düzenli kopya:** Ayda bir `Dosya → İndir → Microsoft Excel` ile yerel kopya alın.
- **CSV:** Uygulamadaki `Kayıtlar → CSV indir` yalnızca kayıtları verir; ham
  yedek için e-tablonun tamamını indirin.

---

## Güncelleme

Yeni bir sürüm aldığınızda:

1. Değişen dosyaların içeriğini Apps Script'te güncelleyin.
2. E-tablodaki **EpiBlokTakip → Şemayı güncelle** menüsünü çalıştırın
   (yeni kolonlar eklenir, mevcut veriler korunur).
3. **Dağıt → Dağıtımları yönet →** kalem simgesi **→ Sürüm: Yeni sürüm → Dağıt.**
   Bu adım atlanırsa kullanıcılar eski sürümü görmeye devam eder.

---

## E-tablodaki yönetim menüsü

E-tabloyu açtığınızda üstte **EpiBlokTakip** menüsü belirir:

- **Kurulumu yap / tamamla** — eksik sayfa ve ayarları oluşturur
- **Kullanıcı ekle** / **Şifre sıfırla** — arayüze girmeden yönetim
- **Şemayı güncelle** — sürüm yükseltmelerinden sonra
- **Tüm oturumları kapat** — herkesi çıkışa zorlar (şüpheli durumda)

---

## Sorun giderme

| Belirti | Çözüm |
|---|---|
| `"Kayitlar" sayfası bulunamadı` | `kurulumYap` çalıştırılmamış. Apps Script'ten veya e-tablo menüsünden çalıştırın. |
| Fonksiyon listesinde `kurulumYap` yok, `doGet` yazıyor | Liste yalnızca açık dosyanın fonksiyonlarını gösterir. Soldan **`Kurulum`** dosyasına tıklayın. |
| Kurulum çalıştı ama geçici şifreyi göremedim | Düzenleyicinin altındaki **Yürütme günlüğü**'ne bakın. Orada da yoksa e-tablo → **EpiBlokTakip → Şifre sıfırla** ile yeni şifre üretin. |
| Giriş ekranı geliyor ama giriş olmuyor | Şifre sıfırlayın: e-tablo → **EpiBlokTakip → Şifre sıfırla**. |
| Hesap kilitlendi | 15 dakika bekleyin veya menüden şifre sıfırlayın. |
| Değişiklikler kullanıcılara yansımıyor | **Dağıt → Dağıtımları yönet → Yeni sürüm** adımı atlanmış. |
| "Bu uygulama doğrulanmadı" | Beklenen uyarı; **Gelişmiş → devam et** ile ilerleyin. |
| Menü görünmüyor | E-tablo sekmesini kapatıp yeniden açın (`onOpen` yeniden çalışır). |
| Yönetici hesabına erişilemiyor | Apps Script'te `sifreSifirlaDiyalog` yerine `kurulumYap` çalışmaz; e-tablo menüsündeki **Şifre sıfırla**'yı kullanın. |

---

## Geliştiriciler için

### Testler

Sunucu tarafı mantığı, Apps Script servislerinin bellek içi taklidi üzerinde
test edilir. Google'da hiçbir şey değiştirmez:

```bash
npm test                    # üç takımın hepsi (126 test)

node test/testler.js        # EpiBlokTakip — 58 test
node test/seminerTestleri.js # SeminerYoklama — 45 test
node test/karekodTesti.js   # Karekod üreticisi — 23 test (npm install gerektirir)

EPIBLOK_AYRINTILI=1 node test/testler.js   # sunucu uyarılarını da göster
```

Kapsam: kimlik doğrulama ve yetkilendirme, oturum yaşam döngüsü, kaba kuvvet
kilidi, kayıt doğrulamaları, süre hesapları, uyarı eşikleri, kateter çekme
kuralları, filtreler, raporlar ve formül enjeksiyonu koruması. Seminer tarafında
ayrıca yoklama kodu üretimi ve süre denetimi, mükerrer katılım engeli, toplu
program ayrıştırma ve devam çizelgesi hesapları sınanır.

Karekod üreticisi, bağımsız bir uygulamayla (npm `qrcode`) sürüm 1-10, iki hata
düzeltme seviyesi ve sekiz maskenin tamamında modül modül karşılaştırılır.
`qrcode` yalnızca testler içindir; uygulamaya girmez.

### clasp ile kurulum

Dosyaları elle kopyalamak yerine:

```bash
npm install -g @google/clasp
clasp login
clasp clone <BETIK_KIMLIGI>     # E-tablo → Apps Script → Proje Ayarları → Betik Kimliği
cp .clasp.json.ornek .clasp.json  # scriptId'yi kendi projenizinkiyle değiştirin
clasp push
```

`.clasp.json` içindeki `rootDir` `src` olarak ayarlıdır; `clasp push` `.gs`
uzantılarını Apps Script'in beklediği biçime çevirir.

### Mimari

```
src/
  appsscript.json   Manifest: saat dilimi, web uygulaması ayarları, OAuth kapsamları
  Kod.gs            doGet(), HTML birleştirme (include), sürüm
  Sabitler.gs       Sayfa/kolon şemaları, blok ve ilaç listeleri, güvenlik parametreleri
  Depo.gs           E-Tablo erişim katmanı: okuma, yazma, kilit, ayarlar, log, tarih yardımcıları
  Kimlik.gs         Şifre özetleme, oturum yönetimi, kaba kuvvet koruması
  Api.gs            Tek giriş noktası api(): yetki denetimi + tüm iş mantığı
  Index.html        Arayüz iskeleti
  Stil.html         CSS (açık/karanlık tema)
  Uygulama.html     Tarayıcı tarafı JavaScript
```

Tarayıcı hiçbir zaman e-tabloya doğrudan erişmez; tüm istekler
`google.script.run.api({islem, veri, token})` üzerinden geçer. Yetki denetimi
`Api.gs` içindeki tek `api()` fonksiyonundadır — yeni bir işlem eklerken
`ACIK_ISLEMLER` veya `YONETICI_ISLEMLERI` listelerini gözden geçirin.

Veri şeması `Sabitler.gs` içindedir. Kolon eklerken diziye **sona** ekleyin ve
`Şemayı güncelle`'yi çalıştırın; mevcut satırlar bozulmaz.

### Ölçek

Apps Script kotaları bu kullanım için fazlasıyla yeterlidir (günlük 6 saat
çalışma süresi). Kayıt sayısı 10.000'i geçtiğinde liste sorguları yavaşlayabilir;
o noktada eski yılları ayrı bir arşiv e-tablosuna taşımak yeterli olur.

---

## Lisans

MIT. Kliniğinizin ihtiyacına göre serbestçe değiştirin.
