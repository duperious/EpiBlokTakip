/**
 * EpiBlokTakip - Uygulama servisi (API)
 *
 * Tarayici tarafi tum isteklerini tek bir giris noktasindan gonderir:
 *   google.script.run.api({islem: '...', veri: {...}, token: '...'})
 * Boylece yetki denetimi tek yerde yapilir ve yeni bir islem eklendiginde
 * yetkilendirmeyi atlamak zorlasir.
 */

/** Kimlik gerektirmeyen islemler. */
const ACIK_ISLEMLER = ['girisYap', 'sunucuBilgisi'];

/** Yalnizca yoneticinin yapabilecegi islemler. */
const YONETICI_ISLEMLERI = [
  'kullaniciListele', 'kullaniciEkle', 'kullaniciDurumDegistir',
  'kullaniciSifreSifirla', 'ayarKaydet', 'logListele'
];

/**
 * Tarayicidan gelen tum isteklerin girisi.
 * @param {{islem: string, veri: Object, token: string}} istek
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
    case 'sunucuBilgisi':
      return { klinikAdi: ayarAl_('klinikAdi', 'Klinik'), surum: SURUM };

    case 'girisYap':
      return girisYap_(veri.kullaniciAdi, veri.sifre);

    case 'cikisYap':
      logYaz_(oturum.kullaniciAdi, 'Çıkış', '', '');
      oturumKapat_(token);
      return { ok: true };

    case 'oturumBilgisi':
      return baslangicVerisi_(oturum);

    case 'panel':
      return panelVerisi_();

    case 'kayitListele':
      return kayitListele_(veri || {});

    case 'kayitDetay':
      return kayitDetay_(veri.id);

    case 'kayitKaydet':
      return kilitliCalistir_(function () { return kayitKaydet_(veri, oturum); });

    case 'kayitSil':
      return kilitliCalistir_(function () { return kayitSil_(veri.id, oturum); });

    case 'kateterCek':
      return kilitliCalistir_(function () { return kateterCek_(veri, oturum); });

    case 'kateterGeriAl':
      return kilitliCalistir_(function () { return kateterGeriAl_(veri.id, oturum); });

    case 'takipEkle':
      return kilitliCalistir_(function () { return takipEkle_(veri, oturum); });

    case 'takipSil':
      return kilitliCalistir_(function () { return takipSil_(veri.id, oturum); });

    case 'rapor':
      return raporVerisi_(veri.baslangic, veri.bitis);

    case 'disaAktar':
      return disaAktar_(veri || {});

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

/** Metni kirpar ve uzunlugunu sinirlar. */
function metin_(deger, enFazla) {
  const metin = (deger === undefined || deger === null) ? '' : String(deger).trim();
  return metin.slice(0, enFazla || 200);
}

/** Sayiya cevirir; gecersizse bos metin dondurur. */
function sayi_(deger, enAz, enFazla) {
  if (deger === '' || deger === undefined || deger === null) return '';
  const n = Number(String(deger).replace(',', '.'));
  if (isNaN(n)) return '';
  if (enAz !== undefined && n < enAz) return String(enAz);
  if (enFazla !== undefined && n > enFazla) return String(enFazla);
  return String(n);
}

/** "yyyy-MM-ddTHH:mm" bicimini dogrular. */
function zaman_(deger, varsayilan) {
  const metin = metin_(deger, 20);
  if (!metin) return varsayilan || '';
  if (!/^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2})?$/.test(metin)) {
    throw new Error('Geçersiz tarih/saat: ' + metin);
  }
  return metin.replace(' ', 'T');
}

/**
 * Arama icin metni sadelestirir: Turkce harfleri ASCII karsiliklarina cevirip
 * kucuk harfe indirir. Boylece "İliak" ararken "iliak", "sisman" ararken
 * "şişman" da bulunur.
 */
function aramaNormalle_(deger) {
  const esleme = {
    'ı': 'i', 'İ': 'i', 'I': 'i', 'i': 'i',
    'ş': 's', 'Ş': 's', 'ğ': 'g', 'Ğ': 'g',
    'ü': 'u', 'Ü': 'u', 'ö': 'o', 'Ö': 'o', 'ç': 'c', 'Ç': 'c'
  };
  return String(deger || '').replace(/[ıİIişŞğĞüÜöÖçÇ]/g, function (harf) {
    return esleme[harf];
  }).toLowerCase();
}

