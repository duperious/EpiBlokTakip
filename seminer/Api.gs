/**
 * SeminerYoklama - Uygulama servisi (API)
 *
 * Tarayici tarafi tum isteklerini tek giris noktasindan gonderir:
 *   google.script.run.api({islem, veri, token})
 * Yetki denetimi burada, tek yerde yapilir.
 *
 * Iki tur kullanici vardir:
 *  - Katilimci: karekodu okutup formu doldurur, giris yapmaz. Yalnizca
 *    ACIK_ISLEMLER listesindeki islemlere erisebilir.
 *  - Egitim sorumlusu / yonetici: sifreyle girer, seminer yonetir.
 */

/** Kimlik gerektirmeyen islemler (katilimci tarafi). */
const ACIK_ISLEMLER = ['girisYap', 'sunucuBilgisi', 'katilimEkrani', 'katilimKaydet'];

/** Yalnizca yoneticinin yapabilecegi islemler. */
const YONETICI_ISLEMLERI = [
  'kullaniciListele', 'kullaniciEkle', 'kullaniciDurumDegistir',
  'kullaniciSifreSifirla', 'ayarKaydet', 'logListele'
];

/**
 * Tarayicidan gelen tum isteklerin girisi.
 * @return {{ok: boolean, veri: *, mesaj: string, kod: string}}
 */
function api(istek) {
  const islem = (istek && istek.islem) ? String(istek.islem) : '';
  const veri = (istek && istek.veri) ? istek.veri : {};
  const token = (istek && istek.token) ? String(istek.token) : '';

  try {
    let oturum = null;

    if (ACIK_ISLEMLER.indexOf(islem) === -1) {
      oturum = oturumDogrula_(token);
      if (!oturum) {
        return { ok: false, kod: 'YETKISIZ', mesaj: 'Oturumunuz sona erdi. Lütfen tekrar giriş yapın.' };
      }
      if (YONETICI_ISLEMLERI.indexOf(islem) !== -1 && oturum.rol !== 'admin') {
        return { ok: false, kod: 'YASAK', mesaj: 'Bu işlem için yönetici yetkisi gerekiyor.' };
      }
    }

    return { ok: true, veri: islemiCalistir_(islem, veri, oturum, token) };
  } catch (hata) {
    console.error(islem + ' hatası: ' + (hata && hata.stack ? hata.stack : hata));
    return { ok: false, kod: 'HATA', mesaj: (hata && hata.message) ? hata.message : String(hata) };
  }
}

/** Islem yonlendirmesi. */
function islemiCalistir_(islem, veri, oturum, token) {
  switch (islem) {
    /* --- katılımcı tarafı (giriş gerekmez) --- */
    case 'sunucuBilgisi':
      return { kurumAdi: ayarAl_('kurumAdi', 'Klinik'), surum: SURUM };

    case 'katilimEkrani':
      return katilimEkrani_(veri);

    case 'katilimKaydet':
      return kilitliCalistir_(function () { return katilimKaydet_(veri); });

    /* --- oturum --- */
    case 'girisYap':
      return girisYap_(veri.kullaniciAdi, veri.sifre);

    case 'cikisYap':
      logYaz_(oturum.kullaniciAdi, 'Çıkış', '', '');
      oturumKapat_(token);
      return { ok: true };

    case 'oturumBilgisi':
      return baslangicVerisi_(oturum);

    /* --- seminer yönetimi --- */
    case 'seminerListesi':
      return seminerListesi_(veri || {});

    case 'seminerDetay':
      return seminerDetay_(veri.id);

    case 'seminerKaydet':
      return kilitliCalistir_(function () { return seminerKaydet_(veri, oturum); });

    case 'seminerSil':
      return kilitliCalistir_(function () { return seminerSil_(veri.id, oturum); });

    case 'programOnizle':
      return programAyristir_(veri.metin, veri);

    case 'programYukle':
      return kilitliCalistir_(function () { return programYukle_(veri, oturum); });

    /* --- yoklama --- */
    case 'yoklamaDurumu':
      return kilitliCalistir_(function () { return yoklamaDurumu_(veri, oturum); });

    case 'yoklamaAcKapat':
      return kilitliCalistir_(function () { return yoklamaAcKapat_(veri, oturum); });

    case 'katilimListesi':
      return katilimListesi_(veri.seminerId);

    case 'katilimElleEkle':
      return kilitliCalistir_(function () { return katilimElleEkle_(veri, oturum); });

    case 'katilimSil':
      return kilitliCalistir_(function () { return katilimSil_(veri.id, oturum); });

    /* --- raporlar --- */
    case 'rapor':
      return raporVerisi_(veri || {});

    case 'disaAktar':
      return disaAktar_(veri || {});

    /* --- hesap ve yönetim --- */
    case 'sifreDegistir':
      kendiSifresiniDegistir_(oturum, token, veri.eskiSifre, veri.yeniSifre);
      return { ok: true };

    case 'kullaniciListele':
      return kullaniciListele_();

    case 'kullaniciEkle':
      return kilitliCalistir_(function () { return kullaniciEkleApi_(veri, oturum); });

    case 'kullaniciDurumDegistir':
      return kullaniciDurumDegistir_(veri, oturum);

    case 'kullaniciSifreSifirla':
      return kullaniciSifreSifirla_(veri, oturum);

    case 'ayarKaydet':
      return ayarKaydetApi_(veri, oturum);

    case 'logListele':
      return logListele_(veri || {});

    default:
      throw new Error('Bilinmeyen işlem: ' + islem);
  }
}

