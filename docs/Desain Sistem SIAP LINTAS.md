# Desain Sistem SIAP LINTAS

Dokumen ini adalah dasar teknis untuk esai. Isinya: arsitektur sistem, keputusan desain (format ADR), spesifikasi perangkat, logika keputusan, dan rancangan uji coba. Semua gambar ada di folder `gambar/`, sedangkan prototipe ada di `firmware/` dan `aplikasi/`.

**Batasan yang membentuk desain:**
- Biaya bahan per unit di bawah Rp1 juta.
- Alat dipakai bersama oleh satu kelompok tani dan dioperasikan ketua poktan atau operator, bukan peneliti.
- Harus bisa dipakai di sawah tanpa sinyal internet.
- Bisa dirakit mahasiswa dalam beberapa minggu.

---

## 1. Arsitektur sistem

Lihat `gambar/arsitektur_sistem.png`.

| Lapisan | Komponen | Fungsi |
|---|---|---|
| Lapangan | Penetrometer IoT (ESP32 + sel beban + sensor jarak + *probe* kadar air) | Mengukur tahanan penetrasi 0–40 cm dan kadar air di 3–5 titik per hamparan |
| Ponsel (luring) | Aplikasi SIAP LINTAS | Menerima data lewat Bluetooth Low Energy (BLE), menandai GPS, menghitung status, menyimpan data lokal |
| Sinkronisasi | Basis data sederhana (mis. Firebase/Google Sheets) | Data disinkronkan saat ada sinyal |
| Data luar | Prakiraan hujan BMKG | Menurunkan status otomatis bila hujan > 10 mm |
| Pengguna | Dasbor UPJA/penebas, aplikasi operator | Antrean panen diurutkan menurut status, peta frekuensi lintasan |

---

## 2. Keputusan desain (ADR)

### ADR-001: Kriteria utama status lintas

**Status:** Diusulkan · **Tanggal:** 28 November 2026 · **Pemutus:** Tim penulis

**Konteks.** Juri ilmu tanah menunjukkan bahwa tekanan kontak mesin (kPa) tidak bisa dibandingkan langsung dengan tahanan penetrasi (MPa). Pada sawah, kekuatan tanah sangat ditentukan oleh kadar air.

**Keputusan.** Kriteria utama adalah **rasio kadar air terhadap batas plastis**. Tahanan penetrasi dipakai sebagai penanda kekuatan lapangan yang dikalibrasi, ditambah kondisi tergenang dan prakiraan hujan.

| Opsi | Kerumitan | Biaya | Dasar ilmiah | Kepraktisan lapangan |
|---|---|---|---|---|
| A. Tahanan penetrasi saja | Rendah | Rendah | Lemah (bukan besaran tegangan) | Tinggi |
| B. Tegangan (Söhne/Boussinesq) vs tegangan prakompresi penuh | Tinggi | Tinggi (uji laboratorium per titik) | Kuat | Rendah |
| **C. Kadar air/batas plastis + penetrasi terkalibrasi (dipilih)** | Sedang | Rendah setelah kalibrasi awal | Cukup kuat; prakompresi dipakai saat kalibrasi | Tinggi |

**Konsekuensi.** Kalibrasi awal per jenis tanah wajib, yaitu batas plastis dan uji tekan terkekang di laboratorium kampus. Sesudah itu, pengukuran lapangan cukup dengan alat murah.

### ADR-002: Konektivitas perangkat

**Keputusan.** BLE ke ponsel, dengan aplikasi yang bekerja luring.

| Opsi | Biaya | Konsumsi daya | Butuh sinyal? | Catatan |
|---|---|---|---|---|
| **BLE ke ponsel (dipilih)** | Rp0 (sudah ada di ESP32) | Rendah | Tidak | GPS dan layar memakai ponsel |
| Wi-Fi langsung ke server | Rp0 | Sedang | Ya | Sawah sering tanpa sinyal |
| LoRa ke gerbang desa | +Rp300–500 ribu | Rendah | Tidak | Terlalu rumit untuk tahap prototipe |
| Modul GSM | +Rp150 ribu + pulsa | Tinggi | Ya | Biaya rutin |

