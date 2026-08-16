/**
 * EpiBlokTakip - sunucu tarafı testleri
 *
 * Çalıştırmak için:  node test/testler.js
 *
 * Testler Apps Script servislerinin taklidi üzerinde koşar (test/appsScriptTaklit.js).
 * Google tarafında bir şey değiştirmez; tamamen bellek içinde çalışır.
 */

'use strict';

const assert = require('assert');
const vm = require('vm');
const { ortamOlustur } = require('./appsScriptTaklit');

let toplam = 0;
let basarisiz = 0;

function test(ad, fonksiyon) {
  toplam++;
  try {
    fonksiyon();
    console.log('  ✓ ' + ad);
  } catch (hata) {
    basarisiz++;
    console.log('  ✗ ' + ad);
    console.log('      ' + (hata && hata.message ? hata.message : hata));
  }
}

function baslik(metin) { console.log('\n' + metin); }

/* --------------------------- ortak kurulum --------------------------- */

const { ortam } = ortamOlustur();
const G = (ad) => vm.runInContext(ad, ortam);

const api = G('api');
const kurulumYap = G('kurulumYap');
const kullaniciOlustur_ = G('kullaniciOlustur_');
const satirlariOku_ = G('satirlariOku_');
const SAYFA = G('SAYFA');

/** Geçmiş/gelecek bir zamanı "yyyy-MM-ddTHH:mm" biçiminde üretir. */
function saatOnce(saat) {
  const tarih = new Date(Date.now() - saat * 3600000);
  const iki = (n) => String(n).padStart(2, '0');
  return tarih.getFullYear() + '-' + iki(tarih.getMonth() + 1) + '-' + iki(tarih.getDate()) +
    'T' + iki(tarih.getHours()) + ':' + iki(tarih.getMinutes());
}

/** Başarılı yanıt bekler; değilse hata mesajıyla patlar. */
function ok(yanit) {
  assert.ok(yanit.ok, 'Beklenmeyen hata: ' + yanit.mesaj);
  return yanit.veri;
}

/* --------------------------- 1. Kurulum --------------------------- */

baslik('Kurulum');

test('kurulumYap gerekli sayfaları oluşturur', () => {
  kurulumYap();
  ['Kayitlar', 'VAS', 'Kullanicilar', 'Log', 'Ayarlar'].forEach((ad) => {
    assert.ok(G('tabloAl_()').getSheetByName(ad), ad + ' sayfası yok');
  });
});

test('kurulum ilk yönetici hesabını açar', () => {
  const kullanicilar = satirlariOku_(SAYFA.KULLANICI);
  assert.strictEqual(kullanicilar.length, 1);
  assert.strictEqual(kullanicilar[0].kullaniciAdi, 'admin');
  assert.strictEqual(kullanicilar[0].rol, 'admin');
});

test('kurulumYap tekrar çalıştırılınca veri bozulmaz', () => {
  kurulumYap();
  assert.strictEqual(satirlariOku_(SAYFA.KULLANICI).length, 1);
});

test('şifreler e-tabloda düz metin tutulmaz', () => {
  const kullanici = satirlariOku_(SAYFA.KULLANICI)[0];
  assert.ok(kullanici.sifreOzet.length > 20);
  assert.ok(kullanici.tuz.length > 10);
});

/* --------------------------- 2. Kimlik doğrulama --------------------------- */

baslik('Kimlik doğrulama');

kullaniciOlustur_('dr.test', 'Dr. Test Hekim', 'doktor', 'Test1234', false);
kullaniciOlustur_('dr.yonetici', 'Dr. Yönetici', 'admin', 'Yonetici1234', false);

let doktorToken = null;
let adminToken = null;

test('geçersiz şifre reddedilir', () => {
  const yanit = api({ islem: 'girisYap', veri: { kullaniciAdi: 'dr.test', sifre: 'yanlis123' } });
  assert.strictEqual(yanit.ok, false);
  assert.match(yanit.mesaj, /hatalı/i);
});

