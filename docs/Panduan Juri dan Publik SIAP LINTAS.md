# Panduan Dewan Juri & Publik — Ekosistem Prototipe Web App SIAP LINTAS

Dokumen ini merupakan panduan cepat (±2 menit) untuk meninjau cara kerja, dasar ilmiah, dan inovasi pada prototipe aplikasi web **SIAP LINTAS** (*Sistem Informasi Aman Lintas Combine Harvester*). Seluruh aplikasi berjalan **100% luring (*offline-first*)** langsung dari browser tanpa memerlukan server atau koneksi internet.

---

## 1. Berkas Ekosistem Prototipe

| Komponen | Berkas | Fungsi Utama |
| :--- | :--- | :--- |
| **Aplikasi Lapangan & Dasbor UPJA** | `prototipe/aplikasi/siap-lintas.html` | Penerima BLE penetrometer, keputusan Dua Zona anti-*false green*, antrean panen UPJA, peta jalur tetap 10 × 10 m, dan simulasi kelayakan Indramayu |
| **Simulator 3D Penetrometer** | `prototipe/simulator/penetrometer.html` | Visualisasi 3D penampang 4 lapisan sawah, proses penusukan 0–40 cm, gelombang ultrasonik, dan x-ray isi *casing* IP67 |
| **Blueprint Teknis (*Teardown*)** | `prototipe/teardown/dist/siap-lintas-teardown.html` | Gambar teknik *exploded-view* & rakitan interaktif (ekspor SVG/PNG/PDF) untuk rakitan lengkap & detail internal IP67 |
| **Firmware Perangkat (ESP32)** | `prototipe/firmware/siap_lintas/siap_lintas.ino` | Kode Arduino/ESP32 v2.0 (BLE UART Nordic, *buffer* luring *LittleFS*, HX711 80 SPS, LED RGB + *buzzer* pemandu laju) |

---

## 2. Cara Membuka Aplikasi

1. Klik ganda berkas **`prototipe/aplikasi/siap-lintas.html`** untuk membuka di Chrome, Edge, atau browser ponsel.
2. **Tur Animasi Otomatis (7 langkah) langsung berjalan saat kunjungan pertama**, menyorot dan mendemonstrasikan seluruh inovasi secara berurutan tanpa perlu berulang kali mengklik menu (tersedia tombol **`Jeda`**, **`‹ / ›`**, **`Daftar`**, dan **`Selesai`** di bilah bawah, serta tombol langsung ke **Simulator 3D** dan **Blueprint Teknis** pada langkah terakhir). Tur dapat diulang kapan saja melalui tombol **`Tur Otomatis`** di pojok kanan atas.
3. Aplikasi mendukung **layar desktop** (tampilan dasbor UPJA 2 kolom) maupun **ponsel** (tampilan operator lapangan), serta tombol **`Tema`** (mode terang/gelap).

---

## 3. Tur Cepat 5 Menit — 5 Inovasi yang Dapat Langsung Diuji Juri

### A. Pengukuran Dua Zona Anti-*False Green* & Protokol BLE (Tab **`Ukur`**)
* **Masalah yang dijawab:** Pada tanah liat sawah (Inceptisol/Vertisol), permukaan 0–10 cm sering cepat mengering (*crusting*) padahal lapisan 15–30 cm masih plastis dan lunak (*false green*).
* **Cara menguji di web app:**
  1. Klik **`Simulasi 5 Titik BLE`** untuk melihat aliran data CSV berformat sama persis dengan firmware ESP32 (`MULAI`, `titik,cm,CI,indeks`, `SELESAI`) dan kurva profil CI 0–40 cm beserta pita tapak bajak (19,5–28,8 cm).
  2. Uji **deteksi *False Green***: atur **Kadar air = `34%`**, **CI 0–15 cm = `0,55 MPa`** (permukaan tampak kering & kuat), lalu turunkan **Puncak CI 15–30 cm = `0,60 MPa`**. Status otomatis berubah **MERAH (`FALSE GREEN TERDETEKSI`)** untuk mencegah pemadatan subsoil permanen.
  3. Klik **`Uji >48 kgf`** untuk melihat proteksi beban lebih sel beban tipe S 50 kg (`PERINGATAN,beban_lebih`).

