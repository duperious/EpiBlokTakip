/**
 * Apps Script servislerinin bellek içi taklidi (mock).
 *
 * src/*.gs dosyaları tarayıcı/Node ortamında değil, Google'ın V8 çalışma
 * zamanında koşar. Mantığı otomatik test edebilmek için burada kullanılan
 * servislerin küçük birer karşılığı yazıldı: SpreadsheetApp, Utilities,
 * PropertiesService, CacheService, LockService ve Session.
 *
 * Amaç Google'ı birebir taklit etmek değil, kodun kullandığı davranışları
 * (özellikle getDisplayValues'un metin döndürmesi ve baştaki tek tırnağın
 * gösterilmemesi) doğru yansıtmaktır.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

/* --------------------------- E-Tablo taklidi --------------------------- */

class SahteAralik {
  constructor(sayfa, satir, kolon, satirSayisi, kolonSayisi) {
    this.sayfa = sayfa;
    this.satir = satir;
    this.kolon = kolon;
    this.satirSayisi = satirSayisi;
    this.kolonSayisi = kolonSayisi;
  }

  getValues() {
    const sonuc = [];
    for (let i = 0; i < this.satirSayisi; i++) {
      const satir = [];
      for (let j = 0; j < this.kolonSayisi; j++) {
        satir.push(this.sayfa.hucreOku(this.satir + i, this.kolon + j));
      }
      sonuc.push(satir);
    }
    return sonuc;
  }

  // Sheets'te baştaki tek tırnak "metin olarak yorumla" işaretidir ve
  // görüntülenen değerde yer almaz.
  getDisplayValues() {
    return this.getValues().map((satir) =>
      satir.map((hucre) => {
        const metin = hucre === null || hucre === undefined ? '' : String(hucre);
        return metin.startsWith("'") ? metin.slice(1) : metin;
      })
    );
  }

  setValues(degerler) {
    degerler.forEach((satir, i) => {
      satir.forEach((deger, j) => {
        this.sayfa.hucreYaz(this.satir + i, this.kolon + j, deger);
      });
    });
    return this;
  }

  setNumberFormat() { return this; }
  setFontWeight() { return this; }
  setBackground() { return this; }
}

class SahteSayfa {
  constructor(ad) {
    this.ad = ad;
    this.veriler = [];      // 0 tabanlı satır dizisi
    this.maksSatir = 1000;
  }

  getName() { return this.ad; }

  hucreOku(satir, kolon) {
    const s = this.veriler[satir - 1];
    if (!s) return '';
    const deger = s[kolon - 1];
    return deger === undefined ? '' : deger;
  }

  hucreYaz(satir, kolon, deger) {
    while (this.veriler.length < satir) this.veriler.push([]);
    const s = this.veriler[satir - 1];
    while (s.length < kolon) s.push('');
    s[kolon - 1] = deger === undefined || deger === null ? '' : String(deger);
  }

  getLastRow() {
    for (let i = this.veriler.length; i > 0; i--) {
      const satir = this.veriler[i - 1] || [];
      if (satir.some((h) => h !== '' && h !== undefined && h !== null)) return i;
    }
    return 0;
  }

  getLastColumn() {
    return this.veriler.reduce((enFazla, satir) => Math.max(enFazla, satir.length), 0);
  }

  getMaxRows() { return Math.max(this.maksSatir, this.getLastRow()); }

  getRange(satir, kolon, satirSayisi, kolonSayisi) {
    return new SahteAralik(this, satir, kolon, satirSayisi || 1, kolonSayisi || 1);
  }

  appendRow(satir) {
    const hedef = this.getLastRow() + 1;
    satir.forEach((deger, j) => this.hucreYaz(hedef, j + 1, deger));
  }

  setFrozenRows() { return this; }
  setColumnWidth() { return this; }
}

class SahteTablo {
  constructor() { this.sayfalar = []; }
  getSheetByName(ad) { return this.sayfalar.find((s) => s.getName() === ad) || null; }
  insertSheet(ad) {
    const sayfa = new SahteSayfa(ad);
    this.sayfalar.push(sayfa);
    return sayfa;
  }
  getSheets() { return this.sayfalar; }
}

/* --------------------------- Utilities taklidi --------------------------- */