test('geçerli şifre ile giriş yapılır', () => {
  const veri = ok(api({ islem: 'girisYap', veri: { kullaniciAdi: 'dr.test', sifre: 'Test1234' } }));
  assert.ok(veri.token && veri.token.length >= 32);
  assert.strictEqual(veri.kullanici.rol, 'doktor');
  doktorToken = veri.token;

  adminToken = ok(api({ islem: 'girisYap', veri: { kullaniciAdi: 'dr.yonetici', sifre: 'Yonetici1234' } })).token;
});

test('kullanıcı adı büyük/küçük harften etkilenmez', () => {
  const veri = ok(api({ islem: 'girisYap', veri: { kullaniciAdi: '  DR.TEST ', sifre: 'Test1234' } }));
  assert.strictEqual(veri.kullanici.kullaniciAdi, 'dr.test');
});

test('tokensiz istek reddedilir', () => {
  const yanit = api({ islem: 'panel', veri: {} });
  assert.strictEqual(yanit.ok, false);
  assert.strictEqual(yanit.kod, 'YETKISIZ');
});

test('uydurma token reddedilir', () => {
  const yanit = api({ islem: 'panel', veri: {}, token: 'x'.repeat(64) });
  assert.strictEqual(yanit.kod, 'YETKISIZ');
});

test('doktor rolü yönetici işlemine erişemez', () => {
  const yanit = api({ islem: 'kullaniciListele', veri: {}, token: doktorToken });
  assert.strictEqual(yanit.kod, 'YASAK');
});

test('yönetici rolü kullanıcı listesini görebilir', () => {
  const liste = ok(api({ islem: 'kullaniciListele', veri: {}, token: adminToken }));
  assert.ok(liste.length >= 3);
  assert.ok(!Object.prototype.hasOwnProperty.call(liste[0], 'sifreOzet'), 'şifre özeti dışarı sızmamalı');
});

test('çıkış sonrası token geçersizleşir', () => {
  const gecici = ok(api({ islem: 'girisYap', veri: { kullaniciAdi: 'dr.test', sifre: 'Test1234' } })).token;
  ok(api({ islem: 'cikisYap', veri: {}, token: gecici }));
  assert.strictEqual(api({ islem: 'panel', veri: {}, token: gecici }).kod, 'YETKISIZ');
});

test('zayıf şifre kabul edilmez', () => {
  assert.throws(() => kullaniciOlustur_('dr.zayif', 'Zayıf', 'doktor', 'abc', false), /8 karakter/);
  assert.throws(() => kullaniciOlustur_('dr.zayif', 'Zayıf', 'doktor', 'abcdefghij', false), /rakam/);
});

test('şifre değiştirme eski şifreyi doğrular', () => {
  const yanlis = api({
    islem: 'sifreDegistir',
    veri: { eskiSifre: 'HataliSifre1', yeniSifre: 'YeniSifre123' },
    token: doktorToken
  });
  assert.strictEqual(yanlis.ok, false);

  ok(api({
    islem: 'sifreDegistir',
    veri: { eskiSifre: 'Test1234', yeniSifre: 'YeniSifre123' },
    token: doktorToken
  }));
  assert.strictEqual(
    api({ islem: 'girisYap', veri: { kullaniciAdi: 'dr.test', sifre: 'Test1234' } }).ok,
    false,
    'eski şifre hâlâ çalışıyor'
  );
  doktorToken = ok(api({ islem: 'girisYap', veri: { kullaniciAdi: 'dr.test', sifre: 'YeniSifre123' } })).token;
});

/* --------------------------- 3. Kayıt işlemleri --------------------------- */

baslik('Kayıt işlemleri');

let epiduralId = null;
let blokId = null;