### B. Peta Status Hamparan, Cuaca BMKG & Peringatan Proaktif H-14 (Tab **`Status`**)
* **Masalah yang dijawab:** Pengeringan petak 7–10 hari tidak efektif jika baru dilakukan saat hari panen; hujan mendadak juga mengubah kekuatan tanah drastis.
* **Cara menguji di web app:**
  1. Klik **`Hujan Deras (18 mm)`** pada kartu BMKG untuk melihat penurunan status otomatis 1 tingkat di seluruh blok (Hijau → Kuning, Kuning → Merah).
  2. Perhatikan penanda **`★ Organik`** pada blok yang berulang kali merah (prioritas pengembalian jerami & pupuk organik bersubsidi).
  3. Klik **`Salin Peringatan Tutup Air H-14 (Mitra Cai)`** untuk menghasilkan pesan WhatsApp proaktif bagi pengurus irigasi desa sejak 14 hari sebelum panen.

### C. Penjadwalan Antrean UPJA & Insentif *Green-Slot* (Tab **`Antrean`**)
* **Masalah yang dijawab:** Asimetri insentif (*split incentives*) antara operator borongan, penebas, dan petani.
* **Cara menguji di web app:**
  1. Amati urutan antrean otomatis: **HIJAU → KUNING → MERAH**, lalu umur masak gabah terbesar lebih dulu.
  2. Blok **HIJAU** memperoleh lencana **`GREEN-SLOT −8%`** (diskon tarif panen UPJA bagi blok yang disiplin dikeringkan).
  3. Blok **MERAH** yang gabahnya lewat masak **> 5 hari** (mis. Blok `B-08`) tidak dibiarkan rontok, melainkan diberi status **`DARURAT · SURCHARGE`** dengan kewajiban panen di **jalur tetap**.
  4. Klik **`Salin Jadwal WA`** untuk menyalin antrean harian siap kirim ke operator & penebas.

### D. Modul Peta Frekuensi Lintasan 10 × 10 m / *Controlled Traffic* Murah (Tab **`Jalur 10×10 m`**)
* **Masalah yang dijawab:** Lintasan acak *combine* menginjak 65–75% luas petak setiap musim.
* **Cara menguji di web app:**
  1. Bandingkan tombol **`Simulasi Acak`** vs **`Simulasi Jalur Tetap`** pada grid **10 × 10 m** (dipilih sesuai akurasi GPS ponsel 3–5 m, ADR-006).
  2. Amati perubahan metrik **Area terinjak *track*** (~70% turun menjadi **35%**) dan **Zona akar bebas injakan** naik hingga **65%**, dengan kotak biru menandai **titik bongkar gabah di tepi petak**.
  3. Klik **`Rekam GPS Kabin`** atau ketuk sel secara manual untuk menyimulasikan perekaman lintasan dari kabin *combine*.

### E. Studi Kelayakan *Ex-Ante* Kabupaten Indramayu & Ekspor Uji Coba (Tab **`Indramayu`** & **`Kalibrasi`**)
* **Cara menguji di web app:**
  1. Di tab **`Indramayu`**, klik skenario **`MT I · Rendeng (Basah 16 mm)`**, **`MT II · Gadu (Normal 5 mm)`**, dan **`Kemarau (Kering 0 mm)`** untuk melihat perubahan distribusi blok dan kelayakan finansial (*B/C ratio* & titik impas) secara langsung.
  2. Di tab **`Kalibrasi`**, ganti preset tanah (*Aluvial*, *Vertisol*, *Lempung*), uji penyimpanan luring (`localStorage`), dan klik **`Unduh Data CSV`** untuk mengekspor data siap olah statistik (uji-t berpasangan / Wilcoxon untuk rancangan uji coba 30 pasang petak).

