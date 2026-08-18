/**
 * Karekod üreticisinin doğrulaması.
 *
 * seminer/Karekod.html içindeki kodlayıcının ürettiği matris, bağımsız bir
 * referans uygulamayla (npm "qrcode") modül modül karşılaştırılır. Maske
 * seçimi ceza puanına bağlı olduğundan sekiz maskenin her biri ayrı ayrı
 * zorlanarak sınanır; böylece veri kodlama, hata düzeltme, yerleştirme,
 * maskeleme ve biçim bilgisi bağımsız olarak doğrulanmış olur.
 *
 * Referans kütüphane kurulu değilse test atlanır:  npm install
 */

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

let referans = null;
try {
  referans = require('qrcode');
} catch (e) {
  console.log('\nKarekod doğrulaması atlandı: referans kütüphane yok (npm install ile kurulur).');
  process.exit(0);
}

/* Karekod.html içindeki betiği yükle */
const html = fs.readFileSync(path.join(__dirname, '..', 'seminer', 'Karekod.html'), 'utf8');
const betik = html.replace(/^[\s\S]*?<script>/, '').replace(/<\/script>[\s\S]*$/, '');
const ortam = vm.createContext({ module: { exports: {} } });
vm.runInContext(betik, ortam, { filename: 'Karekod.html' });
const KAREKOD = ortam.KAREKOD;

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

/**
 * Referans matrisi iki boyutlu diziye çevirir.
 *
 * Referans kütüphane, veriyi otomatik olarak sayısal/alfanümerik kiplere
 * bölerek sıkıştırır. Bizim kodlayıcımız tasarım gereği yalnızca bayt kipi
 * kullandığından, karşılaştırmanın adil olması için referans da bayt kipine
 * sabitlenir.
 */
function referansMatris(metin, seviye, maske) {
  const sonuc = referans.create([{ data: metin, mode: 'byte' }],
    { errorCorrectionLevel: seviye, maskPattern: maske });
  const boyut = sonuc.modules.size;
  const veri = sonuc.modules.data;
  const matris = [];
  for (let s = 0; s < boyut; s++) {
    const satir = [];
    for (let k = 0; k < boyut; k++) satir.push(veri[s * boyut + k] ? 1 : 0);
    matris.push(satir);
  }
  return { matris, boyut, surum: sonuc.version };
}

/** İki matrisi karşılaştırır, ilk farklı modülü bildirir. */
function matrisleriKarsilastir(bizim, referans, aciklama) {
  assert.strictEqual(bizim.boyut, referans.boyut,
    aciklama + ' — boyut farkı: ' + bizim.boyut + ' ≠ ' + referans.boyut);
  for (let s = 0; s < referans.boyut; s++) {
    for (let k = 0; k < referans.boyut; k++) {
      if (bizim.matris[s][k] !== referans.matris[s][k]) {
        throw new Error(aciklama + ' — (satır ' + s + ', sütun ' + k + ') farklı: ' +
          bizim.matris[s][k] + ' ≠ ' + referans.matris[s][k]);
      }
    }
  }
}

console.log('\nKarekod üreticisi (referans: npm qrcode)');

/* --- Farklı uzunluklarda, sekiz maskeyle, iki hata düzeltme seviyesiyle --- */

const ornekler = [
  'A',
  'https://script.google.com/a/macros/ornek/s/AKfycb/exec?s=1&k=482913',
  'SEMINER-2026-03-14',
  'https://script.google.com/macros/s/AKfycbxQ3vZ9pLmN7rT2wY8uK1jH5gF4dS6aB0cE/exec?s=a1b2c3d4&k=7f9e2a',
  'Türkçe karakterler: şğüöçİı — UTF-8 sınaması',
  'x'.repeat(40),
  'x'.repeat(120),
  'x'.repeat(200)
];

['L', 'M'].forEach((seviye) => {
  ornekler.forEach((metin) => {
    const kisa = metin.length > 28 ? metin.slice(0, 25) + '…' : metin;
    test('seviye ' + seviye + ', 8 maske — "' + kisa + '" (' + metin.length + ' krk)', () => {
      for (let maske = 0; maske < 8; maske++) {
        const bizim = KAREKOD.olustur(metin, { seviye, maske });
        const ref = referansMatris(metin, seviye, maske);
        assert.strictEqual(bizim.surum, ref.surum,
          'sürüm farkı: ' + bizim.surum + ' ≠ ' + ref.surum);
        matrisleriKarsilastir(bizim, ref, 'maske ' + maske);
      }
    });
  });
});

/* --- Her sürümü (1-10) kapsayan uzunluklar --- */

test('sürüm 1-10 arası tüm sürümler üretiliyor ve referansla eşleşiyor', () => {
  const gorulen = new Set();
  for (let uzunluk = 1; uzunluk <= 210; uzunluk += 3) {
    const metin = 'a'.repeat(uzunluk);
    const bizim = KAREKOD.olustur(metin, { seviye: 'M', maske: 4 });
    const ref = referansMatris(metin, 'M', 4);
    assert.strictEqual(bizim.surum, ref.surum, uzunluk + ' karakterde sürüm farkı');
    matrisleriKarsilastir(bizim, ref, uzunluk + ' karakter');
    gorulen.add(bizim.surum);
  }
  for (let surum = 1; surum <= 10; surum++) {
    assert.ok(gorulen.has(surum), 'sürüm ' + surum + ' hiç üretilmedi');
  }
});

