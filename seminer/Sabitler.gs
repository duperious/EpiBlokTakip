/**
 * SeminerYoklama - Sabitler
 *
 * Sayfa adlari, kolon semalari ve secenek listeleri burada toplanmistir.
 * Sema degistirilecekse once burasi guncellenmeli, sonra semaTazele()
 * calistirilmalidir.
 */

/** Google E-Tablolar icindeki sayfa (sekme) adlari. */
const SAYFA = {
  SEMINER: 'Seminerler',
  KATILIM: 'Katilim',
  KULLANICI: 'Kullanicilar',
  LOG: 'Log',
  AYAR: 'Ayarlar'
};

/** Script Properties anahtarlari. */
const PROP = {
  BIBER: 'SIFRE_BIBERI',
  OTURUM_ONEKI: 'OTURUM_'
};

/** Oturum ve guvenlik ayarlari. */
const GUVENLIK = {
  OTURUM_SURESI_DK: 12 * 60,
  OZET_TUR_SAYISI: 4000,
  MAKS_BASARISIZ_GIRIS: 5,
  KILIT_SURESI_DK: 15
};

/** Seminer programinin kolon semasi. */
const SEMINER_KOLON = [
  'id',
  'sira',
  'tarih',
  'baslangicSaati',
  'bitisSaati',
  'konu',
  'konusmaci',
  'moderator',
  'yer',
  'tur',
  'donem',
  'durum',
  'yoklamaAcik',
  'aktifKod',
  'aktifKodZamani',
  'notlar',
  'olusturmaZamani',
  'olusturan',
  'guncellemeZamani',
  'guncelleyen',
  'silindi'
];

/** Katilim kayitlarinin kolon semasi. */
const KATILIM_KOLON = [
  'id',
  'seminerId',
  'adSoyad',
  'sicilNo',
  'unvan',
  'birim',
  'zaman',
  'yontem',
  'not',
  'kaydeden',
  'silindi'
];

const KULLANICI_KOLON = [
  'kullaniciAdi', 'adSoyad', 'rol', 'sifreOzet', 'tuz',
  'aktif', 'olusturmaZamani', 'sonGiris', 'sifreYenilensin'
];

const LOG_KOLON = ['zaman', 'kullanici', 'islem', 'hedefId', 'detay'];
const AYAR_KOLON = ['anahtar', 'deger', 'aciklama'];

/** Sayfa adi -> kolon semasi eslesmesi. */
const SEMA = {};
SEMA[SAYFA.SEMINER] = SEMINER_KOLON;
SEMA[SAYFA.KATILIM] = KATILIM_KOLON;
SEMA[SAYFA.KULLANICI] = KULLANICI_KOLON;
SEMA[SAYFA.LOG] = LOG_KOLON;
SEMA[SAYFA.AYAR] = AYAR_KOLON;

/** Duz metin olarak bicimlenecek kolonlar (tarih ve numaralar bozulmasin). */
const METIN_KOLONLAR = [
  'tarih', 'baslangicSaati', 'bitisSaati', 'zaman', 'sicilNo',
  'olusturmaZamani', 'guncellemeZamani', 'sonGiris', 'donem', 'aktifKodZamani'
];

/** Varsayilan ayarlar - Ayarlar sayfasindan degistirilebilir. */
const VARSAYILAN_AYARLAR = [
  ['kurumAdi', 'Anesteziyoloji ve Reanimasyon Kliniği', 'Ekranlarda görünen klinik/kurum adı'],
  ['egitimYili', '', 'Aktif eğitim yılı, örn. 2026-2027 (boşsa tüm dönemler listelenir)'],
  ['kodYenilemeSaniye', '90', 'Karekodun kaç saniyede bir yenileneceği. 0 = yenileme yok'],
  ['sicilZorunlu', 'hayir', 'evet/hayir - katılımda sicil/kurum numarası zorunlu olsun mu'],
  ['birimZorunlu', 'hayir', 'evet/hayir - katılımda birim/klinik alanı zorunlu olsun mu'],
  ['mukerrerEngelle', 'evet', 'evet/hayir - aynı kişi aynı seminere iki kez kaydolmasın'],
  ['varsayilanYer', '', 'Yeni seminerlerde önerilen yer, örn. Seminer Salonu'],
  ['varsayilanBaslangic', '08:00', 'Yeni seminerlerde önerilen başlangıç saati'],
  ['varsayilanBitis', '09:00', 'Yeni seminerlerde önerilen bitiş saati'],
  ['webUygulamaAdresi', '', 'Karekoda gömülecek adres. Boşsa sistem kendi adresini kullanır']
];

/** Seminer turleri. */
const SEMINER_TURLERI = [
  'Seminer',
  'Olgu sunumu',
  'Makale saati',
  'Mortalite - morbidite toplantısı',
  'Konsey',
  'Kurs / uygulamalı eğitim',
  'Konuk konuşmacı',
  'Diğer'
];

/** Katilimci unvanlari. */
const UNVANLAR = [
  'Araştırma görevlisi',
  'Uzman doktor',
  'Öğretim üyesi',
  'Yan dal araştırma görevlisi',
  'Intörn / öğrenci',
  'Hemşire / teknisyen',
  'Diğer'
];

/** Seminer durumlari. */
const DURUM = {
  PLANLANDI: 'Planlandı',
  YAPILDI: 'Yapıldı',
  IPTAL: 'İptal'
};

/** Yoklama kodunda kullanilan karakterler (karistirilabilecekler cikarildi). */
const KOD_ALFABESI = '34679ACDEFGHJKLMNPQRTUVWXY';

/** Yoklama kodunun uzunlugu. */
const KOD_UZUNLUGU = 6;

/** Kod onbellek anahtari oneki. */
const KOD_ONEKI = 'yoklamaKodu_';