test('epidural kateter kaydı oluşturulur', () => {
  const sonuc = ok(api({
    islem: 'kayitKaydet',
    token: doktorToken,
    veri: {
      islemTipi: 'Epidural kateter',
      islemAdi: 'Torakal epidural',
      taraf: 'Orta hat',
      seviye: 'T8-9',
      kilavuz: 'Direnç kaybı (LOR)',
      kateterDerinlik: '10 cm',
      planlananGun: '3',
      uygulamaZamani: saatOnce(30),
      protokolNo: '2026-0001',
      servis: 'Genel Cerrahi',
      oda: '412',
      tani: 'Whipple prosedürü',
      ilac: 'Levobupivakain %0.125',
      infuzyon: '6 mL/sa'
    }
  }));
  assert.ok(sonuc.yeni);
  epiduralId = sonuc.id;
});

test('tek doz blok kaydı oluşturulur', () => {
  const sonuc = ok(api({
    islem: 'kayitKaydet',
    token: doktorToken,
    veri: {
      islemTipi: 'Sinir bloğu (tek doz)',
      islemAdi: 'İnterskalen blok',
      taraf: 'Sağ',
      uygulamaZamani: saatOnce(3),
      protokolNo: '2026-0002',
      servis: 'Ortopedi'
    }
  }));
  blokId = sonuc.id;
});

test('işlem tipi olmadan kayıt reddedilir', () => {
  const yanit = api({
    islem: 'kayitKaydet',
    token: doktorToken,
    veri: { islemAdi: 'Test', protokolNo: '1' }
  });
  assert.strictEqual(yanit.ok, false);
  assert.match(yanit.mesaj, /İşlem tipi/);
});

test('hasta kimliği olmadan kayıt reddedilir', () => {
  const yanit = api({
    islem: 'kayitKaydet',
    token: doktorToken,
    veri: { islemTipi: 'Epidural kateter', islemAdi: 'Lomber epidural' }
  });
  assert.strictEqual(yanit.ok, false);
  assert.match(yanit.mesaj, /Protokol/);
});

test('kateter kaydı "Aktif", tek doz "Tamamlandı" olur', () => {
  const epidural = ok(api({ islem: 'kayitDetay', veri: { id: epiduralId }, token: doktorToken })).kayit;
  const blok = ok(api({ islem: 'kayitDetay', veri: { id: blokId }, token: doktorToken })).kayit;
  assert.strictEqual(epidural.durum, 'Aktif');
  assert.strictEqual(epidural.aktifMi, true);
  assert.strictEqual(epidural.kateterMi, true);
  assert.strictEqual(blok.durum, 'Tamamlandı');
  assert.strictEqual(blok.aktifMi, false);
});

test('kateter süresi saat ve gün olarak hesaplanır', () => {
  const kayit = ok(api({ islem: 'kayitDetay', veri: { id: epiduralId }, token: doktorToken })).kayit;
  assert.ok(kayit.sureSaat >= 29.9 && kayit.sureSaat <= 30.2, 'süre: ' + kayit.sureSaat);
  assert.strictEqual(kayit.sureGun, 1);
});

test('kayıt güncellenince kimlik ve durum korunur', () => {
  ok(api({
    islem: 'kayitKaydet',
    token: doktorToken,
    veri: {
      id: epiduralId,
      islemTipi: 'Epidural kateter',
      islemAdi: 'Torakal epidural',
      protokolNo: '2026-0001',
      uygulamaZamani: saatOnce(30),
      oda: '415'
    }
  }));
  const kayit = ok(api({ islem: 'kayitDetay', veri: { id: epiduralId }, token: doktorToken })).kayit;
  assert.strictEqual(kayit.oda, '415');
  assert.strictEqual(kayit.durum, 'Aktif');
});

