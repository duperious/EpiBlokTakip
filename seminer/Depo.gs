/**
 * SeminerYoklama - Depo (veri erisim katmani)
 *
 * Google E-Tablolar ile konusan tek yer burasidir. Ust katmanlar (Api.gs,
 * Kimlik.gs) yalnizca bu dosyadaki fonksiyonlari cagirir. Tum degerler
 * getDisplayValues() ile metin olarak okunur; boylece tarih/saat ve protokol
 * numaralari yerel bicimlendirmeden etkilenmez.
 */

/** Uygulamanin bagli oldugu e-tabloyu dondurur. */
function tabloAl_() {
  const tablo = SpreadsheetApp.getActiveSpreadsheet();
  if (!tablo) {
    throw new Error('Veri tablosuna ulaşılamadı. Bu betik bir Google E-Tablo dosyasına bağlı olmalıdır.');
  }
  return tablo;
}

/** Adi verilen sayfayi dondurur; yoksa hata firlatir. */
function sayfaAl_(sayfaAdi) {
  const sayfa = tabloAl_().getSheetByName(sayfaAdi);
  if (!sayfa) {
    throw new Error('"' + sayfaAdi + '" sayfası bulunamadı. Lütfen Apps Script içinden kurulumYap() fonksiyonunu çalıştırın.');
  }
  return sayfa;
}

/** Sayfanin ilk satirindaki basliklari dondurur. */
function basliklariAl_(sayfa) {
  const sonKolon = sayfa.getLastColumn();
  if (sonKolon === 0) return [];
  return sayfa.getRange(1, 1, 1, sonKolon).getValues()[0].map(function (b) {
    return String(b).trim();
  });
}

/**
 * Bir sayfadaki tum satirlari nesne dizisi olarak dondurur.
 * Her nesneye, guncelleme icin kullanilan `_satir` alani eklenir.
 */
function satirlariOku_(sayfaAdi) {
  const sayfa = sayfaAl_(sayfaAdi);
  const sonSatir = sayfa.getLastRow();
  if (sonSatir < 2) return [];

  const basliklar = basliklariAl_(sayfa);
  const veriler = sayfa.getRange(2, 1, sonSatir - 1, basliklar.length).getDisplayValues();

  return veriler.map(function (satir, i) {
    const nesne = { _satir: i + 2 };
    basliklar.forEach(function (baslik, j) {
      nesne[baslik] = satir[j];
    });
    return nesne;
  });
}

/** Silinmemis satirlari dondurur (yumusak silme destegi). */
function aktifSatirlariOku_(sayfaAdi) {
  return satirlariOku_(sayfaAdi).filter(function (s) {
    return String(s.silindi || '').toLowerCase() !== 'evet';
  });
}

/**
 * Hucreye yazilacak degeri guvenli hale getirir.
 *
 * Kullanicidan gelen bir metin "=", "+", "-" veya "@" ile basliyorsa
 * E-Tablolar bunu formul olarak yorumlar (formul enjeksiyonu). Basa tek tirnak
 * konularak deger duz metne zorlanir; tirnak hucrede gorunmez ve
 * getDisplayValues() ciktisina da yansimaz.
 */
function guvenliDeger_(deger) {
  if (deger === undefined || deger === null) return '';
  const metin = String(deger);
  return /^[=+\-@\t\r]/.test(metin) ? "'" + metin : metin;
}

/** Sayfaya yeni satir ekler ve eklenen nesneyi dondurur. */
function satirEkle_(sayfaAdi, nesne) {
  const sayfa = sayfaAl_(sayfaAdi);
  const basliklar = basliklariAl_(sayfa);
  const satir = basliklar.map(function (baslik) {
    return guvenliDeger_(nesne[baslik]);
  });
  sayfa.appendRow(satir);
  return nesne;
}

/**
 * id kolonuna gore satir gunceller.
 * @return {boolean} guncelleme yapildiysa true
 */
function satirGuncelle_(sayfaAdi, kimlikKolonu, kimlik, degisiklikler) {
  const sayfa = sayfaAl_(sayfaAdi);
  const basliklar = basliklariAl_(sayfa);
  const kimlikIndeksi = basliklar.indexOf(kimlikKolonu);
  if (kimlikIndeksi === -1) {
    throw new Error('"' + kimlikKolonu + '" kolonu "' + sayfaAdi + '" sayfasında bulunamadı.');
  }

  const sonSatir = sayfa.getLastRow();
  if (sonSatir < 2) return false;

  const kimlikler = sayfa.getRange(2, kimlikIndeksi + 1, sonSatir - 1, 1).getDisplayValues();
  let hedefSatir = -1;
  for (let i = 0; i < kimlikler.length; i++) {
    if (String(kimlikler[i][0]) === String(kimlik)) {
      hedefSatir = i + 2;
      break;
    }
  }
  if (hedefSatir === -1) return false;

  const mevcut = sayfa.getRange(hedefSatir, 1, 1, basliklar.length).getDisplayValues()[0];
  const yeni = basliklar.map(function (baslik, j) {
    if (Object.prototype.hasOwnProperty.call(degisiklikler, baslik)) {
      return guvenliDeger_(degisiklikler[baslik]);
    }
    return guvenliDeger_(mevcut[j]);
  });

  sayfa.getRange(hedefSatir, 1, 1, basliklar.length).setValues([yeni]);
  return true;
}