/* ------------------------------------------------------------------ */
/* Girdi yardimcilari                                                  */
/* ------------------------------------------------------------------ */

function metin_(deger, enFazla) {
  const metin = (deger === undefined || deger === null) ? '' : String(deger).trim();
  return metin.slice(0, enFazla || 200);
}

function sayi_(deger, enAz, enFazla) {
  if (deger === '' || deger === undefined || deger === null) return '';
  const n = Number(String(deger).replace(',', '.'));
  if (isNaN(n)) return '';
  if (enAz !== undefined && n < enAz) return String(enAz);
  if (enFazla !== undefined && n > enFazla) return String(enFazla);
  return String(n);
}

/** "yyyy-MM-dd" bicimini dogrular. */
function gun_(deger, varsayilan) {
  const metin = metin_(deger, 10);
  if (!metin) return varsayilan || '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(metin)) throw new Error('Geçersiz tarih: ' + metin);
  return metin;
}

/** "HH:mm" bicimini dogrular. */
function saat_(deger, varsayilan) {
  const metin = metin_(deger, 5);
  if (!metin) return varsayilan || '';
  if (!/^\d{2}:\d{2}$/.test(metin)) throw new Error('Geçersiz saat: ' + metin);
  return metin;
}

/**
 * Arama ve kisi eslestirme icin metni sadelestirir: Turkce harfleri ASCII
 * karsiliklarina cevirir, fazla bosluklari atar, kucuk harfe indirir.
 */