test('e-tablo formül enjeksiyonu etkisizleştirilir', () => {
  const zararli = '=HYPERLINK("http://kotu.example","tikla")';
  const sonuc = ok(api({
    islem: 'kayitKaydet',
    token: doktorToken,
    veri: {
      islemTipi: 'Sinir bloğu (tek doz)',
      islemAdi: 'TAP bloğu',
      protokolNo: '2026-0003',
      hastaAdi: zararli,
      uygulamaZamani: saatOnce(1)
    }
  }));

  const hamSatir = satirlariOku_(SAYFA.KAYIT).find((s) => s.id === sonuc.id);
  // Okurken temiz görünür...
  assert.strictEqual(hamSatir.hastaAdi, zararli);
  // ...çünkü hücrede baştaki tek tırnakla metne zorlanmıştır.
  const sayfa = G('tabloAl_()').getSheetByName(SAYFA.KAYIT);
  const basliklar = sayfa.getRange(1, 1, 1, sayfa.getLastColumn()).getValues()[0];
  const kolon = basliklar.indexOf('hastaAdi') + 1;
  const ham = sayfa.getRange(hamSatir._satir, kolon, 1, 1).getValues()[0][0];
  assert.ok(ham.startsWith("'"), 'formül metne zorlanmamış: ' + ham);
});

/* --------------------------- 4. VAS takibi --------------------------- */

baslik('VAS takibi');

test('VAS değeri olmadan takip eklenemez', () => {
  const yanit = api({
    islem: 'takipEkle',
    token: doktorToken,
    veri: { kayitId: epiduralId, not: 'sadece not' }
  });
  assert.strictEqual(yanit.ok, false);
  assert.match(yanit.mesaj, /VAS/);
});

test('takip ölçümleri eklenir ve sıralı döner', () => {
  ok(api({
    islem: 'takipEkle',
    token: doktorToken,
    veri: { kayitId: epiduralId, olcumZamani: saatOnce(26), vasIstirahat: '2', vasHareket: '5' }
  }));
  ok(api({
    islem: 'takipEkle',
    token: doktorToken,
    veri: {
      kayitId: epiduralId, olcumZamani: saatOnce(2), vasIstirahat: '1', vasHareket: '3',
      yanEtki: 'Bulantı', bromage: '0 - Motor blok yok'
    }
  }));

  const detay = ok(api({ islem: 'kayitDetay', veri: { id: epiduralId }, token: doktorToken }));
  assert.strictEqual(detay.takipler.length, 2);
  assert.ok(detay.takipler[0].olcumZamani < detay.takipler[1].olcumZamani);
  assert.strictEqual(detay.kayit.sonVasIstirahat, '1');
  assert.strictEqual(detay.kayit.takipSayisi, 2);
});

test('VAS değerleri 0-10 aralığına sıkıştırılır', () => {
  const sonuc = ok(api({
    islem: 'takipEkle',
    token: doktorToken,
    veri: { kayitId: blokId, vasIstirahat: '99', vasHareket: '-4' }
  }));
  const takip = satirlariOku_(SAYFA.VAS).find((t) => t.id === sonuc.id);
  assert.strictEqual(takip.vasIstirahat, '10');
  assert.strictEqual(takip.vasHareket, '0');
});

test('silinen takip listelerden düşer', () => {
  const sonuc = ok(api({
    islem: 'takipEkle',
    token: doktorToken,
    veri: { kayitId: blokId, vasIstirahat: '7' }
  }));
  const oncesi = ok(api({ islem: 'kayitDetay', veri: { id: blokId }, token: doktorToken })).takipler.length;
  ok(api({ islem: 'takipSil', veri: { id: sonuc.id }, token: doktorToken }));
  const sonrasi = ok(api({ islem: 'kayitDetay', veri: { id: blokId }, token: doktorToken })).takipler.length;
  assert.strictEqual(sonrasi, oncesi - 1);
});

/* --------------------------- 5. Uyarılar ve panel --------------------------- */

baslik('Panel ve uyarılar');

let uzunKateterId = null;

test('süresi uzayan kateter uyarı verir', () => {
  uzunKateterId = ok(api({
    islem: 'kayitKaydet',
    token: doktorToken,
    veri: {
      islemTipi: 'Perinöral kateter',
      islemAdi: 'İnfraklaviküler kateter',
      taraf: 'Sol',
      uygulamaZamani: saatOnce(24 * 6),
      protokolNo: '2026-0004'
    }
  })).id;

  const kayit = ok(api({ islem: 'kayitDetay', veri: { id: uzunKateterId }, token: doktorToken })).kayit;
  assert.strictEqual(kayit.sureUyarisi, true, '6 günlük kateter uyarı vermeli');
  assert.strictEqual(kayit.takipUyarisi, true, 'hiç takip girilmemiş kateter uyarı vermeli');
});