### ADR-003: Ukuran kerucut dan sel beban

**Keputusan.** Kerucut 30° berdiameter dasar 12,83 mm (luas 130 mm², ASABE S313) dengan sel beban tipe S 50 kg.

**Alasan.** Gaya maksimum sel beban 50 kg ≈ 490 N, setara ±3,8 MPa pada kerucut 130 mm². Rentang ini mencakup lapisan olah yang lunak sampai tapak bajak. Kerucut besar (323 mm²) membutuhkan sel beban 100 kg dan alatnya lebih berat.

**Revisi (ulasan gambar terurai, 28 Nov 2026): perlindungan beban lebih.** Orang yang menekan dengan berat badan dapat memberi gaya di atas 50 kgf, terutama saat menembus tapak bajak. Peringatan firmware di 48 kgf tidak mencegah kerusakan fisik. Karena itu ditambahkan **penahan mekanis**: selongsong baja di sekitar sel beban dengan celah ±0,3 mm. Saat defleksi sel beban mendekati beban penuh, selongsong menyentuh dudukan sehingga gaya diteruskan langsung ke batang dan tidak lagi lewat sel beban. Celah diatur saat kalibrasi dengan beban acuan 50 kg.

| Opsi | Rentang ukur | Resolusi | Risiko rusak | Biaya tambahan |
|---|---|---|---|---|
| **50 kg + penahan mekanis (dipilih)** | ±3,8 MPa | Halus | Rendah | ±Rp50 ribu (bubut) |
| 50 kg tanpa penahan | ±3,8 MPa | Halus | Tinggi | Rp0 |
| 100 kg | ±7,5 MPa | 2× lebih kasar | Rendah | ±Rp40 ribu |

Kerucut tetap ASABE S313 kecil dengan **diameter batang 9,53 mm (3/8 inci)**, lebih kecil dari dasar kerucut 12,83 mm, sehingga gesekan batang dengan tanah tidak ikut terukur.

### ADR-004: Pengukuran kedalaman

**Keputusan.** Sensor ultrasonik HC-SR04P (versi 3,3 V) di pegangan, dipantulkan ke pelat pijak yang diletakkan di permukaan tanah.

| Opsi | Biaya | Ketahanan lumpur | Catatan |
|---|---|---|---|
| **Ultrasonik + pelat pijak (dipilih)** | ±Rp25 ribu | Baik (tidak menyentuh tanah) | Pelat mencegah pantulan dari air genangan |
| *Time-of-flight* VL53L1X | ±Rp90 ribu | Baik | Lebih presisi, lebih mahal |
| *Rotary encoder* + roda | ±Rp40 ribu | Buruk (macet oleh lumpur) | — |
| JSN-SR04T (ultrasonik tahan air) | ±Rp45 ribu | Sangat baik | Jarak minimum ±20 cm, terlalu dekat dengan jarak saat kedalaman 40 cm; tidak dipakai |

**Revisi: posisi target pantul.** Sensor dipasang di ujung braket, bergeser ke samping dari sumbu batang. Target pantul pada pelat pijak harus berada **tepat di bawah sensor**, yaitu pada jarak dan arah yang sama dari celah batang seperti panjang braket. Pelat diberi penanda arah (panah "ke braket") supaya tidak diletakkan terbalik.

**Spesifikasi pelat pijak:**
- ukuran ±25 × 35 cm supaya tidak amblas di lumpur;
- celah U selebar 12 mm untuk batang;
- target pantul datar Ø 8 cm di bawah sensor;
- pelat baja tahan karat atau aluminium tebal 2 mm.

HC-SR04P diberi tudung pelindung cipratan terbuka di bawah, karena sensor ini tidak tahan air.

### ADR-005: Platform aplikasi