/** Kateter iceren islem tipi mi? */
function kateterMi_(islemTipi) {
  return String(islemTipi || '').toLowerCase().indexOf('kateter') !== -1;
}

/* ------------------------------------------------------------------ */
/* Baslangic verisi                                                    */
/* ------------------------------------------------------------------ */

/** Arayuzun acilista ihtiyac duydugu sabit listeler ve ayarlar. */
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
    simdi: simdiIso_(),
    listeler: {
      islemTipleri: ISLEM_TIPLERI,
      islemAdlari: ISLEM_ADLARI,
      ilaclar: ILAC_ONERILERI,
      kilavuzlar: KILAVUZ_SECENEKLERI,
      taraflar: TARAF_SECENEKLERI,
      komplikasyonlar: KOMPLIKASYON_SECENEKLERI,
      yanEtkiler: YAN_ETKI_SECENEKLERI,
      bromage: BROMAGE_SECENEKLERI,
      kateterYeri: KATETER_YERI_SECENEKLERI,
      uygulayanlar: uygulayanListesi_()
    }
  };
}

/** Daha once kayit girmis hekimlerin listesi (otomatik tamamlama icin). */
function uygulayanListesi_() {
  const kume = {};
  aktifSatirlariOku_(SAYFA.KAYIT).forEach(function (k) {
    if (k.uygulayan) kume[k.uygulayan] = true;
  });
  satirlariOku_(SAYFA.KULLANICI).forEach(function (k) {
    if (k.adSoyad) kume[k.adSoyad] = true;
  });
  return Object.keys(kume).sort();
}

/* ------------------------------------------------------------------ */
/* Kayit islemleri                                                     */
/* ------------------------------------------------------------------ */

/** Takip olcumlerini kayit id'sine gore gruplar. */
function takipHaritasi_() {
  const harita = {};
  aktifSatirlariOku_(SAYFA.VAS).forEach(function (t) {
    if (!harita[t.kayitId]) harita[t.kayitId] = [];
    harita[t.kayitId].push(t);
  });
  Object.keys(harita).forEach(function (id) {
    harita[id].sort(function (a, b) {
      return String(a.olcumZamani).localeCompare(String(b.olcumZamani));
    });
  });
  return harita;
}

/**
 * Ham kayda hesaplanmis alanlar ekler:
 * sure (saat), gun, aktifMi, uyariMi, sonTakip, takipSayisi.
 */
function kayitZenginlestir_(kayit, takipler, ayarlar) {
  const uyariGun = Number(ayarlar.kateterUyariGun || 4);
  const vasEsigi = Number(ayarlar.vasUyariEsigi || 4);

  const kateter = kateterMi_(kayit.islemTipi);
  const aktif = kateter && !kayit.cekilmeZamani;
  const saat = saatFarki_(kayit.uygulamaZamani, kayit.cekilmeZamani || null);
  const gun = (saat === null) ? null : Math.floor(saat / 24);
  const sonTakip = (takipler && takipler.length) ? takipler[takipler.length - 1] : null;

  let sonTakipSaat = null;
  if (sonTakip) sonTakipSaat = saatFarki_(sonTakip.olcumZamani, null);

  const enYuksekVas = Math.max(
    sonTakip && sonTakip.vasIstirahat !== '' ? Number(sonTakip.vasIstirahat) : -1,
    sonTakip && sonTakip.vasHareket !== '' ? Number(sonTakip.vasHareket) : -1
  );

  return Object.assign({}, kayit, {
    kateterMi: kateter,
    aktifMi: aktif,
    sureSaat: saat === null ? null : Math.round(saat * 10) / 10,
    sureGun: gun,
    takipSayisi: takipler ? takipler.length : 0,
    sonTakipZamani: sonTakip ? sonTakip.olcumZamani : '',
    sonTakipSaatOnce: sonTakipSaat === null ? null : Math.round(sonTakipSaat),
    sonVasIstirahat: sonTakip ? sonTakip.vasIstirahat : '',
    sonVasHareket: sonTakip ? sonTakip.vasHareket : '',
    sureUyarisi: aktif && gun !== null && gun >= uyariGun,
    agriUyarisi: aktif && enYuksekVas >= vasEsigi,
    takipUyarisi: aktif && (sonTakip === null || (sonTakipSaat !== null && sonTakipSaat > 24))
  });
}