test('yüksek VAS ağrı uyarısı üretir', () => {
  ok(api({
    islem: 'takipEkle',
    token: doktorToken,
    veri: { kayitId: uzunKateterId, vasIstirahat: '8' }
  }));
  const kayit = ok(api({ islem: 'kayitDetay', veri: { id: uzunKateterId }, token: doktorToken })).kayit;
  assert.strictEqual(kayit.agriUyarisi, true);
  assert.strictEqual(kayit.takipUyarisi, false, 'yeni takip sonrası takip uyarısı kalkmalı');
});

test('panel özeti doğru sayar', () => {
  const panel = ok(api({ islem: 'panel', veri: {}, token: doktorToken }));
  assert.strictEqual(panel.ozet.aktifKateter, 2, 'iki kateter takılı olmalı');
  assert.strictEqual(panel.ozet.sureUyarisi, 1);
  assert.strictEqual(panel.ozet.agriUyarisi, 1);
  assert.strictEqual(panel.haftalik.length, 7);
});

test('panel aktif kateterleri süreye göre sıralar', () => {
  const panel = ok(api({ islem: 'panel', veri: {}, token: doktorToken }));
  assert.ok(panel.aktifKateterler[0].sureSaat >= panel.aktifKateterler[1].sureSaat);
});

/* --------------------------- 6. Kateter çekme --------------------------- */

baslik('Kateter çekme');

test('takılmadan önceki çekilme zamanı reddedilir', () => {
  const yanit = api({
    islem: 'kateterCek',
    token: doktorToken,
    veri: { id: epiduralId, cekilmeZamani: saatOnce(48) }
  });
  assert.strictEqual(yanit.ok, false);
  assert.match(yanit.mesaj, /önce olamaz/);
});

test('tek doz blok kateter olarak çekilemez', () => {
  const yanit = api({ islem: 'kateterCek', token: doktorToken, veri: { id: blokId } });
  assert.strictEqual(yanit.ok, false);
  assert.match(yanit.mesaj, /kateter kaydı değil/);
});

test('kateter çekilir ve durum güncellenir', () => {
  ok(api({
    islem: 'kateterCek',
    token: doktorToken,
    veri: {
      id: epiduralId,
      cekilmeZamani: saatOnce(1),
      ucTam: 'Evet',
      komplikasyon: 'Yok',
      cekilmeNotu: 'Sorunsuz çekildi'
    }
  }));
  const kayit = ok(api({ islem: 'kayitDetay', veri: { id: epiduralId }, token: doktorToken })).kayit;
  assert.strictEqual(kayit.durum, 'Çekildi');
  assert.strictEqual(kayit.aktifMi, false);
  assert.ok(kayit.sureSaat >= 28.5 && kayit.sureSaat <= 29.5, 'süre çekilme anında donmalı: ' + kayit.sureSaat);
});

test('çekilmiş kateter tekrar çekilemez', () => {
  const yanit = api({ islem: 'kateterCek', token: doktorToken, veri: { id: epiduralId } });
  assert.strictEqual(yanit.ok, false);
  assert.match(yanit.mesaj, /zaten çekilmiş/);
});

test('çekilme geri alınabilir', () => {
  ok(api({ islem: 'kateterGeriAl', veri: { id: epiduralId }, token: doktorToken }));
  const kayit = ok(api({ islem: 'kayitDetay', veri: { id: epiduralId }, token: doktorToken })).kayit;
  assert.strictEqual(kayit.aktifMi, true);
  assert.strictEqual(kayit.cekilmeZamani, '');

  // Test sonrası düzeni koru
  ok(api({
    islem: 'kateterCek',
    token: doktorToken,
    veri: { id: epiduralId, cekilmeZamani: saatOnce(1), ucTam: 'Evet', komplikasyon: 'Yok' }
  }));
});