**Keputusan.** Prototipe esai dibuat sebagai aplikasi web (HTML) yang bisa dibuka di ponsel (`aplikasi/siap-lintas.html`). Versi lapangan dibuat dengan MIT App Inventor, karena dukungan BLE-nya mudah dan tidak perlu keahlian pemrograman tingkat lanjut.

### ADR-006: Ukuran sel peta lintasan

**Keputusan.** Sel 10 × 10 m. Ponsel dipasang tetap di kabin *combine*, dan hasilnya disajikan sebagai peta frekuensi, bukan angka pasti per sel.

**Alasan.** Akurasi GPS ponsel sekitar 3–5 m, sehingga sel 5 × 5 m akan salah hitung (masukan juri).

### ADR-007: Pengukuran kadar air

**Status:** Diusulkan · **Tanggal:** 28 November 2026

**Konteks.** *Probe* kapasitif v1.2 hanya membaca sekitar 5–8 cm teratas, dan elektronik di bagian atasnya tidak tahan air. Klaim sebelumnya, yaitu "kadar air 0–20 cm", karena itu tidak didukung alatnya.

**Keputusan.** Kadar air diukur pada lapisan **0–10 cm**:
- *probe* ditancapkan penuh di permukaan dekat setiap titik penetrasi;
- elektronik *probe* dilapisi *conformal coating* atau resin epoksi, dan hanya bagian sensor yang dibiarkan terbuka;
- *probe* dihubungkan ke *casing* dengan kabel 3 inti sepanjang 1 m melalui *cable gland*.

Untuk kalibrasi, kadar air 10–20 cm diambil dengan bor tanah dan diukur secara gravimetri. Bila lapisan 10–20 cm ternyata jauh lebih basah, ambang r dikoreksi per jenis tanah.

| Opsi | Kedalaman | Biaya | Catatan |
|---|---|---|---|
| **Probe v1.2, 0–10 cm + koreksi kalibrasi (dipilih)** | 0–10 cm | ±Rp25 ribu + pelapis | Sederhana, cukup untuk klasifikasi 3 kelas |
| Probe v1.2 di dua kedalaman (permukaan + lubang bor) | 0–10 dan 10–20 cm | Sama | Lebih akurat, menambah waktu ±1 menit per titik |
| Sensor TDR/FDR komersial | 0–20 cm | >Rp1,5 juta | Melampaui batas biaya |

### ADR-008: Perlindungan air dan ergonomi

**Keputusan.** Supaya *casing* benar-benar setara IP67, bagian berikut ditambahkan:
- 3 *cable gland* PG7 (sel beban, ultrasonik, *probe*);
- port isi daya USB-C bertutup karet atau konektor magnet;
- tombol dan LED versi tahan air.

*Casing* dipasang di sisi pegangan yang berlawanan dengan braket sensor, supaya bobot alat lebih seimbang. Petunjuk pemakaian menegaskan bahwa batang ditekan **tegak lurus** dengan laju ±2 cm/detik, karena sel beban tipe S peka terhadap beban miring.

---

## 3. Spesifikasi perangkat (lihat `gambar/rangkaian_elektronik.png`)

| Komponen | Sambungan ke ESP32 | Perkiraan harga (Rp) |
|---|---|---|
| ESP32 DevKit V1 | — | 75.000 |
| Sel beban tipe S 50 kg + HX711 | DT → GPIO16, SCK → GPIO4, VCC 3,3 V | 85.000 |
| HC-SR04P (ultrasonik 3,3 V) | TRIG → GPIO5, ECHO → GPIO18 | 25.000 |
| *Probe* kadar air kapasitif v1.2 + pelapis + kabel 1 m | AOUT → GPIO34 (ADC1) | 50.000 |
| Tombol ukur + LED RGB + *buzzer* pasif (tahan air) | Tombol → GPIO27 (*pull-up*), RGB → GPIO26/32/33, Buzzer → GPIO25 | 40.000 |
| Baterai 18650 + TP4056 + regulator 3,3 V + port USB-C bertutup | VIN / 3V3, GND | 85.000 |
| Batang baja Ø 9,53 mm × 60 cm + kerucut 30° (bubut) | — | 250.000 |
| Selongsong penahan beban lebih (bubut) | — | 50.000 |
| *Casing* IP67, 3 *cable gland* PG7, pegangan T | — | 115.000 |
| Pelat pijak 25 × 35 cm + target pantul + tudung ultrasonik | — | 50.000 |
| **Total bahan** | *(firmware v2.0: LittleFS + BLE MTU 128 + HX711 80 SPS)* | **825.000** |

