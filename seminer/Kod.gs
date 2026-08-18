/**
 * SeminerYoklama
 * Klinik seminer programı ve karekodlu yoklama sistemi.
 *
 * Google Apps Script web uygulaması. Veriler, betiğin bağlı olduğu Google
 * E-Tablo dosyasında saklanır.
 *
 * Ekranlar:
 *   ?yonetim=1        Eğitim sorumlusu girişi → seminer seçimi → karekod ekranı
 *   ?s=<id>&k=<kod>   Karekod okutulduğunda açılan katılım formu
 *   (parametresiz)    Kod ile katılım sayfası (karekod okutamayanlar için)
 *
 * Kurulum adımları için seminer/README.md dosyasına bakınız.
 */

/** Uygulama surumu. */
const SURUM = '1.0.0';

/**
 * Web uygulamasinin giris noktasi.
 * @param {Object} e sorgu parametrelerini tasiyan olay nesnesi
 */
function doGet(e) {
  const parametreler = (e && e.parameter) ? e.parameter : {};

  if (parametreler.yonetim) {
    return sablonSun_('Index', {
      kurumAdi: guvenliKurumAdi_(),
      surum: SURUM
    }, 'Seminer Yoklama - Yönetim');
  }

  return sablonSun_('Katilim', {
    kurumAdi: guvenliKurumAdi_(),
    surum: SURUM,
    seminerId: kimlikSuz_(parametreler.s),
    kod: kodSuz_(parametreler.k)
  }, 'Seminer Yoklama');
}

/**
 * URL parametreleri sayfaya gomulecegi icin kati bir karakter kumesine
 * indirgenir. Boylece sablona tirnak, ters bolu veya etiket karakteri
 * gecemez ve gomme islemi guvenli olur.
 */
function kimlikSuz_(deger) {
  return String(deger || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 60);
}

function kodSuz_(deger) {
  return String(deger || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 12);
}

/** Sablonu degiskenlerle doldurup HTML ciktisi olarak dondurur. */
function sablonSun_(dosyaAdi, degiskenler, baslik) {
  const sablon = HtmlService.createTemplateFromFile(dosyaAdi);
  Object.keys(degiskenler).forEach(function (anahtar) {
    sablon[anahtar] = degiskenler[anahtar];
  });

  return sablon.evaluate()
    .setTitle(baslik)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Kurulum yapilmamis olsa bile calisan kurum adi okuyucusu. */
function guvenliKurumAdi_() {
  try {
    return ayarAl_('kurumAdi', 'Anesteziyoloji ve Reanimasyon Kliniği');
  } catch (e) {
    return 'Anesteziyoloji ve Reanimasyon Kliniği';
  }
}

/**
 * HTML dosyalarini birbirinin icine gomer.
 * Kullanim: <?!= include('Stil'); ?>
 */
function include(dosyaAdi) {
  return HtmlService.createHtmlOutputFromFile(dosyaAdi).getContent();
}