/* --------------------------- 7. Listeleme ve filtreler --------------------------- */

baslik('Listeleme ve filtreler');

test('durum filtresi takılı kateterleri süzer', () => {
  const sonuc = ok(api({ islem: 'kayitListele', veri: { durum: 'aktif' }, token: doktorToken }));
  assert.ok(sonuc.kayitlar.every((k) => k.aktifMi));
  assert.strictEqual(sonuc.kayitlar.length, 1);
});

test('durum filtresi çekilmiş kateterleri süzer', () => {
  const sonuc = ok(api({ islem: 'kayitListele', veri: { durum: 'cekildi' }, token: doktorToken }));
  assert.ok(sonuc.kayitlar.every((k) => k.kateterMi && k.cekilmeZamani));
});

test('tek doz filtresi kateterleri dışlar', () => {
  const sonuc = ok(api({ islem: 'kayitListele', veri: { durum: 'tekdoz' }, token: doktorToken }));
  assert.ok(sonuc.kayitlar.every((k) => !k.kateterMi));
});

test('serbest metin araması protokol ve servis üzerinde çalışır', () => {
  const protokol = ok(api({ islem: 'kayitListele', veri: { arama: '2026-0002' }, token: doktorToken }));
  assert.strictEqual(protokol.kayitlar.length, 1);
  assert.strictEqual(protokol.kayitlar[0].islemAdi, 'İnterskalen blok');

  const servis = ok(api({ islem: 'kayitListele', veri: { arama: 'ortopedi' }, token: doktorToken }));
  assert.ok(servis.kayitlar.length >= 1, 'arama büyük/küçük harfe duyarsız olmalı');
});

test('arama Türkçe harflerden etkilenmez', () => {
  ok(api({
    islem: 'kayitKaydet',
    token: doktorToken,
    veri: {
      islemTipi: 'Sinir bloğu (tek doz)',
      islemAdi: 'İlioinguinal / iliohipogastrik blok',
      protokolNo: '2026-0009',
      servis: 'Çocuk Cerrahisi',
      uygulamaZamani: saatOnce(4)
    }
  }));

  ['ilioinguinal', 'İlioinguinal', 'ILIOINGUINAL'].forEach((terim) => {
    const sonuc = ok(api({ islem: 'kayitListele', veri: { arama: terim }, token: doktorToken }));
    assert.ok(sonuc.kayitlar.length >= 1, '"' + terim + '" araması sonuç vermedi');
  });

  const cocuk = ok(api({ islem: 'kayitListele', veri: { arama: 'cocuk cerrahisi' }, token: doktorToken }));
  assert.ok(cocuk.kayitlar.length >= 1, 'şapkasız arama "Çocuk Cerrahisi" kaydını bulmalı');
});

test('tarih aralığı filtresi uygulanır', () => {
  const gelecek = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const sonuc = ok(api({ islem: 'kayitListele', veri: { baslangic: gelecek }, token: doktorToken }));
  assert.strictEqual(sonuc.kayitlar.length, 0);
});

test('liste en yeni işlemden başlar', () => {
  const sonuc = ok(api({ islem: 'kayitListele', veri: {}, token: doktorToken }));
  for (let i = 1; i < sonuc.kayitlar.length; i++) {
    assert.ok(sonuc.kayitlar[i - 1].uygulamaZamani >= sonuc.kayitlar[i].uygulamaZamani);
  }
});

test('silinen kayıt listelerde görünmez', () => {
  const oncesi = ok(api({ islem: 'kayitListele', veri: {}, token: doktorToken })).toplam;
  ok(api({ islem: 'kayitSil', veri: { id: blokId }, token: doktorToken }));
  const sonrasi = ok(api({ islem: 'kayitListele', veri: {}, token: doktorToken })).toplam;
  assert.strictEqual(sonrasi, oncesi - 1);
});

