/**
 * EpiBlokTakip - Sabitler
 *
 * Uygulamanin tum sabit tanimlari (sayfa adlari, kolon semalari, listeler)
 * bu dosyada toplanmistir. Sema degistirilecsekse once burasi guncellenmeli,
 * sonra Kurulum.gs icindeki semaTazele() calistirilmalidir.
 */

/** Google E-Tablolar icindeki sayfa (sekme) adlari. */
const SAYFA = {
  KAYIT: 'Kayitlar',
  VAS: 'VAS',
  KULLANICI: 'Kullanicilar',
  LOG: 'Log',
  AYAR: 'Ayarlar'
};

/** Script Properties anahtarlari. */
const PROP = {
  BIBER: 'SIFRE_BIBERI',        // pepper - sifre ozetlerine eklenen gizli tuz
  OTURUM_ONEKI: 'OTURUM_'       // aktif oturum tokenlari
};

/** Oturum ve guvenlik ayarlari. */
const GUVENLIK = {
  OTURUM_SURESI_DK: 12 * 60,    // 12 saat - bir nobet suresi
  OZET_TUR_SAYISI: 4000,        // SHA-256 tekrar sayisi (kaba kuvvet saldirisini yavaslatir)
  MAKS_BASARISIZ_GIRIS: 5,
  KILIT_SURESI_DK: 15
};

/**
 * Kayitlar sayfasinin kolon semasi.
 * Sira onemlidir; yeni kolon eklerken sona eklenmelidir.
 */
const KAYIT_KOLON = [
  'id',
  'olusturmaZamani',
  'olusturan',
  'guncellemeZamani',
  'guncelleyen',
  'protokolNo',
  'hastaAdi',
  'yas',
  'cinsiyet',
  'servis',
  'oda',
  'tani',
  'islemTipi',
  'islemAdi',
  'taraf',
  'seviye',
  'kilavuz',
  'kateterDerinlik',
  'ilac',
  'dozVolum',
  'infuzyon',
  'uygulayan',
  'uygulamaZamani',
  'planlananGun',
  'cekilmeZamani',
  'ceken',
  'ucTam',
  'cekilmeNotu',
  'komplikasyon',
  'durum',
  'notlar',
  'silindi'
];

/** VAS / takip olcumleri sayfasinin kolon semasi. */
const VAS_KOLON = [
  'id',
  'kayitId',
  'olcumZamani',
  'vasIstirahat',
  'vasHareket',
  'bromage',
  'duyusalSeviye',
  'kurtarmaAnaljezi',
  'yanEtki',
  'kateterYeri',
  'olcen',
  'not',
  'kayitZamani',
  'silindi'
];

/** Kullanicilar sayfasinin kolon semasi. */
const KULLANICI_KOLON = [
  'kullaniciAdi',
  'adSoyad',
  'rol',
  'sifreOzet',
  'tuz',
  'aktif',
  'olusturmaZamani',
  'sonGiris',
  'sifreYenilensin'
];

/** Denetim kaydi (audit log) sayfasinin kolon semasi. */
const LOG_KOLON = ['zaman', 'kullanici', 'islem', 'hedefId', 'detay'];

/** Ayarlar sayfasinin kolon semasi. */
const AYAR_KOLON = ['anahtar', 'deger', 'aciklama'];

/** Sayfa adi -> kolon semasi eslesmesi. */
const SEMA = {};
SEMA[SAYFA.KAYIT] = KAYIT_KOLON;
SEMA[SAYFA.VAS] = VAS_KOLON;
SEMA[SAYFA.KULLANICI] = KULLANICI_KOLON;
SEMA[SAYFA.LOG] = LOG_KOLON;
SEMA[SAYFA.AYAR] = AYAR_KOLON;

/** Duz metin olarak saklanacak kolonlar (tarih ve numara bozulmasin diye). */
const METIN_KOLONLAR = [
  'protokolNo', 'olusturmaZamani', 'guncellemeZamani', 'uygulamaZamani',
  'cekilmeZamani', 'olcumZamani', 'kayitZamani', 'sonGiris', 'zaman', 'seviye'
];

/** Varsayilan ayarlar - Ayarlar sayfasindan degistirilebilir. */
const VARSAYILAN_AYARLAR = [
  ['klinikAdi', 'Anesteziyoloji ve Reanimasyon Kliniği', 'Uygulama başlığında görünen klinik adı'],
  ['kateterUyariGun', '4', 'Bu gün sayısını aşan aktif kateterler panelde uyarı verir'],
  ['vasUyariEsigi', '4', 'Bu değerin üzerindeki VAS skorları uyarı olarak işaretlenir'],
  ['hastaAdiZorunlu', 'hayir', 'evet/hayir - KVKK gereği varsayılan olarak protokol no yeterlidir']
];