/** id'ye gore tek satir bulur; bulamazsa null doner. */
function satirBul_(sayfaAdi, kimlikKolonu, kimlik) {
  const satirlar = satirlariOku_(sayfaAdi);
  for (let i = 0; i < satirlar.length; i++) {
    if (String(satirlar[i][kimlikKolonu]) === String(kimlik)) return satirlar[i];
  }
  return null;
}

/**
 * Yazma islemlerini kilit altinda calistirir. Ayni anda birden fazla
 * kullanici kayit girdiginde satirlarin ust uste binmesini onler.
 */
function kilitliCalistir_(fonksiyon) {
  const kilit = LockService.getScriptLock();
  if (!kilit.tryLock(20000)) {
    throw new Error('Sistem şu anda meşgul, lütfen birkaç saniye sonra tekrar deneyin.');
  }
  try {
    return fonksiyon();
  } finally {
    kilit.releaseLock();
  }
}

/* ------------------------------------------------------------------ */
/* Ayarlar                                                             */
/* ------------------------------------------------------------------ */

/** Tum ayarlari {anahtar: deger} nesnesi olarak dondurur. */
function ayarlariAl_() {
  const ayarlar = {};
  VARSAYILAN_AYARLAR.forEach(function (a) {
    ayarlar[a[0]] = a[1];
  });
  try {
    satirlariOku_(SAYFA.AYAR).forEach(function (satir) {
      if (satir.anahtar) ayarlar[satir.anahtar] = satir.deger;
    });
  } catch (e) {
    // Kurulum henuz yapilmamis olabilir; varsayilanlarla devam edilir.
  }
  return ayarlar;
}

/** Tek bir ayari okur. */
function ayarAl_(anahtar, varsayilan) {
  const deger = ayarlariAl_()[anahtar];
  return (deger === undefined || deger === '') ? varsayilan : deger;
}

/** Tek bir ayari yazar (yoksa ekler). */
function ayarYaz_(anahtar, deger) {
  const guncellendi = satirGuncelle_(SAYFA.AYAR, 'anahtar', anahtar, { deger: deger });
  if (!guncellendi) {
    satirEkle_(SAYFA.AYAR, { anahtar: anahtar, deger: deger, aciklama: '' });
  }
}

/* ------------------------------------------------------------------ */
/* Denetim kaydi                                                       */
/* ------------------------------------------------------------------ */

/** Yapilan islemi Log sayfasina yazar. Hata olursa sessizce gecer. */
function logYaz_(kullanici, islem, hedefId, detay) {
  try {
    satirEkle_(SAYFA.LOG, {
      zaman: simdiIso_(),
      kullanici: kullanici || '-',
      islem: islem,
      hedefId: hedefId || '',
      detay: detay || ''
    });
  } catch (e) {
    console.warn('Log yazılamadı: ' + e.message);
  }
}

/* ------------------------------------------------------------------ */
/* Tarih / saat yardimcilari                                           */
/* ------------------------------------------------------------------ */

/** Betigin saat dilimini dondurur. */
function saatDilimi_() {
  return Session.getScriptTimeZone() || 'Europe/Istanbul';
}

/** Su anki zamani "yyyy-MM-ddTHH:mm" bicimiyle dondurur. */
function simdiIso_() {
  return Utilities.formatDate(new Date(), saatDilimi_(), "yyyy-MM-dd'T'HH:mm");
}

/** Bugunun tarihini "yyyy-MM-dd" bicimiyle dondurur. */
function bugunIso_() {
  return Utilities.formatDate(new Date(), saatDilimi_(), 'yyyy-MM-dd');
}

/**
 * "yyyy-MM-ddTHH:mm" veya "yyyy-MM-dd" metnini Date nesnesine cevirir.
 * Saat dilimi kaymasi olmamasi icin elle ayristirilir.
 */
function metniTariheCevir_(metin) {
  if (!metin) return null;
  const eslesme = String(metin).trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
  if (!eslesme) return null;
  return new Date(
    Number(eslesme[1]),
    Number(eslesme[2]) - 1,
    Number(eslesme[3]),
    Number(eslesme[4] || 0),
    Number(eslesme[5] || 0)
  );
}

/** Iki zaman metni arasindaki farki saat cinsinden dondurur. */
function saatFarki_(baslangicMetni, bitisMetni) {
  const baslangic = metniTariheCevir_(baslangicMetni);
  const bitis = bitisMetni ? metniTariheCevir_(bitisMetni) : new Date();
  if (!baslangic || !bitis) return null;
  return (bitis.getTime() - baslangic.getTime()) / 3600000;
}