test('başkasının kaydını silmeye izin verilmez', () => {
  const yeniId = ok(api({
    islem: 'kayitKaydet',
    token: adminToken,
    veri: {
      islemTipi: 'Sinir bloğu (tek doz)',
      islemAdi: 'PENG bloğu',
      protokolNo: '2026-0005',
      uygulamaZamani: saatOnce(5)
    }
  })).id;

  const yanit = api({ islem: 'kayitSil', veri: { id: yeniId }, token: doktorToken });
  assert.strictEqual(yanit.ok, false);
  assert.match(yanit.mesaj, /kendi girdiğiniz/);

  // Yönetici her kaydı silebilir
  ok(api({ islem: 'kayitSil', veri: { id: yeniId }, token: adminToken }));
});

test('dışa aktarım başlık ve satırları döndürür', () => {
  const veri = ok(api({ islem: 'disaAktar', veri: {}, token: doktorToken }));
  assert.ok(veri.kolonlar.includes('protokolNo'));
  assert.strictEqual(veri.satirlar[0].length, veri.kolonlar.length);
});

/* --------------------------- 8. Raporlar --------------------------- */

baslik('Raporlar');

test('rapor özeti tutarlıdır', () => {
  const rapor = ok(api({ islem: 'rapor', veri: {}, token: doktorToken }));
  assert.ok(rapor.ozet.toplamIslem >= 3);
  assert.strictEqual(rapor.ozet.kateterSayisi, 2);
  assert.strictEqual(rapor.ozet.cekilenKateter, 1);
  assert.strictEqual(rapor.ozet.halenAktif, 1);
  // 29 saatlik kateter ≈ 1.2 gün
  assert.ok(rapor.ozet.ortalamaKateterGun > 1 && rapor.ozet.ortalamaKateterGun < 1.3,
    'ortalama süre: ' + rapor.ozet.ortalamaKateterGun);
});

test('rapor VAS ortalamalarını zaman dilimlerine ayırır', () => {
  const rapor = ok(api({ islem: 'rapor', veri: {}, token: doktorToken }));
  const dilimler = {};
  rapor.vasDilimleri.forEach((d) => { dilimler[d.etiket] = d; });
  assert.ok(dilimler['0-24 saat'].sayi >= 1);
  assert.ok(dilimler['24-48 saat'].sayi >= 1);
  assert.ok(rapor.ozet.ortalamaVasIstirahat !== null);
});

test('rapor dağılımları büyükten küçüğe sıralanır', () => {
  const rapor = ok(api({ islem: 'rapor', veri: {}, token: doktorToken }));
  for (let i = 1; i < rapor.tipDagilimi.length; i++) {
    assert.ok(rapor.tipDagilimi[i - 1].sayi >= rapor.tipDagilimi[i].sayi);
  }
});

test('tarih aralığı dışındaki kayıtlar rapora girmez', () => {
  const gelecek = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const rapor = ok(api({ islem: 'rapor', veri: { baslangic: gelecek }, token: doktorToken }));
  assert.strictEqual(rapor.ozet.toplamIslem, 0);
});

/* --------------------------- 9. Yönetim --------------------------- */

baslik('Yönetim işlemleri');

test('yönetici kullanıcı ekleyebilir ve geçici şifre üretilir', () => {
  const sonuc = ok(api({
    islem: 'kullaniciEkle',
    token: adminToken,
    veri: { kullaniciAdi: 'dr.yeni', adSoyad: 'Dr. Yeni', rol: 'doktor' }
  }));
  assert.strictEqual(sonuc.kullaniciAdi, 'dr.yeni');
  assert.ok(sonuc.geciciSifre.length >= 10);

  const giris = ok(api({ islem: 'girisYap', veri: { kullaniciAdi: 'dr.yeni', sifre: sonuc.geciciSifre } }));
  assert.strictEqual(giris.kullanici.sifreYenilensin, true, 'ilk girişte şifre değiştirme istenmeli');
});

test('aynı kullanıcı adı iki kez eklenemez', () => {
  const yanit = api({
    islem: 'kullaniciEkle',
    token: adminToken,
    veri: { kullaniciAdi: 'dr.yeni', adSoyad: 'Kopya', rol: 'doktor' }
  });
  assert.strictEqual(yanit.ok, false);
  assert.match(yanit.mesaj, /zaten kayıtlı/);
});

