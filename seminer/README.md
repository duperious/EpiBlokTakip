# SeminerYoklama

Klinik seminer programı ve **karekodlu yoklama** sistemi.

Eğitim sorumlusu ekrandan semineri seçer, yoklamayı başlatır; projeksiyona
düşen karekodu okutan katılımcılar telefonlarından kaydolur. Yıl sonunda
kimin kaç seminere katıldığı tek tıkla çıkar.

EpiBlokTakip'ten **bağımsız** bir uygulamadır: kendi Google E-Tablo dosyası,
kendi Apps Script projesi ve kendi kullanıcı listesi vardır.

---

## Akış

```
Eğitim sorumlusu                        Katılımcı
─────────────────                       ──────────
Giriş yap
   ↓
SEMİNER SEÇİM EKRANI  ← ilk ekran
(80 seminer listeden tıklanır)
   ↓
Yoklamayı başlat
   ↓
KAREKOD EKRANI (projeksiyon)  ─────→   Karekodu okutur
   · büyük karekod                      veya 6 haneli kodu girer
   · 6 haneli yedek kod                        ↓
   · canlı katılımcı listesi            Ad soyad + ünvan
   ↓                                           ↓
Yoklamayı kapat                        "Kaydınız alındı"
```

Karekod varsayılan olarak **90 saniyede bir yenilenir**; ekranı görmeyen birinin
uzaktan yoklama vermesi zorlaşır. Telefonu olmayanlar için "Elle katılım ekle"
düğmesi vardır.

---

## Kurulum (yaklaşık 15 dakika)

### 1. Veri dosyasını oluşturun