/** Islem tipleri. */
const ISLEM_TIPLERI = ['Epidural kateter', 'Perinöral kateter', 'Sinir bloğu (tek doz)', 'Diğer'];

/** Islem tipine gore onerilen islem adlari (arayuzde datalist olarak sunulur). */
const ISLEM_ADLARI = {
  'Epidural kateter': [
    'Torakal epidural', 'Lomber epidural', 'Kaudal epidural', 'Epidural (doğum analjezisi)'
  ],
  'Perinöral kateter': [
    'İnterskalen kateter', 'Supraklaviküler kateter', 'İnfraklaviküler kateter',
    'Aksiller kateter', 'Femoral kateter', 'Addüktör kanal kateteri',
    'Popliteal siyatik kateter', 'ESP kateter', 'Paravertebral kateter',
    'Serratus anterior kateter', 'Kuadratus lumborum kateteri', 'TAP kateter'
  ],
  'Sinir bloğu (tek doz)': [
    'İnterskalen blok', 'Supraklaviküler blok', 'İnfraklaviküler blok', 'Aksiller blok',
    'Femoral blok', 'Addüktör kanal bloğu', 'Fasya iliaka bloğu', 'PENG bloğu',
    'Popliteal siyatik blok', 'Siyatik blok (subgluteal)', 'ESP bloğu', 'Paravertebral blok',
    'Serratus anterior blok', 'PECS I/II', 'TAP bloğu', 'Kuadratus lumborum bloğu',
    'Rektus kılıf bloğu', 'İlioinguinal / iliohipogastrik blok', 'İnterkostal blok',
    'Servikal pleksus bloğu', 'Genikülar sinir bloğu', 'Stellat ganglion bloğu',
    'Spinal anestezi (tek doz)', 'Diğer'
  ]
};

/** Sik kullanilan lokal anestezik ve adjuvanlar. */
const ILAC_ONERILERI = [
  'Bupivakain %0.5', 'Bupivakain %0.25', 'Bupivakain %0.125',
  'Levobupivakain %0.5', 'Levobupivakain %0.25', 'Levobupivakain %0.125',
  'Ropivakain %0.75', 'Ropivakain %0.5', 'Ropivakain %0.2', 'Ropivakain %0.1',
  'Lidokain %2', 'Lidokain %1', 'Prilokain %2',
  'Levobupivakain %0.125 + Fentanil 2 mcg/mL',
  'Bupivakain %0.1 + Fentanil 2 mcg/mL',
  '+ Deksametazon 4 mg', '+ Deksmedetomidin 50 mcg', '+ Adrenalin 1:200.000'
];

/** Kilavuzluk yontemi. */
const KILAVUZ_SECENEKLERI = ['USG', 'USG + nörostimülatör', 'Nörostimülatör', 'Anatomik (landmark)', 'Direnç kaybı (LOR)', 'Floroskopi'];

/** Taraf secenekleri. */
const TARAF_SECENEKLERI = ['Sağ', 'Sol', 'Bilateral', 'Orta hat'];

/** Kayit durumlari. */
const DURUM = {
  AKTIF: 'Aktif',
  CEKILDI: 'Çekildi',
  TAMAMLANDI: 'Tamamlandı'
};

/** Kateter cekildiginde sorulan komplikasyon / yan etki secenekleri. */
const KOMPLIKASYON_SECENEKLERI = [
  'Yok',
  'Kateter yerinden çıktı (dislokasyon)',
  'Giriş yerinde kızarıklık / enflamasyon',
  'Giriş yerinde akıntı',
  'Şüpheli enfeksiyon',
  'Kateter ucu kopması',
  'Yetersiz analjezi',
  'Motor blok',
  'Hipotansiyon',
  'İdrar retansiyonu',
  'Bulantı / kusma',
  'Kaşıntı',
  'Dural ponksiyon / baş ağrısı',
  'Hematom',
  'Lokal anestezik sistemik toksisitesi (LAST)',
  'Diğer'
];

/** Takip olcumlerinde isaretlenebilecek yan etkiler. */
const YAN_ETKI_SECENEKLERI = [
  'Yok', 'Bulantı', 'Kusma', 'Kaşıntı', 'Hipotansiyon', 'Bradikardi',
  'Motor blok', 'Uyuşukluk / parestezi', 'İdrar retansiyonu', 'Sedasyon', 'Diğer'
];

/** Bromage motor blok skalasi. */
const BROMAGE_SECENEKLERI = [
  '0 - Motor blok yok',
  '1 - Dizini bükebiliyor, kalçayı kaldıramıyor',
  '2 - Sadece ayak bileğini oynatabiliyor',
  '3 - Tam motor blok'
];

/** Kateter giris yeri degerlendirmesi. */
const KATETER_YERI_SECENEKLERI = ['Temiz', 'Hafif kızarık', 'Kızarık / hassas', 'Akıntılı', 'Kateter kaymış'];
