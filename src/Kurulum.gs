/**
 * EpiBlokTakip - Kurulum ve bakim islemleri
 *
 * Bu dosyadaki fonksiyonlar Apps Script duzenleyicisinden veya e-tablodaki
 * "EpiBlokTakip" menusunden elle calistirilir. Web arayuzu bu fonksiyonlari
 * cagirmaz.
 */

/** E-tablo acildiginda yonetim menusunu ekler. */
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('EpiBlokTakip')
      .addItem('1. Kurulumu yap / tamamla', 'kurulumYap')
      .addItem('2. Kullanıcı ekle', 'kullaniciEkleDiyalog')
      .addItem('3. Şifre sıfırla', 'sifreSifirlaDiyalog')
      .addSeparator()
      .addItem('Şemayı güncelle (yeni sürüm sonrası)', 'semaTazele')
      .addItem('Tüm oturumları kapat', 'tumOturumlariKapat')
      .addToUi();
  } catch (e) {
    console.warn('Menü eklenemedi: ' + e.message);
  }
}

/**
 * Gerekli sayfalari, basliklari ve varsayilan ayarlari olusturur.
 * Birden fazla kez calistirilabilir; var olan veriyi bozmaz.
 */
function kurulumYap() {
  const tablo = tabloAl_();

  Object.keys(SEMA).forEach(function (sayfaAdi) {
    sayfaHazirla_(tablo, sayfaAdi, SEMA[sayfaAdi]);
  });

  // Varsayilan ayarlari yalnizca eksikse ekle.
  const mevcutAyarlar = {};
  satirlariOku_(SAYFA.AYAR).forEach(function (satir) {
    mevcutAyarlar[satir.anahtar] = true;
  });
  VARSAYILAN_AYARLAR.forEach(function (ayar) {
    if (!mevcutAyarlar[ayar[0]]) {
      satirEkle_(SAYFA.AYAR, { anahtar: ayar[0], deger: ayar[1], aciklama: ayar[2] });
    }
  });

  biberAl_(); // gizli anahtari uret

  // Hic kullanici yoksa bir yonetici hesabi olustur.
  let mesaj = 'Kurulum tamamlandı.';
  if (satirlariOku_(SAYFA.KULLANICI).length === 0) {
    const gecici = rastgeleSifreUret_();
    kullaniciOlustur_('admin', 'Yönetici', 'admin', gecici, true);
    mesaj = 'Kurulum tamamlandı.\n\n' +
      'Yönetici hesabı oluşturuldu:\n' +
      '  Kullanıcı adı : admin\n' +
      '  Geçici şifre  : ' + gecici + '\n\n' +
      'İlk girişte şifreyi değiştirmeniz istenecek. Bu şifreyi şimdi not alın; ' +
      'bir daha gösterilmeyecek.';
    console.log(mesaj);
  }

  bilgiGoster_('EpiBlokTakip', mesaj);
  return mesaj;
}

/** Bir sayfayi olusturur veya basliklarini tamamlar. */
function sayfaHazirla_(tablo, sayfaAdi, kolonlar) {
  let sayfa = tablo.getSheetByName(sayfaAdi);
  if (!sayfa) {
    sayfa = tablo.insertSheet(sayfaAdi);
  }

  const mevcutBasliklar = basliklariAl_(sayfa);
  if (mevcutBasliklar.length === 0) {
    sayfa.getRange(1, 1, 1, kolonlar.length).setValues([kolonlar]);
  } else {
    // Eksik kolonlari sona ekle (surum yukseltmeleri icin).
    const eksikler = kolonlar.filter(function (k) {
      return mevcutBasliklar.indexOf(k) === -1;
    });
    if (eksikler.length) {
      sayfa.getRange(1, mevcutBasliklar.length + 1, 1, eksikler.length).setValues([eksikler]);
    }
  }

  const basliklar = basliklariAl_(sayfa);
  sayfa.getRange(1, 1, 1, basliklar.length)
    .setFontWeight('bold')
    .setBackground('#e8eef7');
  sayfa.setFrozenRows(1);

  // Tarih ve numara kolonlarini duz metin olarak bicimlendir.
  basliklar.forEach(function (baslik, i) {
    if (METIN_KOLONLAR.indexOf(baslik) !== -1) {
      sayfa.getRange(2, i + 1, Math.max(sayfa.getMaxRows() - 1, 1), 1).setNumberFormat('@');
    }
  });

  if (sayfaAdi === SAYFA.KULLANICI) {
    // Sifre ozetlerinin yanlislikla goze carpmamasi icin daralt.
    const ozetIndeksi = basliklar.indexOf('sifreOzet');
    const tuzIndeksi = basliklar.indexOf('tuz');
    if (ozetIndeksi !== -1) sayfa.setColumnWidth(ozetIndeksi + 1, 60);
    if (tuzIndeksi !== -1) sayfa.setColumnWidth(tuzIndeksi + 1, 60);
  }
}