[drive.google.com](https://drive.google.com) → **Yeni → Google E-Tablolar → Boş
e-tablo**. Adını `Seminer Yoklama Veri` yapın.

> EpiBlokTakip için kullandığınız dosyadan **ayrı** bir dosya olmalıdır.

### 2. Betik düzenleyicisini açın

E-tabloda **Uzantılar → Apps Script**. Proje adını `SeminerYoklama` yapın.

### 3. Dosyaları oluşturun

Bu klasördeki dosyaların içeriğini Apps Script projesine kopyalayın. Dosya
adlarını **birebir aynı** yazın (uzantı yazılmaz).

**Komut dosyaları** — soldaki `+` → **Komut Dosyası**:

| Apps Script'te | Bu klasörde |
|---|---|
| `Kod` | `Kod.gs` |
| `Sabitler` | `Sabitler.gs` |
| `Depo` | `Depo.gs` |
| `Kimlik` | `Kimlik.gs` |
| `Kurulum` | `Kurulum.gs` |
| `Api` | `Api.gs` |

**HTML dosyaları** — `+` → **HTML**:

| Apps Script'te | Bu klasörde |
|---|---|
| `Index` | `Index.html` |
| `Katilim` | `Katilim.html` |
| `Stil` | `Stil.html` |
| `Uygulama` | `Uygulama.html` |
| `Karekod` | `Karekod.html` |

### 4. Ayar dosyasını (manifest) güncelleyin

**Proje Ayarları** (dişli) → **"appsscript.json' bildirim dosyasını
düzenleyicide göster"** kutusunu işaretleyin → **Düzenleyici**'ye dönüp
`appsscript.json` dosyasını açın → içeriğini `appsscript.json` ile değiştirin →
**Kaydet**.

### 5. Kurulumu çalıştırın

> Fonksiyon açılır listesi yalnızca **açık olan dosyanın** fonksiyonlarını
> gösterir. Önce soldan **`Kurulum`** dosyasına tıklayın.

1. Soldan **`Kurulum`** dosyasına tıklayın.
2. Üstteki listeden **`kurulumYap`**'ı seçin → **Çalıştır**.
3. İzinleri onaylayın ("Google bu uygulamayı doğrulamadı" → **Gelişmiş → devam**).
4. Ekranda çıkan **admin kullanıcı adı ve geçici şifreyi not alın.**
   Kaçırdıysanız düzenleyicinin altındaki **Yürütme günlüğü**'ne bakın.

**Alternatif:** E-tablo sekmesini kapatıp açın → üstte **Seminer Yoklama** menüsü
belirir → **1. Kurulumu yap / tamamla**.

### 6. Web uygulamasını yayına alın

1. **Dağıt → Yeni dağıtım** → dişli → **Web uygulaması**.
2. **Yürüten:** `Ben` · **Erişimi olan:** `Herkes`
3. **Dağıt** → çıkan **`/exec` ile biten adresi** kopyalayın.

> **"Herkes" burada zorunludur.** Seminere katılanların Google hesabıyla giriş
> yapmadan yoklama verebilmesi için gerekir. Yönetim ekranı yine şifreyle korunur.

### 7. İlk giriş

Yönetim ekranı, adresin sonuna `?yonetim=1` eklenerek açılır:

```
https://script.google.com/macros/s/.../exec?yonetim=1
```

`admin` ve geçici şifreyle girin, yeni şifre belirleyin. Ardından
**Ayarlar** sekmesinden kurum adını ve eğitim yılını girin, eğitim sorumlularını
kullanıcı olarak ekleyin.

**Bu iki adresi ayırın:**

| Kim | Adres |
|---|---|
| Eğitim sorumlusu | `.../exec?yonetim=1` — yer imine ekleyin |
| Katılımcı | `.../exec` — karekod zaten buraya gider |

### 8. Karekod adresini doğrulayın

Sistem karekoda gömeceği adresi kendisi bulur. Bir seminer seçip yoklamayı
başlattığınızda karekodun altında adres görünmüyorsa veya karekod okutulduğunda
giriş ekranı çıkıyorsa: **Ayarlar → Web uygulaması adresi** alanına yukarıdaki
`/exec` adresini yapıştırın.

> Bu genellikle "test dağıtımı" (`/dev` ile biten adres) kullanıldığında olur;
> `/dev` adresi Google girişi ister ve katılımcılar için çalışmaz.

---

## Yıllık programı yükleme

**Program** sekmesi → *Yıllık programı toplu yükle*. Programı Excel veya Word'den
kopyalayıp yapıştırın. Her satır bir seminer:

```
Tarih · Saat · Konu · Konuşmacı · Moderatör · Yer
```

- Sütunlar **sekme**, `|` veya `;` ile ayrılabilir (Excel'den kopyalayınca sekme olur).
- Tarih: `05.10.2026`, `05/10/2026` veya `2026-10-05` — hepsi çalışır.
- Saat: `08:00` veya `08:00-09:00`. Saat sütunu yoksa varsayılan saat kullanılır.
- Konuşmacı ve sonrası isteğe bağlıdır.
- Başlık satırı otomatik atlanır.

**Önizle** düğmesi ne okunduğunu satır satır gösterir; okunamayan satırlar kırmızı
işaretlenir. Sonra **Programı yükle**. Aynı tarih ve konudaki kayıtlar ikinci kez
eklenmez, yani programı güncelleyip tekrar yapıştırmak güvenlidir.

---

## Seminer günü

1. Yönetim adresini açın → **Seminerler** sekmesi. Bugünün semineri en üstte,
   mavi çerçeveli görünür.
2. Seminere **tıklayın** → sunum ekranı açılır.
3. **Yoklamayı başlat** → karekod belirir. **Tam ekran** düğmesiyle projeksiyona verin.
4. Katılımcılar okutup kaydoldukça sağdaki sayaç ve liste kendiliğinden güncellenir.
5. Bitince **Yoklamayı kapat**. Kod anında geçersizleşir.

Telefonu olmayan veya karekodu okutamayan için **Elle katılım ekle**.

---

## Raporlar

**Rapor** sekmesi → dönem veya tarih aralığı seçin:

- **Devam çizelgesi:** her kişinin kaç seminere katıldığı ve yüzdesi
  (%70 üzeri yeşil, %50-70 sarı, altı kırmızı)
- Seminer bazında katılım sayıları, tür ve konuşmacı dağılımları
- Üç ayrı CSV: katılım listesi, devam çizelgesi (kişi × seminer matrisi),
  seminer listesi

---

## Ayarlar

| Ayar | Anlamı |
|---|---|
| Karekod yenileme (saniye) | Kaç saniyede bir yeni kod üretilsin. `0` = hiç yenileme (yavaş salonlar için) |
| Aynı kişi iki kez kaydolabilsin mi | Varsayılan: engelle. Sicil varsa sicile, yoksa sadeleştirilmiş ada göre denetler |
| Sicil / birim zorunlu mu | Katılım formundaki alanları zorunlu yapar |
| Varsayılan yer / saat | Yeni seminer ve toplu yüklemede kullanılır |
| Web uygulaması adresi | Karekoda gömülecek adres. Boşsa sistem kendi adresini kullanır |

---

## Güvenlik ve sınırlar

- Şifreler e-tabloda düz metin tutulmaz (tuz + gizli anahtar ile 4000 tur SHA-256).
- Yetki denetimi sunucuda tek noktada yapılır. Katılımcı tarafı yalnızca
  "kodu doğrula" ve "katılım kaydet" işlemlerine erişebilir; seminer listesini,
  raporları veya katılımcı listesini göremez.
- Karekod tamamen kendi kodumuzla üretilir; hiçbir dış servise istek gitmez.
  Üretici, bağımsız bir uygulamayla sürüm 1-10 ve sekiz maskede birebir
  karşılaştırılarak doğrulanmıştır.
- Kullanıcıdan gelen metinler e-tabloya yazılırken formül olarak yorumlanmayacak
  şekilde işaretlenir.

**Dürüst sınırlar:**

- Yenilenen kod, yoklamayı **zorlaştırır ama imkânsız kılmaz**: salondaki biri
  karekodun fotoğrafını 90 saniye içinde dışarıdaki arkadaşına gönderebilir.
  Yoklamanın doğruluğu son tahlilde yoklamayı alan kişinin gözlemine bağlıdır.
- Katılımcı kimliği ad soyad (ve isterseniz sicil) beyanına dayanır; kimlik
  doğrulaması yapılmaz.
- Sunum ekranı açıkken sunucuya 20 saniyede bir sorgu gider. Apps Script'in
  günlük çalışma kotası bu kullanım için fazlasıyla yeterlidir; ekranı seminer
  bitince kapatmak yine de iyi olur.
- Katılımcı adları kişisel veridir. Kurumunuzun KVKK kurallarına uyun; devam
  çizelgesini eğitim amacı dışında kullanmayın.

---

## Güncelleme

1. Değişen dosyaları Apps Script'te güncelleyin.
2. E-tablo → **Seminer Yoklama → Şemayı güncelle**.
3. **Dağıt → Dağıtımları yönet →** kalem → **Sürüm: Yeni sürüm → Dağıt.**
   Bu adım atlanırsa kullanıcılar eski sürümü görmeye devam eder.

---

## Sorun giderme

| Belirti | Çözüm |
|---|---|
| Fonksiyon listesinde `kurulumYap` yok | Soldan **`Kurulum`** dosyasına tıklayın |
| Karekod yerine uyarı çıkıyor | **Ayarlar → Web uygulaması adresi** alanına `/exec` adresini yazın |
| Karekod okutunca giriş ekranı çıkıyor | `/dev` adresi kullanılmış; yayınlanmış `/exec` adresini kullanın |
| "Bu kod geçerli değil" | Kod yenilenmiş olabilir; ekrandaki güncel kodu okutun. Yoklama kapalıysa açın |
| Katılımcı "kaydınız zaten alınmış" diyor | Mükerrer engelleme çalışıyor; gerçekten farklı kişiyse sicil numarası girsin |
| Sunum ekranı güncellenmiyor | Sekme arka plandayken sorgu durur; sekmeye dönün |
| Menü görünmüyor | E-tablo sekmesini kapatıp yeniden açın |

---

## Geliştiriciler için

```bash
node test/seminerTestleri.js   # 45 sunucu testi
node test/karekodTesti.js      # 23 karekod testi (npm install gerektirir)
```

Mimari EpiBlokTakip ile aynıdır: `Depo.gs` e-tabloya, `Kimlik.gs` oturumlara,
`Api.gs` iş mantığına bakar; tarayıcı yalnızca `api()` üzerinden konuşur.
`Karekod.html` bağımsız bir QR kodlayıcıdır (bayt kipi, hata düzeltme L/M,
sürüm 1-10) ve dış bağımlılığı yoktur.