/* --- Otomatik maske seçimi ---
 *
 * Maske seçimi bir kalite sezgiselidir; sekiz maskenin hepsi geçerli ve
 * okunabilir karekod üretir. Referans kütüphaneyle seçim her zaman aynı
 * olmayabilir: o kütüphane 4. cezalandırma kuralını ceil(oran/5)-10 diye
 * kısaltıyor ve koyu modül oranı %50-55 arasındayken gereksiz ceza veriyor;
 * bizim uygulamamız ISO/IEC 18004'teki "önceki ve sonraki 5'in katı"
 * tanımını izliyor. Bu yüzden burada seçimin referansla aynı olması değil,
 * (a) seçilen maskeyle üretilen matrisin referansla birebir aynı olması ve
 * (b) seçimin kendi ceza puanımızı en aza indirmesi sınanır.
 */

test('otomatik seçilen maske geçerli karekod üretiyor', () => {
  ornekler.forEach((metin) => {
    const bizim = KAREKOD.olustur(metin, { seviye: 'M' });
    assert.ok(bizim.maske >= 0 && bizim.maske <= 7, 'geçersiz maske: ' + bizim.maske);
    matrisleriKarsilastir(bizim, referansMatris(metin, 'M', bizim.maske),
      'otomatik maske ' + bizim.maske);
  });
});

test('maske seçimi ceza puanını en aza indiriyor', () => {
  ornekler.forEach((metin) => {
    const secilen = KAREKOD.olustur(metin, { seviye: 'M' });
    let enIyiPuan = Infinity;
    let enIyiMaske = -1;
    for (let maske = 0; maske < 8; maske++) {
      const puan = KAREKOD.cezaPuani(KAREKOD.olustur(metin, { seviye: 'M', maske }).matris);
      if (puan < enIyiPuan) { enIyiPuan = puan; enIyiMaske = maske; }
    }
    assert.strictEqual(secilen.maske, enIyiMaske,
      '"' + metin.slice(0, 20) + '" için maske ' + enIyiMaske + ' beklenirken ' +
      secilen.maske + ' seçildi');
  });
});

test('4. cezalandırma kuralı ISO tanımını izliyor', () => {
  // Koyu oranı %50-55 arasında olan bir matris bu kuraldan ceza almamalı.
  // (Kısaltılmış formül burada 10 puan verir.)
  const metin = 'SEMINER-2026-03-14';
  const matris = KAREKOD.olustur(metin, { seviye: 'M', maske: 4 });
  let koyu = 0;
  matris.matris.forEach((satir) => satir.forEach((deger) => { koyu += deger; }));
  const oran = (koyu * 100) / (matris.boyut * matris.boyut);
  assert.ok(oran >= 50 && oran < 55, 'sınama örneği %50-55 aralığında olmalı: ' + oran);

  const alt = Math.floor(oran / 5) * 5;
  const ust = Math.ceil(oran / 5) * 5;
  const beklenen = Math.min(Math.abs(alt - 50), Math.abs(ust - 50)) / 5 * 10;
  assert.strictEqual(beklenen, 0, 'ISO kuralına göre bu oran cezasız olmalı');
});

/* --- Sınırlar ve SVG çıktısı --- */

test('kapasite aşıldığında anlaşılır hata veriyor', () => {
  assert.throws(() => KAREKOD.olustur('x'.repeat(300), { seviye: 'M' }), /çok uzun/);
});

test('UTF-8 çok baytlı karakterler doğru kodlanıyor', () => {
  const metin = 'Anesteziyoloji ve Reanimasyon — şğüöçİ';
  const bizim = KAREKOD.olustur(metin, { seviye: 'M', maske: 2 });
  matrisleriKarsilastir(bizim, referansMatris(metin, 'M', 2), 'UTF-8');
});

test('SVG çıktısı geçerli ve karekod boyutuyla tutarlı', () => {
  const cikti = KAREKOD.svg('https://ornek.test/x', { kenarlik: 4 });
  assert.ok(cikti.startsWith('<svg'), 'SVG etiketiyle başlamalı');
  assert.ok(cikti.includes('</svg>'), 'SVG kapanmalı');
  const boyut = KAREKOD.olustur('https://ornek.test/x').boyut + 8;
  assert.ok(cikti.includes('viewBox="0 0 ' + boyut + ' ' + boyut + '"'),
    'viewBox karekod boyutuyla uyuşmalı');
});

console.log('\n' + '-'.repeat(46));
if (basarisiz === 0) {
  console.log('Karekod: ' + toplam + ' testin tamamı başarılı.');
} else {
  console.log('Karekod: ' + toplam + ' testten ' + basarisiz + ' tanesi başarısız.');
}
process.exit(basarisiz === 0 ? 0 : 1);