Jumlah rincian di atas adalah Rp825.000 (koreksi dari angka lama ±Rp805.000 yang tidak sama dengan jumlah barisnya). Ditambah perakitan dan kalibrasi Rp175.000, biaya satu unit tetap **Rp1.000.000/unit** (±Rp10.000/ha pada musim pertama), konsisten dengan naskah esai dan studi kelayakan Indramayu.

Semua harga perlu dicek ulang di toko daring. ADC2 ESP32 tidak dipakai, karena ADC2 tidak bisa digunakan saat radio aktif.

**Rumus tahanan penetrasi:** CI (MPa) = gaya (N) ÷ luas dasar kerucut (mm²). Dengan luas 130 mm², 1 kgf ≈ 0,0755 MPa.

---

## 4. Logika keputusan (lihat `gambar/alur_algoritma.png`)

Parameter per jenis tanah diisi setelah kalibrasi: θ_PL (kadar air volumetrik pada batas plastis) dan CI_kritis.

```
jika tergenang ATAU amblesan_tanpa_beban > 5 cm                         -> MERAH
r = θ_terukur / θ_PL   (rata-rata 3–5 titik, 0–10 cm, terkoreksi kalibrasi)
jika r > 1,0 ATAU CI_rata(0–15 cm) < CI_kritis                          -> MERAH
jika puncak CI(15–30 cm) < CI_tapak_kritis (0,80 MPa, anti-false-green) -> MERAH
jika 0,9 <= r <= 1,0                                                    -> KUNING
selain itu                                                              -> HIJAU (prioritas + diskon tarif UPJA 5–10%)
jika prakiraan hujan 24 jam > 10 mm: turunkan satu tingkat (HIJAU->KUNING, KUNING->MERAH) dan minta ukur ulang
```

**Pemicu proaktif H-14.** Aplikasi mengirim pengingat tutup pintu air tersier ke Mitra Cai (P3A) sejak H-14 (awal masak fisiologis) agar pengeringan 7–10 hari tidak terlambat.

**Urutan antrean.** Hamparan diurutkan menurut status (hijau → kuning → merah). Dalam status yang sama, hamparan diurutkan menurut kematangan gabah (hari sejak masak fisiologis), supaya gabah tidak rontok. Blok hijau memperoleh prioritas dan *green-slot discount* (5–10%). Hamparan merah yang gabahnya sudah lewat masak lebih dari 5 hari tetap dipanen, tetapi wajib di jalur tetap.

**Ambang awal yang harus dikalibrasi:**
- r: 0,9 dan 1,0
- CI_kritis (zona 1, 0–15 cm): 0,30 MPa (asumsi kerja)
- CI_tapak_kritis (zona 2, puncak 15–30 cm, anti-*false green*): 0,80 MPa (asumsi kerja)
- amblesan: 5 cm
- hujan: 10 mm

---

## 5. Rancangan uji coba (lihat `gambar/rancangan_uji_coba.png`)

- **Desain:** 30 pasang petak acak. Pada setiap pasang, satu petak dipanen menurut SIAP LINTAS dan satu menurut jadwal biasa, dengan jenis tanah dan varietas yang sama.
- **Titik ukur:** 5 titik per petak (pola W), tiap titik dicatat 0–40 cm dengan interval 1 cm.
- **Indikator:**
  - Δ*bulk density* lapisan 20–40 cm (ring sampel, sebelum dan sesudah panen)
  - kedalaman alur roda
  - susut panen
  - waktu tunggu petani
  - jumlah insiden *combine* terperosok
  - pendapatan operator per hari
  - hasil ubinan musim berikutnya