function normalle_(deger) {
  const esleme = {
    'ı': 'i', 'İ': 'i', 'I': 'i', 'i': 'i',
    'ş': 's', 'Ş': 's', 'ğ': 'g', 'Ğ': 'g',
    'ü': 'u', 'Ü': 'u', 'ö': 'o', 'Ö': 'o', 'ç': 'c', 'Ç': 'c'
  };
  return String(deger || '')
    .replace(/[ıİIişŞğĞüÜöÖçÇ]/g, function (harf) { return esleme[harf]; })
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Kisiyi tekillestiren anahtar: sicil varsa sicil, yoksa sadelestirilmis ad. */
function kisiAnahtari_(adSoyad, sicilNo) {
  const sicil = metin_(sicilNo, 40);
  return sicil ? 'sicil:' + normalle_(sicil) : 'ad:' + normalle_(adSoyad);
}

/* ------------------------------------------------------------------ */
/* Baslangic verisi                                                    */
/* ------------------------------------------------------------------ */

function baslangicVerisi_(oturum) {
  const ayarlar = ayarlariAl_();
  return {
    kullanici: {
      kullaniciAdi: oturum.kullaniciAdi,
      adSoyad: oturum.adSoyad,
      rol: oturum.rol
    },
    ayarlar: ayarlar,
    surum: SURUM,
    bugun: bugunIso_(),
    donemler: donemListesi_(),
    listeler: {
      turler: SEMINER_TURLERI,
      unvanlar: UNVANLAR,
      durumlar: [DURUM.PLANLANDI, DURUM.YAPILDI, DURUM.IPTAL]
    }
  };
}

/** Kayitli tum donemleri dondurur. */
function donemListesi_() {
  const kume = {};
  aktifSatirlariOku_(SAYFA.SEMINER).forEach(function (s) {
    if (s.donem) kume[s.donem] = true;
  });
  return Object.keys(kume).sort().reverse();
}

/* ------------------------------------------------------------------ */
/* Seminer listesi ve detayi                                           */
/* ------------------------------------------------------------------ */

/** Katilim kayitlarini seminer kimligine gore gruplar. */
function katilimHaritasi_() {
  const harita = {};
  aktifSatirlariOku_(SAYFA.KATILIM).forEach(function (k) {
    if (!harita[k.seminerId]) harita[k.seminerId] = [];
    harita[k.seminerId].push(k);
  });
  return harita;
}

/** Ham seminere hesaplanmis alanlar ekler. */
function seminerZenginlestir_(seminer, katilimlar, bugun) {
  const tarih = String(seminer.tarih || '');
  return Object.assign({}, seminer, {
    katilimSayisi: katilimlar ? katilimlar.length : 0,
    yoklamaAcikMi: String(seminer.yoklamaAcik || '').toLowerCase() === 'evet',
    bugunMu: tarih === bugun,
    gecmisMi: tarih !== '' && tarih < bugun,
    baslik: seminer.konu || '(konu girilmemiş)'
  });
}

/**
 * Seminerleri filtreleyerek dondurur.
 * @param {{donem, arama, kapsam, baslangic, bitis}} filtre
 *        kapsam: 'bugun' | 'yaklasan' | 'gecmis' | '' (tumu)
 */
function seminerListesi_(filtre) {
  const bugun = bugunIso_();
  const katilimlar = katilimHaritasi_();
  const arama = normalle_(metin_(filtre.arama, 100));
  const donem = metin_(filtre.donem, 40);
  const kapsam = metin_(filtre.kapsam, 20);
  const baslangic = metin_(filtre.baslangic, 10);
  const bitis = metin_(filtre.bitis, 10);

  let liste = aktifSatirlariOku_(SAYFA.SEMINER).map(function (s) {
    return seminerZenginlestir_(s, katilimlar[s.id] || [], bugun);
  });

  liste = liste.filter(function (s) {
    if (donem && s.donem !== donem) return false;
    if (kapsam === 'bugun' && !s.bugunMu) return false;
    if (kapsam === 'yaklasan' && s.gecmisMi) return false;
    if (kapsam === 'gecmis' && !s.gecmisMi) return false;
    if (baslangic && s.tarih < baslangic) return false;
    if (bitis && s.tarih > bitis) return false;
    if (arama) {
      const havuz = normalle_([s.konu, s.konusmaci, s.moderator, s.yer, s.tur, s.notlar].join(' '));
      if (havuz.indexOf(arama) === -1) return false;
    }
    return true;
  });

  // Yaklasanlar tarihe gore artan, gecmisler azalan siralanir.
  liste.sort(function (a, b) {
    const anahtarA = (a.tarih || '') + ' ' + (a.baslangicSaati || '');
    const anahtarB = (b.tarih || '') + ' ' + (b.baslangicSaati || '');
    return anahtarA.localeCompare(anahtarB);
  });

  return {
    toplam: liste.length,
    bugun: bugun,
    seminerler: liste
  };
}

function seminerDetay_(id) {
  const bugun = bugunIso_();
  const seminer = satirBul_(SAYFA.SEMINER, 'id', metin_(id, 60));
  if (!seminer || String(seminer.silindi).toLowerCase() === 'evet') {
    throw new Error('Seminer bulunamadı.');
  }
  const katilimlar = (katilimHaritasi_()[seminer.id] || []).sort(function (a, b) {
    return String(a.zaman).localeCompare(String(b.zaman));
  });
  return {
    seminer: seminerZenginlestir_(seminer, katilimlar, bugun),
    katilimlar: katilimlar
  };
}

function seminerKaydet_(veri, oturum) {
  const konu = metin_(veri.konu, 200);
  if (!konu) throw new Error('Seminer konusu girilmelidir.');

  const alanlar = {
    tarih: gun_(veri.tarih),
    baslangicSaati: saat_(veri.baslangicSaati),
    bitisSaati: saat_(veri.bitisSaati),
    konu: konu,
    konusmaci: metin_(veri.konusmaci, 120),
    moderator: metin_(veri.moderator, 120),
    yer: metin_(veri.yer, 120),
    tur: metin_(veri.tur, 60) || 'Seminer',
    donem: metin_(veri.donem, 40),
    durum: metin_(veri.durum, 20) || DURUM.PLANLANDI,
    sira: sayi_(veri.sira, 0, 9999),
    notlar: metin_(veri.notlar, 1000),
    guncellemeZamani: simdiIso_(),
    guncelleyen: oturum.kullaniciAdi
  };
  if (!alanlar.tarih) throw new Error('Seminer tarihi girilmelidir.');

  const id = metin_(veri.id, 60);
  if (id) {
    if (!satirBul_(SAYFA.SEMINER, 'id', id)) throw new Error('Güncellenecek seminer bulunamadı.');
    satirGuncelle_(SAYFA.SEMINER, 'id', id, alanlar);
    logYaz_(oturum.kullaniciAdi, 'Seminer güncellendi', id, konu);
    return { id: id, yeni: false };
  }

  const yeniId = Utilities.getUuid();
  alanlar.id = yeniId;
  alanlar.yoklamaAcik = 'hayir';
  alanlar.aktifKod = '';
  alanlar.aktifKodZamani = '';
  alanlar.olusturmaZamani = simdiIso_();
  alanlar.olusturan = oturum.kullaniciAdi;
  alanlar.silindi = 'hayir';

  satirEkle_(SAYFA.SEMINER, alanlar);
  logYaz_(oturum.kullaniciAdi, 'Seminer eklendi', yeniId, alanlar.tarih + ' ' + konu);
  return { id: yeniId, yeni: true };
}

function seminerSil_(id, oturum) {
  const seminerId = metin_(id, 60);
  const seminer = satirBul_(SAYFA.SEMINER, 'id', seminerId);
  if (!seminer) throw new Error('Seminer bulunamadı.');

  const katilimSayisi = (katilimHaritasi_()[seminerId] || []).length;
  if (katilimSayisi > 0 && oturum.rol !== 'admin') {
    throw new Error('Bu seminerde ' + katilimSayisi + ' katılım kaydı var; yalnızca yönetici silebilir.');
  }

  satirGuncelle_(SAYFA.SEMINER, 'id', seminerId, {
    silindi: 'evet',
    yoklamaAcik: 'hayir',
    aktifKod: '',
    guncellemeZamani: simdiIso_(),
    guncelleyen: oturum.kullaniciAdi
  });
  logYaz_(oturum.kullaniciAdi, 'Seminer silindi', seminerId, seminer.konu);
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Toplu program yukleme                                               */
/* ------------------------------------------------------------------ */

/** Cesitli yazimlardaki tarihi "yyyy-MM-dd" bicimine cevirir. */
function tarihiCoz_(metin) {
  const ham = String(metin || '').trim();
  if (!ham) return '';

  let e = ham.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (e) return e[1] + '-' + ikiHane_(e[2]) + '-' + ikiHane_(e[3]);

  e = ham.match(/^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{2,4})$/);
  if (e) {
    let yil = e[3];
    if (yil.length === 2) yil = '20' + yil;
    return yil + '-' + ikiHane_(e[2]) + '-' + ikiHane_(e[1]);
  }
  return '';
}

function ikiHane_(deger) {
  const metin = String(deger);
  return metin.length === 1 ? '0' + metin : metin;
}

/** "9:00", "09.00", "09:00-10:00" gibi yazimlari ayristirir. */
function saatiCoz_(metin) {
  const ham = String(metin || '').trim();
  if (!ham) return null;
  const e = ham.match(/^(\d{1,2})[:.](\d{2})(?:\s*[-–]\s*(\d{1,2})[:.](\d{2}))?$/);
  if (!e) return null;
  return {
    baslangic: ikiHane_(e[1]) + ':' + e[2],
    bitis: e[3] ? ikiHane_(e[3]) + ':' + e[4] : ''
  };
}

/**
 * Yapistirilan program metnini satir satir ayristirir.
 * Beklenen sutun sirasi: Tarih | [Saat] | Konu | [Konuşmacı] | [Moderatör] | [Yer]
 * Ayirici olarak sekme, dikey cizgi veya noktali virgul kullanilabilir.
 */
function programAyristir_(metin, varsayilanlar) {
  varsayilanlar = varsayilanlar || {};
  const satirlar = String(metin || '').split(/\r?\n/);
  const sonuc = [];

  satirlar.forEach(function (hamSatir, indeks) {
    const satir = hamSatir.trim();
    if (!satir) return;

    let parcalar;
    if (satir.indexOf('\t') !== -1) parcalar = satir.split('\t');
    else if (satir.indexOf('|') !== -1) parcalar = satir.split('|');
    else if (satir.indexOf(';') !== -1) parcalar = satir.split(';');
    else parcalar = [satir];

    parcalar = parcalar.map(function (p) { return p.trim(); });

    const tarih = tarihiCoz_(parcalar[0]);
    if (!tarih) {
      // Basliksatiri veya bos satir olabilir; sessizce atlanir.
      if (/^(tarih|date|no|sıra)/i.test(parcalar[0])) return;
      sonuc.push({
        satirNo: indeks + 1, ham: satir, hata: 'Tarih okunamadı: "' + parcalar[0] + '"'
      });
      return;
    }

    let konum = 1;
    let baslangic = metin_(varsayilanlar.baslangicSaati, 5) || ayarAl_('varsayilanBaslangic', '08:00');
    let bitis = metin_(varsayilanlar.bitisSaati, 5) || ayarAl_('varsayilanBitis', '09:00');

    const saatler = saatiCoz_(parcalar[1]);
    if (saatler) {
      baslangic = saatler.baslangic;
      if (saatler.bitis) bitis = saatler.bitis;
      konum = 2;
    }

    const konu = metin_(parcalar[konum], 200);
    if (!konu) {
      sonuc.push({ satirNo: indeks + 1, ham: satir, hata: 'Konu boş' });
      return;
    }

    sonuc.push({
      satirNo: indeks + 1,
      tarih: tarih,
      baslangicSaati: baslangic,
      bitisSaati: bitis,
      konu: konu,
      konusmaci: metin_(parcalar[konum + 1], 120),
      moderator: metin_(parcalar[konum + 2], 120),
      yer: metin_(parcalar[konum + 3], 120) || metin_(varsayilanlar.yer, 120) || ayarAl_('varsayilanYer', ''),
      hata: ''
    });
  });

  const gecerliler = sonuc.filter(function (s) { return !s.hata; });
  return {
    satirlar: sonuc,
    gecerli: gecerliler.length,
    hatali: sonuc.length - gecerliler.length,
    ilkTarih: gecerliler.length ? gecerliler[0].tarih : '',
    sonTarih: gecerliler.length ? gecerliler[gecerliler.length - 1].tarih : ''
  };
}

/** Ayristirilan programi seminer kayitlarina donusturur. */
function programYukle_(veri, oturum) {
  const cozum = programAyristir_(veri.metin, veri);
  const gecerliler = cozum.satirlar.filter(function (s) { return !s.hata; });
  if (!gecerliler.length) throw new Error('Yüklenecek geçerli satır bulunamadı.');

  const donem = metin_(veri.donem, 40);
  const tur = metin_(veri.tur, 60) || 'Seminer';

  // Ayni donemde ayni tarih+konu varsa tekrar eklenmez.
  const mevcutlar = {};
  aktifSatirlariOku_(SAYFA.SEMINER).forEach(function (s) {
    mevcutlar[s.tarih + '|' + normalle_(s.konu)] = true;
  });

  const sirali = gecerliler.slice().sort(function (a, b) {
    return a.tarih.localeCompare(b.tarih);
  });

  let eklenen = 0;
  let atlanan = 0;
  const simdi = simdiIso_();

  sirali.forEach(function (satir, indeks) {
    const anahtar = satir.tarih + '|' + normalle_(satir.konu);
    if (mevcutlar[anahtar]) { atlanan++; return; }
    mevcutlar[anahtar] = true;

    satirEkle_(SAYFA.SEMINER, {
      id: Utilities.getUuid(),
      sira: String(indeks + 1),
      tarih: satir.tarih,
      baslangicSaati: satir.baslangicSaati,
      bitisSaati: satir.bitisSaati,
      konu: satir.konu,
      konusmaci: satir.konusmaci,
      moderator: satir.moderator,
      yer: satir.yer,
      tur: tur,
      donem: donem,
      durum: DURUM.PLANLANDI,
      yoklamaAcik: 'hayir',
      aktifKod: '',
      aktifKodZamani: '',
      notlar: '',
      olusturmaZamani: simdi,
      olusturan: oturum.kullaniciAdi,
      guncellemeZamani: simdi,
      guncelleyen: oturum.kullaniciAdi,
      silindi: 'hayir'
    });
    eklenen++;
  });

  logYaz_(oturum.kullaniciAdi, 'Program yüklendi', '', eklenen + ' seminer eklendi, ' + atlanan + ' atlandı');
  return { eklenen: eklenen, atlanan: atlanan, hatali: cozum.hatali };
}

/* ------------------------------------------------------------------ */
/* Yoklama ve karekod                                                  */
/* ------------------------------------------------------------------ */

/** Rastgele, okunmasi kolay yoklama kodu uretir. */
function kodUret_() {
  let kod = '';
  for (let i = 0; i < KOD_UZUNLUGU; i++) {
    kod += KOD_ALFABESI.charAt(Math.floor(Math.random() * KOD_ALFABESI.length));
  }
  return kod;
}

/** Karekoda gomulecek web uygulamasi adresi. */
function webAdresi_() {
  const ayardan = ayarAl_('webUygulamaAdresi', '');
  if (ayardan) return ayardan;
  try {
    return ScriptApp.getService().getUrl() || '';
  } catch (e) {
    return '';
  }
}

/** Kodun kac saniye gecerli sayilacagi (yenileme araligi + tolerans). */
function kodGecerlilikSaniyesi_() {
  const yenileme = Number(ayarAl_('kodYenilemeSaniye', '90'));
  if (!yenileme || yenileme <= 0) return 0;   // 0 = sinirsiz
  return yenileme * 2 + 30;
}

/**
 * Sunum ekraninin durumunu dondurur; gerekiyorsa kodu yeniler.
 * Ekran bu islemi kodYenilemeSaniye araligiyla cagirir.
 */
function yoklamaDurumu_(veri, oturum) {
  const seminerId = metin_(veri.seminerId, 60);
  const seminer = satirBul_(SAYFA.SEMINER, 'id', seminerId);
  if (!seminer) throw new Error('Seminer bulunamadı.');

  const yenileme = Number(ayarAl_('kodYenilemeSaniye', '90'));
  const acik = String(seminer.yoklamaAcik || '').toLowerCase() === 'evet';

  let kod = metin_(seminer.aktifKod, 20);
  let kodZamani = metin_(seminer.aktifKodZamani, 20);
  let yeniKod = false;

  if (acik) {
    const yas = kodZamani ? saatFarki_(kodZamani, null) * 3600 : null;
    if (!kod || (yenileme > 0 && (yas === null || yas >= yenileme))) {
      kod = kodUret_();
      kodZamani = simdiIso_();
      yeniKod = true;
    }
  } else {
    kod = '';
    kodZamani = '';
  }

  if (yeniKod || (!acik && seminer.aktifKod)) {
    satirGuncelle_(SAYFA.SEMINER, 'id', seminerId, {
      aktifKod: kod,
      aktifKodZamani: kodZamani
    });
  }

  const katilimlar = (katilimHaritasi_()[seminerId] || []).sort(function (a, b) {
    return String(b.zaman).localeCompare(String(a.zaman));
  });

  const adres = webAdresi_();
  return {
    seminer: seminerZenginlestir_(seminer, katilimlar, bugunIso_()),
    yoklamaAcik: acik,
    kod: kod,
    yenilemeSaniye: yenileme,
    baglanti: (acik && adres && kod) ? (adres + '?s=' + encodeURIComponent(seminerId) + '&k=' + kod) : '',
    adresTanimli: !!adres,
    katilimSayisi: katilimlar.length,
    katilimlar: katilimlar.slice(0, 60)
  };
}

/** Yoklamayi acar veya kapatir. */
function yoklamaAcKapat_(veri, oturum) {
  const seminerId = metin_(veri.seminerId, 60);
  const seminer = satirBul_(SAYFA.SEMINER, 'id', seminerId);
  if (!seminer) throw new Error('Seminer bulunamadı.');

  const ac = !!veri.ac;
  const degisiklikler = {
    yoklamaAcik: ac ? 'evet' : 'hayir',
    guncellemeZamani: simdiIso_(),
    guncelleyen: oturum.kullaniciAdi
  };

  if (ac) {
    degisiklikler.aktifKod = kodUret_();
    degisiklikler.aktifKodZamani = simdiIso_();
    if (String(seminer.durum) === DURUM.PLANLANDI) degisiklikler.durum = DURUM.YAPILDI;
  } else {
    degisiklikler.aktifKod = '';
    degisiklikler.aktifKodZamani = '';
  }

  satirGuncelle_(SAYFA.SEMINER, 'id', seminerId, degisiklikler);
  logYaz_(oturum.kullaniciAdi, ac ? 'Yoklama açıldı' : 'Yoklama kapatıldı', seminerId, seminer.konu);
  return { ok: true, yoklamaAcik: ac };
}

/**
 * Koda karsilik gelen, yoklamasi acik semineri bulur.
 * @return {Object|null}
 */
function kodlaSeminerBul_(kod) {
  const temiz = String(kod || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  if (temiz.length !== KOD_UZUNLUGU) return null;

  const gecerlilik = kodGecerlilikSaniyesi_();
  const seminerler = aktifSatirlariOku_(SAYFA.SEMINER);

  for (let i = 0; i < seminerler.length; i++) {
    const s = seminerler[i];
    if (String(s.aktifKod || '').toUpperCase() !== temiz) continue;
    if (String(s.yoklamaAcik || '').toLowerCase() !== 'evet') return null;
    if (gecerlilik > 0 && s.aktifKodZamani) {
      const yas = saatFarki_(s.aktifKodZamani, null) * 3600;
      if (yas > gecerlilik) return null;
    }
    return s;
  }
  return null;
}

/**
 * Katilimci ekraninin ihtiyac duydugu bilgileri dondurur.
 * Karekodla gelindiginde seminerId + kod, elle kod girildiginde yalnizca kod
 * gonderilir.
 */
function katilimEkrani_(veri) {
  const kod = metin_(veri.kod, 20);
  const seminer = kodlaSeminerBul_(kod);

  if (!seminer) {
    return {
      gecerli: false,
      mesaj: 'Bu kod geçerli değil. Karekodu yeniden okutun veya ekrandaki güncel kodu girin.',
      kurumAdi: ayarAl_('kurumAdi', '')
    };
  }

  const beklenenId = metin_(veri.seminerId, 60);
  if (beklenenId && beklenenId !== seminer.id) {
    return { gecerli: false, mesaj: 'Kod başka bir seminere ait. Lütfen karekodu yeniden okutun.' };
  }

  return {
    gecerli: true,
    kurumAdi: ayarAl_('kurumAdi', ''),
    seminer: {
      id: seminer.id,
      konu: seminer.konu,
      konusmaci: seminer.konusmaci,
      moderator: seminer.moderator,
      tarih: seminer.tarih,
      baslangicSaati: seminer.baslangicSaati,
      yer: seminer.yer,
      tur: seminer.tur
    },
    alanlar: {
      unvanlar: UNVANLAR,
      sicilZorunlu: String(ayarAl_('sicilZorunlu', 'hayir')).toLowerCase() === 'evet',
      birimZorunlu: String(ayarAl_('birimZorunlu', 'hayir')).toLowerCase() === 'evet'
    }
  };
}

/** Katilimcinin kendi kaydini olusturur (giris gerektirmez). */
function katilimKaydet_(veri) {
  const seminer = kodlaSeminerBul_(veri.kod);
  if (!seminer) {
    throw new Error('Kodun süresi doldu veya yoklama kapandı. Ekrandaki karekodu yeniden okutun.');
  }
  const beklenenId = metin_(veri.seminerId, 60);
  if (beklenenId && beklenenId !== seminer.id) {
    throw new Error('Kod başka bir seminere ait.');
  }

  return katilimYaz_(seminer, veri, 'Karekod', '');
}

/** Yoklamayi elle ekler (giris yapmis kullanici). */
function katilimElleEkle_(veri, oturum) {
  const seminer = satirBul_(SAYFA.SEMINER, 'id', metin_(veri.seminerId, 60));
  if (!seminer) throw new Error('Seminer bulunamadı.');
  return katilimYaz_(seminer, veri, 'Elle', oturum.kullaniciAdi);
}

/** Ortak katilim yazma mantigi. */
function katilimYaz_(seminer, veri, yontem, kaydeden) {
  const adSoyad = metin_(veri.adSoyad, 120);
  if (adSoyad.length < 3) throw new Error('Ad soyad girilmelidir.');

  const sicilNo = metin_(veri.sicilNo, 40);
  const birim = metin_(veri.birim, 120);

  if (String(ayarAl_('sicilZorunlu', 'hayir')).toLowerCase() === 'evet' && !sicilNo) {
    throw new Error('Sicil / kurum numarası zorunludur.');
  }
  if (String(ayarAl_('birimZorunlu', 'hayir')).toLowerCase() === 'evet' && !birim) {
    throw new Error('Birim / klinik bilgisi zorunludur.');
  }

  if (String(ayarAl_('mukerrerEngelle', 'evet')).toLowerCase() === 'evet') {
    const anahtar = kisiAnahtari_(adSoyad, sicilNo);
    const mevcutlar = katilimHaritasi_()[seminer.id] || [];
    for (let i = 0; i < mevcutlar.length; i++) {
      if (kisiAnahtari_(mevcutlar[i].adSoyad, mevcutlar[i].sicilNo) === anahtar) {
        throw new Error('Bu seminer için kaydınız zaten alınmış (' + mevcutlar[i].zaman.replace('T', ' ') + ').');
      }
    }
  }

  const kayit = {
    id: Utilities.getUuid(),
    seminerId: seminer.id,
    adSoyad: adSoyad,
    sicilNo: sicilNo,
    unvan: metin_(veri.unvan, 60),
    birim: birim,
    zaman: simdiIso_(),
    yontem: yontem,
    not: metin_(veri.not, 300),
    kaydeden: kaydeden,
    silindi: 'hayir'
  };

  satirEkle_(SAYFA.KATILIM, kayit);
  return {
    ok: true,
    adSoyad: adSoyad,
    seminerKonusu: seminer.konu,
    zaman: kayit.zaman
  };
}

function katilimListesi_(seminerId) {
  const liste = (katilimHaritasi_()[metin_(seminerId, 60)] || []).sort(function (a, b) {
    return String(a.zaman).localeCompare(String(b.zaman));
  });
  return { toplam: liste.length, katilimlar: liste };
}

function katilimSil_(id, oturum) {
  const katilimId = metin_(id, 60);
  const katilim = satirBul_(SAYFA.KATILIM, 'id', katilimId);
  if (!katilim) throw new Error('Katılım kaydı bulunamadı.');
  satirGuncelle_(SAYFA.KATILIM, 'id', katilimId, { silindi: 'evet' });
  logYaz_(oturum.kullaniciAdi, 'Katılım silindi', katilimId, katilim.adSoyad);
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Raporlar                                                            */
/* ------------------------------------------------------------------ */

function grupla_(dizi, alanSecici) {
  const sayac = {};
  dizi.forEach(function (eleman) {
    const anahtar = alanSecici(eleman) || '(belirtilmemiş)';
    sayac[anahtar] = (sayac[anahtar] || 0) + 1;
  });
  return Object.keys(sayac).map(function (anahtar) {
    return { etiket: anahtar, sayi: sayac[anahtar] };
  }).sort(function (a, b) { return b.sayi - a.sayi; });
}

/**
 * Donem / tarih araligi icin katilim istatistikleri ve devam cizelgesi.
 */
function raporVerisi_(filtre) {
  const bugun = bugunIso_();
  const donem = metin_(filtre.donem, 40);
  const baslangic = metin_(filtre.baslangic, 10);
  const bitis = metin_(filtre.bitis, 10);
  const katilimlar = katilimHaritasi_();

  const seminerler = aktifSatirlariOku_(SAYFA.SEMINER).filter(function (s) {
    if (donem && s.donem !== donem) return false;
    if (baslangic && s.tarih < baslangic) return false;
    if (bitis && s.tarih > bitis) return false;
    return true;
  }).map(function (s) {
    return seminerZenginlestir_(s, katilimlar[s.id] || [], bugun);
  }).sort(function (a, b) { return String(a.tarih).localeCompare(String(b.tarih)); });

  const yapilanlar = seminerler.filter(function (s) { return s.durum === DURUM.YAPILDI; });
  const sayilan = yapilanlar.length ? yapilanlar : seminerler.filter(function (s) { return s.gecmisMi; });

  // Kisi bazli devam cizelgesi
  const kisiler = {};
  sayilan.forEach(function (seminer) {
    (katilimlar[seminer.id] || []).forEach(function (k) {
      const anahtar = kisiAnahtari_(k.adSoyad, k.sicilNo);
      if (!kisiler[anahtar]) {
        kisiler[anahtar] = {
          adSoyad: k.adSoyad,
          sicilNo: k.sicilNo,
          unvan: k.unvan,
          birim: k.birim,
          katilim: 0,
          seminerler: {}
        };
      }
      kisiler[anahtar].katilim++;
      kisiler[anahtar].seminerler[seminer.id] = true;
    });
  });

  const kisiListesi = Object.keys(kisiler).map(function (anahtar) {
    const kisi = kisiler[anahtar];
    return {
      adSoyad: kisi.adSoyad,
      sicilNo: kisi.sicilNo,
      unvan: kisi.unvan,
      birim: kisi.birim,
      katilim: kisi.katilim,
      yuzde: sayilan.length ? Math.round((kisi.katilim / sayilan.length) * 1000) / 10 : null
    };
  }).sort(function (a, b) { return b.katilim - a.katilim; });

  const toplamKatilim = sayilan.reduce(function (toplam, s) { return toplam + s.katilimSayisi; }, 0);

  return {
    aralik: { donem: donem, baslangic: baslangic, bitis: bitis },
    ozet: {
      toplamSeminer: seminerler.length,
      yapilan: sayilan.length,
      iptal: seminerler.filter(function (s) { return s.durum === DURUM.IPTAL; }).length,
      planlanan: seminerler.filter(function (s) { return s.durum === DURUM.PLANLANDI && !s.gecmisMi; }).length,
      toplamKatilim: toplamKatilim,
      ortalamaKatilim: sayilan.length ? Math.round((toplamKatilim / sayilan.length) * 10) / 10 : null,
      kisiSayisi: kisiListesi.length,
      katilimsizSeminer: sayilan.filter(function (s) { return s.katilimSayisi === 0; }).length
    },
    seminerler: seminerler.map(function (s) {
      return {
        id: s.id, tarih: s.tarih, konu: s.konu, konusmaci: s.konusmaci,
        tur: s.tur, durum: s.durum, katilimSayisi: s.katilimSayisi
      };
    }),
    kisiler: kisiListesi,
    turDagilimi: grupla_(seminerler, function (s) { return s.tur; }),
    konusmaciDagilimi: grupla_(seminerler.filter(function (s) { return s.konusmaci; }),
      function (s) { return s.konusmaci; }).slice(0, 15),
    unvanDagilimi: grupla_(kisiListesi, function (k) { return k.unvan; })
  };
}

/**
 * CSV icin duz satirlar.
 * @param {{tur: 'katilim'|'seminer'|'cizelge'}} filtre
 */
function disaAktar_(filtre) {
  const tur = metin_(filtre.tur, 20) || 'katilim';
  const rapor = raporVerisi_(filtre);
  const katilimlar = katilimHaritasi_();
  const seminerAdi = {};
  rapor.seminerler.forEach(function (s) { seminerAdi[s.id] = s; });

  if (tur === 'seminer') {
    return {
      kolonlar: ['tarih', 'konu', 'konusmaci', 'moderator', 'tur', 'durum', 'katilimSayisi'],
      satirlar: rapor.seminerler.map(function (s) {
        return [s.tarih, s.konu, s.konusmaci, s.moderator || '', s.tur, s.durum, String(s.katilimSayisi)];
      })
    };
  }

  if (tur === 'cizelge') {
    // Kisi x seminer devam cizelgesi
    const basliklar = ['adSoyad', 'sicilNo', 'unvan', 'toplam'].concat(
      rapor.seminerler.map(function (s) { return s.tarih + ' ' + s.konu; }));

    const kisiSatirlari = {};
    rapor.seminerler.forEach(function (seminer) {
      (katilimlar[seminer.id] || []).forEach(function (k) {
        const anahtar = kisiAnahtari_(k.adSoyad, k.sicilNo);
        if (!kisiSatirlari[anahtar]) {
          kisiSatirlari[anahtar] = { adSoyad: k.adSoyad, sicilNo: k.sicilNo, unvan: k.unvan, katildi: {} };
        }
        kisiSatirlari[anahtar].katildi[seminer.id] = true;
      });
    });

    return {
      kolonlar: basliklar,
      satirlar: Object.keys(kisiSatirlari).map(function (anahtar) {
        const kisi = kisiSatirlari[anahtar];
        const isaretler = rapor.seminerler.map(function (s) {
          return kisi.katildi[s.id] ? 'X' : '';
        });
        const toplam = isaretler.filter(function (i) { return i === 'X'; }).length;
        return [kisi.adSoyad, kisi.sicilNo, kisi.unvan, String(toplam)].concat(isaretler);
      })
    };
  }

  const satirlar = [];
  rapor.seminerler.forEach(function (seminer) {
    (katilimlar[seminer.id] || []).forEach(function (k) {
      satirlar.push([
        seminer.tarih, seminer.konu, seminer.konusmaci || '',
        k.adSoyad, k.sicilNo, k.unvan, k.birim, k.zaman, k.yontem
      ]);
    });
  });

  return {
    kolonlar: ['tarih', 'konu', 'konusmaci', 'adSoyad', 'sicilNo', 'unvan', 'birim', 'katilimZamani', 'yontem'],
    satirlar: satirlar
  };
}

/* ------------------------------------------------------------------ */
/* Yonetim islemleri                                                   */
/* ------------------------------------------------------------------ */

function kullaniciListele_() {
  return satirlariOku_(SAYFA.KULLANICI).map(function (k) {
    return {
      kullaniciAdi: k.kullaniciAdi,
      adSoyad: k.adSoyad,
      rol: k.rol,
      aktif: String(k.aktif).toLowerCase() === 'evet',
      sonGiris: k.sonGiris,
      olusturmaZamani: k.olusturmaZamani
    };
  });
}

function kullaniciEkleApi_(veri, oturum) {
  const gecici = rastgeleSifreUret_();
  const kullaniciAdi = kullaniciOlustur_(veri.kullaniciAdi, veri.adSoyad, veri.rol, gecici, true);
  logYaz_(oturum.kullaniciAdi, 'Kullanıcı eklendi', kullaniciAdi, veri.rol);
  return { kullaniciAdi: kullaniciAdi, geciciSifre: gecici };
}

function kullaniciDurumDegistir_(veri, oturum) {
  const kullaniciAdi = metin_(veri.kullaniciAdi, 40).toLowerCase();
  if (kullaniciAdi === oturum.kullaniciAdi) {
    throw new Error('Kendi hesabınızı pasifleştiremezsiniz.');
  }
  const aktif = veri.aktif ? 'evet' : 'hayir';
  const guncellendi = satirGuncelle_(SAYFA.KULLANICI, 'kullaniciAdi', kullaniciAdi, { aktif: aktif });
  if (!guncellendi) throw new Error('Kullanıcı bulunamadı.');
  if (aktif === 'hayir') kullanicininOturumlariniKapat_(kullaniciAdi, null);
  logYaz_(oturum.kullaniciAdi, 'Kullanıcı durumu değişti', kullaniciAdi, aktif);
  return { ok: true };
}

function kullaniciSifreSifirla_(veri, oturum) {
  const kullaniciAdi = metin_(veri.kullaniciAdi, 40).toLowerCase();
  if (!kullaniciBul_(kullaniciAdi)) throw new Error('Kullanıcı bulunamadı.');
  const gecici = rastgeleSifreUret_();
  sifreAta_(kullaniciAdi, gecici, true);
  kullanicininOturumlariniKapat_(kullaniciAdi, null);
  logYaz_(oturum.kullaniciAdi, 'Şifre sıfırlandı', kullaniciAdi, '');
  return { geciciSifre: gecici };
}

function ayarKaydetApi_(veri, oturum) {
  const izinliAyarlar = [
    'kurumAdi', 'egitimYili', 'kodYenilemeSaniye', 'sicilZorunlu', 'birimZorunlu',
    'mukerrerEngelle', 'varsayilanYer', 'varsayilanBaslangic', 'varsayilanBitis',
    'webUygulamaAdresi'
  ];
  const degisenler = [];
  Object.keys(veri || {}).forEach(function (anahtar) {
    if (izinliAyarlar.indexOf(anahtar) === -1) return;
    ayarYaz_(anahtar, metin_(veri[anahtar], 300));
    degisenler.push(anahtar);
  });
  logYaz_(oturum.kullaniciAdi, 'Ayarlar güncellendi', '', degisenler.join(', '));
  return { ok: true, ayarlar: ayarlariAl_() };
}

function logListele_(veri) {
  const limit = Math.min(Number(veri.limit) || 200, 500);
  const kayitlar = satirlariOku_(SAYFA.LOG);
  return kayitlar.slice(Math.max(kayitlar.length - limit, 0)).reverse();
}