test('pasifleştirilen kullanıcı giriş yapamaz', () => {
  const sifirlama = ok(api({
    islem: 'kullaniciSifreSifirla',
    token: adminToken,
    veri: { kullaniciAdi: 'dr.yeni' }
  }));
  ok(api({
    islem: 'kullaniciDurumDegistir',
    token: adminToken,
    veri: { kullaniciAdi: 'dr.yeni', aktif: false }
  }));
  const yanit = api({ islem: 'girisYap', veri: { kullaniciAdi: 'dr.yeni', sifre: sifirlama.geciciSifre } });
  assert.strictEqual(yanit.ok, false);
});

test('yönetici kendi hesabını pasifleştiremez', () => {
  const yanit = api({
    islem: 'kullaniciDurumDegistir',
    token: adminToken,
    veri: { kullaniciAdi: 'dr.yonetici', aktif: false }
  });
  assert.strictEqual(yanit.ok, false);
  assert.match(yanit.mesaj, /kendi hesabınızı/i);
});

test('ayarlar kaydedilir ve uyarı eşiği davranışı değiştirir', () => {
  ok(api({
    islem: 'ayarKaydet',
    token: adminToken,
    veri: { kateterUyariGun: '10', vasUyariEsigi: '9', klinikAdi: 'Test Kliniği' }
  }));
  const kayit = ok(api({ islem: 'kayitDetay', veri: { id: uzunKateterId }, token: doktorToken })).kayit;
  assert.strictEqual(kayit.sureUyarisi, false, '6 günlük kateter, 10 gün eşiğinde uyarı vermemeli');
  assert.strictEqual(kayit.agriUyarisi, false, 'VAS 8, eşik 9 iken uyarı vermemeli');

  ok(api({ islem: 'ayarKaydet', token: adminToken, veri: { kateterUyariGun: '4', vasUyariEsigi: '4' } }));
});

test('bilinmeyen ayar anahtarı yazılmaz', () => {
  ok(api({ islem: 'ayarKaydet', token: adminToken, veri: { kotuAyar: 'deneme' } }));
  const ayarlar = G('ayarlariAl_()');
  assert.strictEqual(ayarlar.kotuAyar, undefined);
});

test('denetim kaydı işlemleri tutar', () => {
  const loglar = ok(api({ islem: 'logListele', veri: { limit: 50 }, token: adminToken }));
  assert.ok(loglar.length > 0);
  assert.ok(loglar.some((l) => l.islem === 'Kateter çekildi'));
  assert.ok(loglar.some((l) => l.islem === 'Başarısız giriş'));
});

test('bilinmeyen işlem reddedilir', () => {
  const yanit = api({ islem: 'veritabaniniSil', veri: {}, token: adminToken });
  assert.strictEqual(yanit.ok, false);
  assert.match(yanit.mesaj, /Bilinmeyen işlem/);
});

/* --------------------------- 10. Kaba kuvvet koruması --------------------------- */

baslik('Kaba kuvvet koruması');

test('art arda hatalı denemeden sonra hesap geçici kilitlenir', () => {
  for (let i = 0; i < 5; i++) {
    api({ islem: 'girisYap', veri: { kullaniciAdi: 'dr.yonetici', sifre: 'yanlis' + i } });
  }
  const yanit = api({ islem: 'girisYap', veri: { kullaniciAdi: 'dr.yonetici', sifre: 'Yonetici1234' } });
  assert.strictEqual(yanit.ok, false);
  assert.match(yanit.mesaj, /dakika sonra/);
});

/* --------------------------- sonuç --------------------------- */

console.log('\n' + '-'.repeat(46));
if (basarisiz === 0) {
  console.log(toplam + ' testin tamamı başarılı.');
} else {
  console.log(toplam + ' testten ' + basarisiz + ' tanesi başarısız.');
}
process.exit(basarisiz === 0 ? 0 : 1);