/**
 * Kayitlari filtreleyerek dondurur.
 * @param {{durum: string, islemTipi: string, arama: string,
 *          baslangic: string, bitis: string, limit: number}} filtre
 */
function kayitListele_(filtre) {
  const ayarlar = ayarlariAl_();
  const takipler = takipHaritasi_();
  const arama = aramaNormalle_(metin_(filtre.arama, 100));
  const durum = metin_(filtre.durum, 20);
  const tip = metin_(filtre.islemTipi, 60);
  const baslangic = metin_(filtre.baslangic, 10);
  const bitis = metin_(filtre.bitis, 10);
  const limit = Math.min(Number(filtre.limit) || 300, 1000);

  let kayitlar = aktifSatirlariOku_(SAYFA.KAYIT).map(function (k) {
    return kayitZenginlestir_(k, takipler[k.id] || [], ayarlar);
  });

  kayitlar = kayitlar.filter(function (k) {
    if (durum === 'aktif' && !k.aktifMi) return false;
    if (durum === 'cekildi' && !(k.kateterMi && k.cekilmeZamani)) return false;
    if (durum === 'tekdoz' && k.kateterMi) return false;
    if (durum === 'uyari' && !(k.sureUyarisi || k.agriUyarisi || k.takipUyarisi)) return false;
    if (tip && k.islemTipi !== tip) return false;

    const gun = String(k.uygulamaZamani || '').slice(0, 10);
    if (baslangic && gun < baslangic) return false;
    if (bitis && gun > bitis) return false;

    if (arama) {
      const havuz = aramaNormalle_([
        k.protokolNo, k.hastaAdi, k.islemAdi, k.islemTipi, k.servis,
        k.oda, k.tani, k.uygulayan, k.notlar
      ].join(' '));
      if (havuz.indexOf(arama) === -1) return false;
    }
    return true;
  });

  kayitlar.sort(function (a, b) {
    return String(b.uygulamaZamani).localeCompare(String(a.uygulamaZamani));
  });

  return { toplam: kayitlar.length, kayitlar: kayitlar.slice(0, limit) };
}

/** Tek bir kaydi takip olcumleriyle birlikte dondurur. */
function kayitDetay_(id) {
  const ayarlar = ayarlariAl_();
  const kayit = satirBul_(SAYFA.KAYIT, 'id', metin_(id, 60));
  if (!kayit || String(kayit.silindi).toLowerCase() === 'evet') {
    throw new Error('Kayıt bulunamadı.');
  }
  const takipler = (takipHaritasi_()[kayit.id] || []);
  return {
    kayit: kayitZenginlestir_(kayit, takipler, ayarlar),
    takipler: takipler
  };
}