/** Yeni surumlerde eklenen kolonlari mevcut tabloya isler. */
function semaTazele() {
  const tablo = tabloAl_();
  Object.keys(SEMA).forEach(function (sayfaAdi) {
    sayfaHazirla_(tablo, sayfaAdi, SEMA[sayfaAdi]);
  });
  bilgiGoster_('EpiBlokTakip', 'Şema güncellendi. Mevcut kayıtlar korundu.');
}

/** Rastgele, okunabilir gecici sifre uretir. */
function rastgeleSifreUret_() {
  const harfler = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
  const rakamlar = '23456789';
  const havuz = harfler + rakamlar;
  let sifre = '';
  for (let i = 0; i < 10; i++) {
    sifre += havuz.charAt(Math.floor(Math.random() * havuz.length));
  }
  // En az bir harf ve bir rakam garantisi.
  sifre += harfler.charAt(Math.floor(Math.random() * harfler.length));
  sifre += rakamlar.charAt(Math.floor(Math.random() * rakamlar.length));
  return sifre;
}

/** Menuden kullanici ekleme diyalogu. */
function kullaniciEkleDiyalog() {
  const ui = SpreadsheetApp.getUi();

  const adCevap = ui.prompt('Kullanıcı ekle', 'Kullanıcı adı (İngilizce küçük harf, örn. ozan.donmez):', ui.ButtonSet.OK_CANCEL);
  if (adCevap.getSelectedButton() !== ui.Button.OK) return;

  const isimCevap = ui.prompt('Kullanıcı ekle', 'Ad Soyad (örn. Dr. Ozan Dönmez):', ui.ButtonSet.OK_CANCEL);
  if (isimCevap.getSelectedButton() !== ui.Button.OK) return;

  const rolCevap = ui.prompt('Kullanıcı ekle', 'Rol: admin veya doktor', ui.ButtonSet.OK_CANCEL);
  if (rolCevap.getSelectedButton() !== ui.Button.OK) return;

  try {
    const gecici = rastgeleSifreUret_();
    const kullaniciAdi = kullaniciOlustur_(
      adCevap.getResponseText(),
      isimCevap.getResponseText(),
      rolCevap.getResponseText().trim().toLowerCase(),
      gecici,
      true
    );
    ui.alert('Kullanıcı oluşturuldu',
      'Kullanıcı adı : ' + kullaniciAdi + '\nGeçici şifre  : ' + gecici +
      '\n\nBu şifreyi kullanıcıya iletin. İlk girişte değiştirmesi istenecek.',
      ui.ButtonSet.OK);
  } catch (e) {
    ui.alert('Hata', e.message, ui.ButtonSet.OK);
  }
}

/** Menuden sifre sifirlama diyalogu. */
function sifreSifirlaDiyalog() {
  const ui = SpreadsheetApp.getUi();
  const cevap = ui.prompt('Şifre sıfırla', 'Şifresi sıfırlanacak kullanıcı adı:', ui.ButtonSet.OK_CANCEL);
  if (cevap.getSelectedButton() !== ui.Button.OK) return;

  const kullaniciAdi = cevap.getResponseText().trim().toLowerCase();
  try {
    if (!kullaniciBul_(kullaniciAdi)) throw new Error('Kullanıcı bulunamadı.');
    const gecici = rastgeleSifreUret_();
    sifreAta_(kullaniciAdi, gecici, true);
    kullanicininOturumlariniKapat_(kullaniciAdi, null);
    logYaz_('sistem', 'Şifre sıfırlandı (menü)', kullaniciAdi, '');
    ui.alert('Şifre sıfırlandı', 'Yeni geçici şifre: ' + gecici, ui.ButtonSet.OK);
  } catch (e) {
    ui.alert('Hata', e.message, ui.ButtonSet.OK);
  }
}

/** Tum aktif oturumlari sonlandirir. */
function tumOturumlariKapat() {
  const ozellikler = PropertiesService.getScriptProperties();
  const tumu = ozellikler.getProperties();
  let sayi = 0;
  Object.keys(tumu).forEach(function (anahtar) {
    if (anahtar.indexOf(PROP.OTURUM_ONEKI) === 0) {
      ozellikler.deleteProperty(anahtar);
      CacheService.getScriptCache().remove(anahtar);
      sayi++;
    }
  });
  bilgiGoster_('EpiBlokTakip', sayi + ' oturum kapatıldı. Herkesin yeniden giriş yapması gerekecek.');
}

/** Kullanici arayuzu varsa uyari kutusu gosterir, yoksa gunluge yazar. */
function bilgiGoster_(baslik, mesaj) {
  try {
    SpreadsheetApp.getUi().alert(baslik, mesaj, SpreadsheetApp.getUi().ButtonSet.OK);
  } catch (e) {
    console.log(baslik + ': ' + mesaj);
  }
}
