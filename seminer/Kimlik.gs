/**
 * SeminerYoklama - Kimlik dogrulama ve oturum yonetimi
 *
 * Sifreler asla duz metin saklanmaz. Her kullanici icin rastgele bir tuz
 * (salt) uretilir, sifre bu tuz ve betige ozel gizli bir "biber" (pepper) ile
 * birlestirilerek binlerce tur SHA-256'dan gecirilir. Biber, e-tabloda degil
 * Script Properties icinde durur; boylece tablo dosyasini goren biri (or.
 * yanlislikla paylasilan bir link) sifre ozetlerini kaba kuvvetle cozemez.
 */

/** Betige ozel gizli anahtari dondurur; yoksa uretir. */
function biberAl_() {
  const ozellikler = PropertiesService.getScriptProperties();
  let biber = ozellikler.getProperty(PROP.BIBER);
  if (!biber) {
    biber = Utilities.base64Encode(Utilities.getUuid() + Utilities.getUuid());
    ozellikler.setProperty(PROP.BIBER, biber);
  }
  return biber;
}

/** Rastgele tuz uretir. */
function tuzUret_() {
  return Utilities.base64Encode(Utilities.getUuid()).replace(/=+$/, '');
}

/** Sifreyi tuz + biber ile cok turlu SHA-256'dan gecirir. */
function sifreOzetle_(sifre, tuz) {
  let ara = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    tuz + '|' + sifre + '|' + biberAl_(),
    Utilities.Charset.UTF_8
  );
  for (let i = 1; i < GUVENLIK.OZET_TUR_SAYISI; i++) {
    ara = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, ara);
  }
  return Utilities.base64Encode(ara);
}

/** Zamanlama saldirilarina karsi sabit sureli karsilastirma. */
function guvenliKarsilastir_(a, b) {
  const metinA = String(a || '');
  const metinB = String(b || '');
  if (metinA.length !== metinB.length) return false;
  let fark = 0;
  for (let i = 0; i < metinA.length; i++) {
    fark |= metinA.charCodeAt(i) ^ metinB.charCodeAt(i);
  }
  return fark === 0;
}

/* ------------------------------------------------------------------ */
/* Kullanici islemleri                                                 */
/* ------------------------------------------------------------------ */

/** Kullanici adina gore kullanici satirini bulur. */
function kullaniciBul_(kullaniciAdi) {
  const aranan = String(kullaniciAdi || '').trim().toLowerCase();
  if (!aranan) return null;
  const kullanicilar = satirlariOku_(SAYFA.KULLANICI);
  for (let i = 0; i < kullanicilar.length; i++) {
    if (String(kullanicilar[i].kullaniciAdi).trim().toLowerCase() === aranan) {
      return kullanicilar[i];
    }
  }
  return null;
}

/** Sifre kurallarini denetler. */
function sifreDogrula_(sifre) {
  const metin = String(sifre || '');
  if (metin.length < 8) {
    throw new Error('Şifre en az 8 karakter olmalıdır.');
  }
  if (!/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(metin) || !/[0-9]/.test(metin)) {
    throw new Error('Şifre en az bir harf ve bir rakam içermelidir.');
  }
  return metin;
}

/**
 * Yeni kullanici olusturur.
 * @param {string} kullaniciAdi
 * @param {string} adSoyad
 * @param {string} rol 'admin' veya 'doktor'
 * @param {string} sifre
 * @param {boolean} sifreYenilensin ilk giriste sifre degistirme zorunlulugu
 */
function kullaniciOlustur_(kullaniciAdi, adSoyad, rol, sifre, sifreYenilensin) {
  const temizAd = String(kullaniciAdi || '').trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,32}$/.test(temizAd)) {
    throw new Error('Kullanıcı adı 3-32 karakter olmalı; sadece İngilizce küçük harf, rakam, nokta, tire ve alt çizgi içerebilir.');
  }
  if (kullaniciBul_(temizAd)) {
    throw new Error('"' + temizAd + '" kullanıcı adı zaten kayıtlı.');
  }
  sifreDogrula_(sifre);

  const tuz = tuzUret_();
  satirEkle_(SAYFA.KULLANICI, {
    kullaniciAdi: temizAd,
    adSoyad: String(adSoyad || temizAd).trim(),
    rol: rol === 'admin' ? 'admin' : 'doktor',
    sifreOzet: sifreOzetle_(sifre, tuz),
    tuz: tuz,
    aktif: 'evet',
    olusturmaZamani: simdiIso_(),
    sonGiris: '',
    sifreYenilensin: sifreYenilensin ? 'evet' : 'hayir'
  });
  return temizAd;
}