### F. Meninjau Simulator 3D Penetrometer (`prototipe/simulator/penetrometer.html`)
* Dapat dibuka langsung lewat tombol **`Buka Simulator 3D ↗`** di dalam modal `Panduan Juri` (atau dari tab `Kalibrasi`).
* **Yang perlu dicoba juri:**
  1. Saat dibuka, simulator otomatis menjalankan **Tur Otomatis**; klik di mana saja atau tekan tombol untuk mengambil alih kendali (seret untuk memutar kamera 3D, *scroll* untuk memperbesar).
  2. Klik **`UKUR`** untuk menyaksikan animasi pelat pijak mendarat, pembacaan kadar air, penusukan 0–40 cm pada kecepatan 2 cm/detik, berkas gelombang ultrasonik `HC-SR04P`, dan aliran log BLE secara real-time.
  3. Klik **`BUKA CASING`** (panel `06 MODE`) bersama tampilan **`PEGANGAN`** (`05 TAMPILAN`) untuk melihat tata letak *x-ray* komponen internal (ESP32, HX711, baterai 18650, TP4056).
  4. Klik **`LABEL`** untuk menampilkan anotasi pin dan dimensi setiap bagian alat, serta ganti kondisi petak **`KERING / LEMBAP / BASAH / TERGENANG`** + **`HUJAN > 10 MM`**.

### G. Meninjau Prototipe Blueprint Teknis (*Teardown*, `prototipe/teardown/dist/siap-lintas-teardown.html`)
* Dapat dibuka langsung lewat tombol **`Buka Blueprint ↗`** di dalam modal `Panduan Juri` (atau dari tab `Kalibrasi`).
* **Yang perlu dicoba juri:**
  1. Gunakan pemilih gambar di kiri bawah untuk berganti antara **2 lembar teknis**: *Penetrometer IoT SIAP LINTAS — Rakitan Lengkap* (11 komponen) dan *Unit Kepala & Elektronik IP67 — Detail Internal* (10 komponen).
  2. Gunakan tombol **`Exploded / Assembled`** untuk melihat kesesuaian jalur rakitan koaksial (pegangan T → sel beban tipe S → konektor heksagonal → batang 60 cm → kerucut 30° ASABE S313).
  3. Buka panel kontrol parameter (ikon slider) untuk menggeser **Kedalaman tusuk (0–400 mm)**, **Panjang batang (450–650 mm)**, dan **Spacing** ledakan.
  4. Aktifkan **`Annotations`** (label nama komponen + garis penunjuk otomatis), **`Color`** (pewarnaan/isi per bagian), dan tombol **Unduh (`SVG / PNG / PDF`)** untuk mengecek kesiapan dokumen gambar kerja luring.

---

## 4. Transparansi Ilmiah & Batasan Prototipe

* **Data nyata yang digunakan:** Luas panen & profil sawah Kabupaten Indramayu (BPS, 2024–2025), HPP GKP Rp6.500/kg (Bapanas, 2025), dimensi kerucut 30° ASABE S313 (130 mm²), serta spesifikasi komponen elektronik dan pinout ESP32 sesuai [Desain Sistem SIAP LINTAS.md](./Desain%20Sistem%20SIAP%20LINTAS.md).
* **Asumsi kerja (*ex-ante*):** Nilai batas plastis awal (`θ_PL = 44%`), `CI kritis 0–15 cm (0,30 MPa)`, puncak `CI 15–30 cm (0,80 MPa)`, serta profil CI simulasi adalah **asumsi kerja** yang wajib dikalibrasi melalui uji batas plastis Atterberg dan uji tekan terkekang pada musim pertama per jenis tanah.
* **Koneksi Web Bluetooth nyata:** Fitur koneksi langsung ke perangkat ESP32 (`SIAP-LINTAS-01`) menggunakan *Web Bluetooth API* yang berjalan di Chrome/Edge melalui konteks aman (`https://` atau `localhost`); saat dibuka langsung dari disk (`file://`) tanpa perangkat fisik, seluruh alur data BLE dapat diuji penuh lewat tombol simulasi.