/** Yeni kayit olusturur veya var olani gunceller. */
function kayitKaydet_(veri, oturum) {
  const ayarlar = ayarlariAl_();
  const islemTipi = metin_(veri.islemTipi, 60);
  if (!islemTipi) throw new Error('İşlem tipi seçilmelidir.');

  const protokolNo = metin_(veri.protokolNo, 40);
  const hastaAdi = metin_(veri.hastaAdi, 80);
  if (!protokolNo && !hastaAdi) {
    throw new Error('Protokol numarası veya hasta adından en az biri girilmelidir.');
  }
  if (String(ayarlar.hastaAdiZorunlu).toLowerCase() === 'evet' && !hastaAdi) {
    throw new Error('Hasta adı zorunludur.');
  }

  const islemAdi = metin_(veri.islemAdi, 80);
  if (!islemAdi) throw new Error('İşlem adı girilmelidir.');

  const alanlar = {
    protokolNo: protokolNo,
    hastaAdi: hastaAdi,
    yas: sayi_(veri.yas, 0, 120),
    cinsiyet: metin_(veri.cinsiyet, 10),
    servis: metin_(veri.servis, 60),
    oda: metin_(veri.oda, 20),
    tani: metin_(veri.tani, 160),
    islemTipi: islemTipi,
    islemAdi: islemAdi,
    taraf: metin_(veri.taraf, 20),
    seviye: metin_(veri.seviye, 30),
    kilavuz: metin_(veri.kilavuz, 40),
    kateterDerinlik: metin_(veri.kateterDerinlik, 20),
    ilac: metin_(veri.ilac, 160),
    dozVolum: metin_(veri.dozVolum, 80),
    infuzyon: metin_(veri.infuzyon, 160),
    uygulayan: metin_(veri.uygulayan, 80) || oturum.adSoyad,
    uygulamaZamani: zaman_(veri.uygulamaZamani, simdiIso_()),
    planlananGun: sayi_(veri.planlananGun, 0, 60),
    notlar: metin_(veri.notlar, 1000),
    guncellemeZamani: simdiIso_(),
    guncelleyen: oturum.kullaniciAdi
  };

  const id = metin_(veri.id, 60);

  if (id) {
    const mevcut = satirBul_(SAYFA.KAYIT, 'id', id);
    if (!mevcut) throw new Error('Güncellenecek kayıt bulunamadı.');
    alanlar.durum = mevcut.cekilmeZamani ? DURUM.CEKILDI
      : (kateterMi_(islemTipi) ? DURUM.AKTIF : DURUM.TAMAMLANDI);
    satirGuncelle_(SAYFA.KAYIT, 'id', id, alanlar);
    logYaz_(oturum.kullaniciAdi, 'Kayıt güncellendi', id, islemAdi);
    return { id: id, yeni: false };
  }

  const yeniId = Utilities.getUuid();
  alanlar.id = yeniId;
  alanlar.olusturmaZamani = simdiIso_();
  alanlar.olusturan = oturum.kullaniciAdi;
  alanlar.durum = kateterMi_(islemTipi) ? DURUM.AKTIF : DURUM.TAMAMLANDI;
  alanlar.cekilmeZamani = '';
  alanlar.ceken = '';
  alanlar.ucTam = '';
  alanlar.cekilmeNotu = '';
  alanlar.komplikasyon = '';
  alanlar.silindi = 'hayir';

  satirEkle_(SAYFA.KAYIT, alanlar);
  logYaz_(oturum.kullaniciAdi, 'Kayıt eklendi', yeniId, islemTipi + ' / ' + islemAdi);
  return { id: yeniId, yeni: true };
}

/** Kaydi yumusak siler (satir tabloda kalir, listelerde gorunmez). */
function kayitSil_(id, oturum) {
  const kayitId = metin_(id, 60);
  const kayit = satirBul_(SAYFA.KAYIT, 'id', kayitId);
  if (!kayit) throw new Error('Kayıt bulunamadı.');
  if (oturum.rol !== 'admin' && kayit.olusturan !== oturum.kullaniciAdi) {
    throw new Error('Yalnızca kendi girdiğiniz kayıtları silebilirsiniz.');
  }
  satirGuncelle_(SAYFA.KAYIT, 'id', kayitId, {
    silindi: 'evet',
    guncellemeZamani: simdiIso_(),
    guncelleyen: oturum.kullaniciAdi
  });
  logYaz_(oturum.kullaniciAdi, 'Kayıt silindi', kayitId, kayit.islemAdi);
  return { ok: true };
}

/** Kateter cekilme bilgisini isler. */
function kateterCek_(veri, oturum) {
  const kayitId = metin_(veri.id, 60);
  const kayit = satirBul_(SAYFA.KAYIT, 'id', kayitId);
  if (!kayit) throw new Error('Kayıt bulunamadı.');
  if (!kateterMi_(kayit.islemTipi)) throw new Error('Bu kayıt bir kateter kaydı değil.');
  if (kayit.cekilmeZamani) throw new Error('Bu kateter zaten çekilmiş olarak işaretlenmiş.');

  const cekilmeZamani = zaman_(veri.cekilmeZamani, simdiIso_());
  const takildi = metniTariheCevir_(kayit.uygulamaZamani);
  const cekildi = metniTariheCevir_(cekilmeZamani);
  if (takildi && cekildi && cekildi.getTime() < takildi.getTime()) {
    throw new Error('Çekilme zamanı, takılma zamanından önce olamaz.');
  }

  satirGuncelle_(SAYFA.KAYIT, 'id', kayitId, {
    cekilmeZamani: cekilmeZamani,
    ceken: metin_(veri.ceken, 80) || oturum.adSoyad,
    ucTam: metin_(veri.ucTam, 20),
    cekilmeNotu: metin_(veri.cekilmeNotu, 500),
    komplikasyon: metin_(veri.komplikasyon, 200),
    durum: DURUM.CEKILDI,
    guncellemeZamani: simdiIso_(),
    guncelleyen: oturum.kullaniciAdi
  });
  logYaz_(oturum.kullaniciAdi, 'Kateter çekildi', kayitId, cekilmeZamani);
  return { ok: true };
}