- **Analisis:** uji-t berpasangan atau Wilcoxon untuk setiap indikator.
- **Kalibrasi (musim pertama):** batas plastis (metode Atterberg) dan uji tekan terkekang pada 3 tingkat kadar air per jenis tanah.

---

## 6. Catatan revisi untuk gambar terurai (ilustrasi teknis)

Hasil ulasan terhadap tiga gambar terurai prototipe (28 Nov 2026). Gambar-gambar itu sudah sesuai desain: komponennya lengkap, dan jalur beban pegangan T → sel beban → konektor heksagonal → batang → kerucut sudah benar. Revisi berikutnya perlu menambahkan atau mengubah hal-hal berikut:

| No | Bagian | Yang perlu ditambahkan atau diubah |
|---|---|---|
| 1 | Sel beban | Selongsong penahan beban lebih di sekeliling sel beban (ADR-003) |
| 2 | Batang | Cantumkan Ø 9,53 mm dan dasar kerucut Ø 12,83 mm |
| 3 | Pelat pijak | Target pantul digeser tepat di bawah sensor, dengan panah arah; ukuran 25 × 35 cm (ADR-004) |
| 4 | Sensor ultrasonik | Tudung pelindung cipratan |
| 5 | *Probe* kadar air | Kabel ke *casing* dan lapisan pelindung; label "0–10 cm" (ADR-007) |
| 6 | *Casing* | 3 *cable gland* PG7, port USB-C bertutup; dipindah ke sisi yang berlawanan dengan braket (ADR-008) |
| 7 | Kabel | Jalur kabel sel beban, ultrasonik, dan *probe* (wajib untuk gambar kerja, opsional untuk Lampiran esai) |

**Status (28 Nov 2026):** butir 1–6 sudah diterapkan di model 3D (`teardown/model.js`) dan dirender ulang ke `gambar/terurai_rakitan_lengkap.png`, `gambar/terurai_unit_kepala.png`, dan `gambar/rakitan_unit_kepala.png`. Viewer interaktifnya ada di `teardown/dist/siap-lintas-teardown.html`.
- Butir 2, 3, dan 6 ternyata sebagian sudah ada di model sebelumnya: batang Ø 9,53 mm, target pantul di bawah sensor, dan *casing* di sisi berlawanan braket. Yang ditambahkan adalah label ukuran, pelat 25 × 35 cm dengan panah arah, gland ketiga, dan port USB-C.
- Butir 7 baru dibuat sebagian: hanya kabel *probe* yang digambar. Jalur kabel sel beban dan ultrasonik belum.

## 7. Daftar gambar

| Berkas | Isi | Usulan pemakaian di esai |
|---|---|---|
| `arsitektur_sistem.png` | Lapisan lapangan–ponsel–server–pengguna | Bisa menggantikan Gambar 2 jika ingin menonjolkan sistem |
| `rangkaian_elektronik.png` | Pin ESP32 dan modul | Lampiran |
| `penampang_tanah.png` | Lapisan sawah, tapak bajak, tegangan *combine*, kedalaman ukur | Bab 2.1 (paling kuat untuk juri ilmu tanah) |
| `alur_algoritma.png` | Diagram alir keputusan status | Bab 2.2 atau Lampiran |
| `rancangan_uji_coba.png` | Petak berpasangan dan pola titik ukur | Bab 2.4 atau Lampiran |
| `mockup_aplikasi.png` | Tiga layar aplikasi | Lampiran (sudah dimasukkan ke draf) |
| `gambar1–3.png` | Grafik BPS, alur keputusan, skema perangkat | Sudah dipakai di draf revisi |