/** Kullanicinin sifresini degistirir. */
function sifreAta_(kullaniciAdi, yeniSifre, sifreYenilensin) {
  sifreDogrula_(yeniSifre);
  const tuz = tuzUret_();
  const guncellendi = satirGuncelle_(SAYFA.KULLANICI, 'kullaniciAdi', kullaniciAdi, {
    tuz: tuz,
    sifreOzet: sifreOzetle_(yeniSifre, tuz),
    sifreYenilensin: sifreYenilensin ? 'evet' : 'hayir'
  });
  if (!guncellendi) throw new Error('Kullanıcı bulunamadı: ' + kullaniciAdi);
}

/* ------------------------------------------------------------------ */
/* Kaba kuvvet korumasi                                                */
/* ------------------------------------------------------------------ */

function basarisizAnahtar_(kullaniciAdi) {
  return 'bg_' + String(kullaniciAdi || '').toLowerCase();
}

/** Hesap kilitli mi? Kilitliyse kalan dakikayi dondurur, degilse 0. */
function kilitKalanDakika_(kullaniciAdi) {
  const onbellek = CacheService.getScriptCache();
  const kayit = onbellek.get(basarisizAnahtar_(kullaniciAdi));
  if (!kayit) return 0;
  const veri = JSON.parse(kayit);
  if (!veri.kilitBitis) return 0;
  const kalan = (veri.kilitBitis - Date.now()) / 60000;
  return kalan > 0 ? Math.ceil(kalan) : 0;
}

function basarisizGirisKaydet_(kullaniciAdi) {
  const onbellek = CacheService.getScriptCache();
  const anahtar = basarisizAnahtar_(kullaniciAdi);
  const mevcut = onbellek.get(anahtar);
  const veri = mevcut ? JSON.parse(mevcut) : { sayi: 0, kilitBitis: 0 };
  veri.sayi += 1;
  if (veri.sayi >= GUVENLIK.MAKS_BASARISIZ_GIRIS) {
    veri.kilitBitis = Date.now() + GUVENLIK.KILIT_SURESI_DK * 60000;
    veri.sayi = 0;
  }
  onbellek.put(anahtar, JSON.stringify(veri), GUVENLIK.KILIT_SURESI_DK * 60);
}

function basarisizGirisTemizle_(kullaniciAdi) {
  CacheService.getScriptCache().remove(basarisizAnahtar_(kullaniciAdi));
}

/* ------------------------------------------------------------------ */
/* Oturum yonetimi                                                     */
/* ------------------------------------------------------------------ */

/** Yeni oturum acar ve token dondurur. */
function oturumAc_(kullanici) {
  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  const oturum = {
    kullaniciAdi: kullanici.kullaniciAdi,
    adSoyad: kullanici.adSoyad,
    rol: kullanici.rol,
    bitis: Date.now() + GUVENLIK.OTURUM_SURESI_DK * 60000
  };
  oturumYaz_(token, oturum);
  eskiOturumlariTemizle_();
  return { token: token, oturum: oturum };
}

function oturumYaz_(token, oturum) {
  const metin = JSON.stringify(oturum);
  PropertiesService.getScriptProperties().setProperty(PROP.OTURUM_ONEKI + token, metin);
  // Onbellek yalnizca hizlandirma amacli; en fazla 6 saat tutabilir.
  CacheService.getScriptCache().put(PROP.OTURUM_ONEKI + token, metin, 21600);
}

/**
 * Token'i dogrular. Gecerliyse oturum nesnesini, degilse null dondurur.
 * Suresi yarilanmis oturumlarin bitis zamani otomatik uzatilir.
 */
function oturumDogrula_(token) {
  if (!token || typeof token !== 'string' || token.length < 32) return null;
  const anahtar = PROP.OTURUM_ONEKI + token;

  let metin = CacheService.getScriptCache().get(anahtar);
  if (!metin) {
    metin = PropertiesService.getScriptProperties().getProperty(anahtar);
  }
  if (!metin) return null;

  let oturum;
  try {
    oturum = JSON.parse(metin);
  } catch (e) {
    return null;
  }

  if (!oturum.bitis || oturum.bitis < Date.now()) {
    oturumKapat_(token);
    return null;
  }

  const toplamSure = GUVENLIK.OTURUM_SURESI_DK * 60000;
  if (oturum.bitis - Date.now() < toplamSure / 2) {
    oturum.bitis = Date.now() + toplamSure;
    oturumYaz_(token, oturum);
  }
  return oturum;
}

/** Oturumu sonlandirir. */
function oturumKapat_(token) {
  if (!token) return;
  const anahtar = PROP.OTURUM_ONEKI + token;
  PropertiesService.getScriptProperties().deleteProperty(anahtar);
  CacheService.getScriptCache().remove(anahtar);
}