/** Yanlislikla "cekildi" isaretlenmis kateteri tekrar aktif yapar. */
function kateterGeriAl_(id, oturum) {
  const kayitId = metin_(id, 60);
  const kayit = satirBul_(SAYFA.KAYIT, 'id', kayitId);
  if (!kayit) throw new Error('Kayıt bulunamadı.');
  satirGuncelle_(SAYFA.KAYIT, 'id', kayitId, {
    cekilmeZamani: '',
    ceken: '',
    ucTam: '',
    cekilmeNotu: '',
    durum: DURUM.AKTIF,
    guncellemeZamani: simdiIso_(),
    guncelleyen: oturum.kullaniciAdi
  });
  logYaz_(oturum.kullaniciAdi, 'Kateter çekilmesi geri alındı', kayitId, '');
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Takip / VAS islemleri                                               */
/* ------------------------------------------------------------------ */

/** Bir kayda VAS ve yan etki takibi ekler. */
function takipEkle_(veri, oturum) {
  const kayitId = metin_(veri.kayitId, 60);
  const kayit = satirBul_(SAYFA.KAYIT, 'id', kayitId);
  if (!kayit) throw new Error('Kayıt bulunamadı.');

  const istirahat = sayi_(veri.vasIstirahat, 0, 10);
  const hareket = sayi_(veri.vasHareket, 0, 10);
  if (istirahat === '' && hareket === '') {
    throw new Error('En az bir VAS değeri (istirahat veya hareket) girilmelidir.');
  }

  const takip = {
    id: Utilities.getUuid(),
    kayitId: kayitId,
    olcumZamani: zaman_(veri.olcumZamani, simdiIso_()),
    vasIstirahat: istirahat,
    vasHareket: hareket,
    bromage: metin_(veri.bromage, 60),
    duyusalSeviye: metin_(veri.duyusalSeviye, 40),
    kurtarmaAnaljezi: metin_(veri.kurtarmaAnaljezi, 160),
    yanEtki: metin_(veri.yanEtki, 200),
    kateterYeri: metin_(veri.kateterYeri, 40),
    olcen: metin_(veri.olcen, 80) || oturum.adSoyad,
    not: metin_(veri.not, 500),
    kayitZamani: simdiIso_(),
    silindi: 'hayir'
  };

  satirEkle_(SAYFA.VAS, takip);
  logYaz_(oturum.kullaniciAdi, 'Takip eklendi', kayitId,
    'VAS istirahat ' + (istirahat || '-') + ' / hareket ' + (hareket || '-'));
  return { id: takip.id };
}

/** Takip olcumunu yumusak siler. */
function takipSil_(id, oturum) {
  const takipId = metin_(id, 60);
  const takip = satirBul_(SAYFA.VAS, 'id', takipId);
  if (!takip) throw new Error('Takip kaydı bulunamadı.');
  satirGuncelle_(SAYFA.VAS, 'id', takipId, { silindi: 'evet' });
  logYaz_(oturum.kullaniciAdi, 'Takip silindi', takipId, '');
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Panel                                                               */
/* ------------------------------------------------------------------ */

/** Ana ekrandaki ozet ve uyari listeleri. */
function panelVerisi_() {
  const ayarlar = ayarlariAl_();
  const takipler = takipHaritasi_();
  const bugun = bugunIso_();

  const kayitlar = aktifSatirlariOku_(SAYFA.KAYIT).map(function (k) {
    return kayitZenginlestir_(k, takipler[k.id] || [], ayarlar);
  });

  const aktifKateterler = kayitlar.filter(function (k) { return k.aktifMi; })
    .sort(function (a, b) { return (b.sureSaat || 0) - (a.sureSaat || 0); });

  const bugunkuler = kayitlar.filter(function (k) {
    return String(k.uygulamaZamani).slice(0, 10) === bugun;
  }).sort(function (a, b) {
    return String(b.uygulamaZamani).localeCompare(String(a.uygulamaZamani));
  });

  // Son 7 gunun islem sayilari (grafik icin).
  const haftalik = [];
  for (let i = 6; i >= 0; i--) {
    const tarih = new Date();
    tarih.setDate(tarih.getDate() - i);
    const gun = Utilities.formatDate(tarih, saatDilimi_(), 'yyyy-MM-dd');
    haftalik.push({
      gun: gun,
      etiket: Utilities.formatDate(tarih, saatDilimi_(), 'dd.MM'),
      sayi: kayitlar.filter(function (k) {
        return String(k.uygulamaZamani).slice(0, 10) === gun;
      }).length
    });
  }

  return {
    ozet: {
      aktifKateter: aktifKateterler.length,
      sureUyarisi: aktifKateterler.filter(function (k) { return k.sureUyarisi; }).length,
      agriUyarisi: aktifKateterler.filter(function (k) { return k.agriUyarisi; }).length,
      takipUyarisi: aktifKateterler.filter(function (k) { return k.takipUyarisi; }).length,
      bugunIslem: bugunkuler.length,
      toplamKayit: kayitlar.length
    },
    aktifKateterler: aktifKateterler,
    bugunkuler: bugunkuler,
    haftalik: haftalik,
    ayarlar: ayarlar
  };
}

/* ------------------------------------------------------------------ */
/* Raporlar                                                            */
/* ------------------------------------------------------------------ */

/** Sayim yardimcisi: dizi elemanlarini bir alana gore gruplar. */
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

/** Ortalama hesaplar; bos dizide null doner. */
function ortalama_(degerler) {
  const sayilar = degerler.filter(function (d) { return d !== '' && d !== null && !isNaN(Number(d)); })
    .map(Number);
  if (!sayilar.length) return null;
  const toplam = sayilar.reduce(function (a, b) { return a + b; }, 0);
  return Math.round((toplam / sayilar.length) * 10) / 10;
}

/** Verilen tarih araligi icin istatistikler. */
function raporVerisi_(baslangicGirdi, bitisGirdi) {
  const ayarlar = ayarlariAl_();
  const takipler = takipHaritasi_();
  const baslangic = metin_(baslangicGirdi, 10);
  const bitis = metin_(bitisGirdi, 10);

  const kayitlar = aktifSatirlariOku_(SAYFA.KAYIT).filter(function (k) {
    const gun = String(k.uygulamaZamani || '').slice(0, 10);
    if (baslangic && gun < baslangic) return false;
    if (bitis && gun > bitis) return false;
    return true;
  }).map(function (k) {
    return kayitZenginlestir_(k, takipler[k.id] || [], ayarlar);
  });

  const kateterler = kayitlar.filter(function (k) { return k.kateterMi; });
  const cekilenler = kateterler.filter(function (k) { return !!k.cekilmeZamani; });

  const komplikasyonlu = kateterler.filter(function (k) {
    const deger = String(k.komplikasyon || '').trim();
    return deger && deger.toLowerCase() !== 'yok';
  });

  // Zaman dilimine gore VAS ortalamalari.
  const dilimler = { '0-24 saat': [], '24-48 saat': [], '48-72 saat': [], '72+ saat': [] };
  kayitlar.forEach(function (kayit) {
    (takipler[kayit.id] || []).forEach(function (takip) {
      const saat = saatFarki_(kayit.uygulamaZamani, takip.olcumZamani);
      if (saat === null || saat < 0) return;
      const dilim = saat < 24 ? '0-24 saat' : saat < 48 ? '24-48 saat' : saat < 72 ? '48-72 saat' : '72+ saat';
      dilimler[dilim].push(takip);
    });
  });

  const vasDilimleri = Object.keys(dilimler).map(function (ad) {
    return {
      etiket: ad,
      sayi: dilimler[ad].length,
      istirahat: ortalama_(dilimler[ad].map(function (t) { return t.vasIstirahat; })),
      hareket: ortalama_(dilimler[ad].map(function (t) { return t.vasHareket; }))
    };
  });

  const tumTakipler = [];
  kayitlar.forEach(function (k) {
    (takipler[k.id] || []).forEach(function (t) { tumTakipler.push(t); });
  });

  const yanEtkiSayaci = {};
  tumTakipler.forEach(function (t) {
    String(t.yanEtki || '').split(',').forEach(function (parca) {
      const etiket = parca.trim();
      if (etiket && etiket.toLowerCase() !== 'yok') {
        yanEtkiSayaci[etiket] = (yanEtkiSayaci[etiket] || 0) + 1;
      }
    });
  });

  return {
    aralik: { baslangic: baslangic, bitis: bitis },
    ozet: {
      toplamIslem: kayitlar.length,
      kateterSayisi: kateterler.length,
      cekilenKateter: cekilenler.length,
      halenAktif: kateterler.filter(function (k) { return k.aktifMi; }).length,
      ortalamaKateterGun: ortalama_(cekilenler.map(function (k) {
        return k.sureSaat === null ? '' : (k.sureSaat / 24);
      })),
      komplikasyonSayisi: komplikasyonlu.length,
      komplikasyonOrani: kateterler.length
        ? Math.round((komplikasyonlu.length / kateterler.length) * 1000) / 10
        : null,
      toplamTakip: tumTakipler.length,
      ortalamaVasIstirahat: ortalama_(tumTakipler.map(function (t) { return t.vasIstirahat; })),
      ortalamaVasHareket: ortalama_(tumTakipler.map(function (t) { return t.vasHareket; }))
    },
    tipDagilimi: grupla_(kayitlar, function (k) { return k.islemTipi; }),
    islemDagilimi: grupla_(kayitlar, function (k) { return k.islemAdi; }).slice(0, 15),
    uygulayanDagilimi: grupla_(kayitlar, function (k) { return k.uygulayan; }).slice(0, 15),
    servisDagilimi: grupla_(kayitlar, function (k) { return k.servis; }).slice(0, 15),
    komplikasyonDagilimi: grupla_(komplikasyonlu, function (k) { return k.komplikasyon; }),
    yanEtkiDagilimi: Object.keys(yanEtkiSayaci).map(function (a) {
      return { etiket: a, sayi: yanEtkiSayaci[a] };
    }).sort(function (a, b) { return b.sayi - a.sayi; }),
    vasDilimleri: vasDilimleri
  };
}

/** Excel/CSV'ye aktarma icin duz satirlar. */
function disaAktar_(filtre) {
  const sonuc = kayitListele_(Object.assign({ limit: 1000 }, filtre || {}));
  const kolonlar = [
    'uygulamaZamani', 'protokolNo', 'hastaAdi', 'yas', 'cinsiyet', 'servis', 'oda', 'tani',
    'islemTipi', 'islemAdi', 'taraf', 'seviye', 'kilavuz', 'kateterDerinlik',
    'ilac', 'dozVolum', 'infuzyon', 'uygulayan',
    'cekilmeZamani', 'ceken', 'sureGun', 'ucTam', 'komplikasyon',
    'takipSayisi', 'sonVasIstirahat', 'sonVasHareket', 'durum', 'notlar'
  ];
  return {
    kolonlar: kolonlar,
    satirlar: sonuc.kayitlar.map(function (k) {
      return kolonlar.map(function (kolon) {
        const deger = k[kolon];
        return (deger === null || deger === undefined) ? '' : String(deger);
      });
    })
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
  const kullaniciAdi = kullaniciOlustur_(
    veri.kullaniciAdi,
    veri.adSoyad,
    veri.rol,
    gecici,
    true
  );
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
  const izinliAyarlar = ['klinikAdi', 'kateterUyariGun', 'vasUyariEsigi', 'hastaAdiZorunlu'];
  const degisenler = [];
  Object.keys(veri || {}).forEach(function (anahtar) {
    if (izinliAyarlar.indexOf(anahtar) === -1) return;
    ayarYaz_(anahtar, metin_(veri[anahtar], 120));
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