function tarihBicimle(tarih, bicim) {
  const iki = (n) => String(n).padStart(2, '0');
  const parcalar = {
    yyyy: String(tarih.getFullYear()),
    MM: iki(tarih.getMonth() + 1),
    dd: iki(tarih.getDate()),
    HH: iki(tarih.getHours()),
    mm: iki(tarih.getMinutes()),
    ss: iki(tarih.getSeconds())
  };
  // Tek tırnak içindeki bölümler düz metindir: "yyyy-MM-dd'T'HH:mm"
  return bicim.replace(/'([^']*)'|yyyy|MM|dd|HH|mm|ss/g, (eslesme, duzMetin) => {
    if (duzMetin !== undefined) return duzMetin;
    return parcalar[eslesme];
  });
}

/* --------------------------- Ortam kurulumu --------------------------- */

function ortamOlustur(secenekler) {
  secenekler = secenekler || {};
  const dizin = secenekler.dizin || 'src';
  const dosyalar = secenekler.dosyalar ||
    ['Sabitler.gs', 'Depo.gs', 'Kimlik.gs', 'Kurulum.gs', 'Api.gs', 'Kod.gs'];

  const tablo = new SahteTablo();
  const ozellikler = new Map();
  const onbellek = new Map();

  const kaynak = {
    SpreadsheetApp: {
      getActiveSpreadsheet: () => tablo,
      getActive: () => tablo,
      getUi: () => { throw new Error('Kullanıcı arayüzü yok'); }
    },

    Utilities: {
      DigestAlgorithm: { SHA_256: 'SHA_256' },
      Charset: { UTF_8: 'UTF_8' },
      getUuid: () => crypto.randomUUID(),
      computeDigest: (algoritma, deger) => {
        const girdi = Array.isArray(deger) ? Buffer.from(deger.map((b) => b & 0xff)) : Buffer.from(String(deger), 'utf8');
        // Apps Script işaretli bayt (-128..127) döndürür.
        return Array.from(crypto.createHash('sha256').update(girdi).digest()).map((b) => (b > 127 ? b - 256 : b));
      },
      base64Encode: (deger) => {
        const tampon = Array.isArray(deger)
          ? Buffer.from(deger.map((b) => b & 0xff))
          : Buffer.from(String(deger), 'utf8');
        return tampon.toString('base64');
      },
      formatDate: (tarih, saatDilimi, bicim) => tarihBicimle(tarih, bicim)
    },

    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (a) => (ozellikler.has(a) ? ozellikler.get(a) : null),
        setProperty: (a, d) => { ozellikler.set(a, String(d)); },
        deleteProperty: (a) => { ozellikler.delete(a); },
        getProperties: () => Object.fromEntries(ozellikler)
      })
    },

    CacheService: {
      getScriptCache: () => ({
        get: (a) => (onbellek.has(a) ? onbellek.get(a) : null),
        put: (a, d) => { onbellek.set(a, String(d)); },
        remove: (a) => { onbellek.delete(a); }
      })
    },

    LockService: {
      getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} })
    },

    Session: { getScriptTimeZone: () => 'Europe/Istanbul' },

    ScriptApp: {
      getService: () => ({
        getUrl: () => 'https://script.google.com/macros/s/TAKLIT_DAGITIM_KIMLIGI/exec'
      })
    },

    HtmlService: {
      createTemplateFromFile: () => ({ evaluate: () => ({ setTitle: () => ({ addMetaTag: () => ({ setXFrameOptionsMode: () => ({}) }) }) }) }),
      createHtmlOutputFromFile: () => ({ getContent: () => '' }),
      XFrameOptionsMode: { ALLOWALL: 'ALLOWALL' }
    },

    // Testlerin çoğu bilerek hata yolunu tetikler; sunucu tarafı uyarıları
    // varsayılan olarak susturulur. EPIBLOK_AYRINTILI=1 ile açılabilir.
    console: process.env.EPIBLOK_AYRINTILI
      ? console
      : { log: console.log, info: console.log, warn: () => {}, error: () => {} }
  };

  const ortam = vm.createContext(kaynak);

  // .gs dosyaları düz JavaScript'tir; hepsi tek küresel kapsamda değerlendirilir.
  const kaynakDizin = path.join(__dirname, '..', dizin);
  dosyalar.forEach((dosya) => {
    const metin = fs.readFileSync(path.join(kaynakDizin, dosya), 'utf8');
    vm.runInContext(metin, ortam, { filename: dizin + '/' + dosya });
  });

  return { ortam, tablo, ozellikler, onbellek };
}

module.exports = { ortamOlustur, SahteSayfa, SahteTablo };