/** Suresi dolmus oturum kayitlarini siler. */
function eskiOturumlariTemizle_() {
  try {
    const ozellikler = PropertiesService.getScriptProperties();
    const tumu = ozellikler.getProperties();
    const simdi = Date.now();
    Object.keys(tumu).forEach(function (anahtar) {
      if (anahtar.indexOf(PROP.OTURUM_ONEKI) !== 0) return;
      try {
        const oturum = JSON.parse(tumu[anahtar]);
        if (!oturum.bitis || oturum.bitis < simdi) ozellikler.deleteProperty(anahtar);
      } catch (e) {
        ozellikler.deleteProperty(anahtar);
      }
    });
  } catch (e) {
    console.warn('Oturum temizliği yapılamadı: ' + e.message);
  }
}

/** Bir kullanicinin tum oturumlarini sonlandirir (sifre degisiminde). */
function kullanicininOturumlariniKapat_(kullaniciAdi, haricToken) {
  try {
    const ozellikler = PropertiesService.getScriptProperties();
    const tumu = ozellikler.getProperties();
    Object.keys(tumu).forEach(function (anahtar) {
      if (anahtar.indexOf(PROP.OTURUM_ONEKI) !== 0) return;
      if (haricToken && anahtar === PROP.OTURUM_ONEKI + haricToken) return;
      try {
        const oturum = JSON.parse(tumu[anahtar]);
        if (oturum.kullaniciAdi === kullaniciAdi) {
          ozellikler.deleteProperty(anahtar);
          CacheService.getScriptCache().remove(anahtar);
        }
      } catch (e) {
        ozellikler.deleteProperty(anahtar);
      }
    });
  } catch (e) {
    console.warn('Oturumlar kapatılamadı: ' + e.message);
  }
}

/* ------------------------------------------------------------------ */
/* Giris                                                               */
/* ------------------------------------------------------------------ */

/**
 * Kullanici adi ve sifre ile giris yapar.
 * @return {{token: string, kullanici: Object}}
 */
function girisYap_(kullaniciAdi, sifre) {
  const temizAd = String(kullaniciAdi || '').trim().toLowerCase();

  const kalanDakika = kilitKalanDakika_(temizAd);
  if (kalanDakika > 0) {
    throw new Error('Çok fazla hatalı deneme. Lütfen ' + kalanDakika + ' dakika sonra tekrar deneyin.');
  }

  const kullanici = kullaniciBul_(temizAd);
  const gecerli = kullanici &&
    String(kullanici.aktif).toLowerCase() === 'evet' &&
    guvenliKarsilastir_(sifreOzetle_(sifre, kullanici.tuz), kullanici.sifreOzet);

  if (!gecerli) {
    basarisizGirisKaydet_(temizAd);
    logYaz_(temizAd, 'Başarısız giriş', '', '');
    throw new Error('Kullanıcı adı veya şifre hatalı.');
  }

  basarisizGirisTemizle_(temizAd);
  satirGuncelle_(SAYFA.KULLANICI, 'kullaniciAdi', kullanici.kullaniciAdi, { sonGiris: simdiIso_() });
  logYaz_(kullanici.kullaniciAdi, 'Giriş', '', '');

  const acilan = oturumAc_(kullanici);
  return {
    token: acilan.token,
    kullanici: {
      kullaniciAdi: kullanici.kullaniciAdi,
      adSoyad: kullanici.adSoyad,
      rol: kullanici.rol,
      sifreYenilensin: String(kullanici.sifreYenilensin).toLowerCase() === 'evet'
    }
  };
}

/** Oturumdaki kullanicinin kendi sifresini degistirmesi. */
function kendiSifresiniDegistir_(oturum, token, eskiSifre, yeniSifre) {
  const kullanici = kullaniciBul_(oturum.kullaniciAdi);
  if (!kullanici) throw new Error('Kullanıcı bulunamadı.');
  if (!guvenliKarsilastir_(sifreOzetle_(eskiSifre, kullanici.tuz), kullanici.sifreOzet)) {
    throw new Error('Mevcut şifre hatalı.');
  }
  if (String(eskiSifre) === String(yeniSifre)) {
    throw new Error('Yeni şifre eskisinden farklı olmalıdır.');
  }
  sifreAta_(kullanici.kullaniciAdi, yeniSifre, false);
  kullanicininOturumlariniKapat_(kullanici.kullaniciAdi, token);
  logYaz_(kullanici.kullaniciAdi, 'Şifre değiştirdi', '', '');
}
