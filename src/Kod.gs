/**
 * EpiBlokTakip
 * Anestezi kliniği için epidural / perinöral kateter ve sinir bloğu takip sistemi.
 *
 * Google Apps Script web uygulaması. Veriler, betiğin bağlı olduğu Google
 * E-Tablo dosyasında saklanır; başka hiçbir sunucuya veri gönderilmez.
 *
 * Kurulum adımları için README.md dosyasına bakınız.
 */

/** Uygulama surumu - arayuzde ve raporlarda gosterilir. */
const SURUM = '1.0.0';

/**
 * Web uygulamasinin giris noktasi.
 * Tum ekranlar tek sayfa icinde (SPA) calisir.
 */
function doGet() {
  const sablon = HtmlService.createTemplateFromFile('Index');
  sablon.klinikAdi = guvenliKlinikAdi_();
  sablon.surum = SURUM;

  return sablon.evaluate()
    .setTitle('EpiBlokTakip')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Kurulum yapilmamis olsa bile calisan klinik adi okuyucusu. */
function guvenliKlinikAdi_() {
  try {
    return ayarAl_('klinikAdi', 'Anesteziyoloji ve Reanimasyon Kliniği');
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
