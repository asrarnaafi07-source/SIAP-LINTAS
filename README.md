# SIAP LINTAS — Sistem Informasi Aman Lintas

Prototipe pendukung esai **Lomba Esai World Soil Day 2026 (HITI)**, tema *Tackle Soil Compaction, Boost Food Production*.

SIAP LINTAS adalah penetrometer IoT bersama milik UPJA yang mengukur tahanan penetrasi tanah 0–40 cm dan kadar air, lalu memberi status lintas **HIJAU / KUNING / MERAH** dengan logika dua zona anti-*false green* (lapisan olah 0–15 cm dan tapak bajak 15–30 cm). Status itu menyusun antrean panen *combine harvester* agar mesin tidak masuk ke petak yang masih lunak.

## Coba langsung (tanpa instalasi)

| Halaman | Isi |
|---|---|
| [`index.html`](index.html) | Aplikasi lapangan & dasbor UPJA: ukur pola W, status hamparan, antrean panen, peta jalur tetap, studi kelayakan Indramayu |
| [`simulator/penetrometer.html`](simulator/penetrometer.html) | Simulator 3D penetrometer dan penampang tanah sawah |
| [`teardown/siap-lintas-teardown.html`](teardown/siap-lintas-teardown.html) | Blueprint teknis *exploded view* alat |

Semua halaman berjalan 100% luring di browser. Data hamparan adalah **contoh simulasi**; ambang batas (θ<sub>PL</sub> 44%, CI 0–15 cm 0,30 MPa, CI 15–30 cm 0,80 MPa) adalah **asumsi kerja** yang wajib dikalibrasi pada musim pertama.

## Isi repo

```
index.html                     aplikasi web (satu berkas)
simulator/penetrometer.html    simulator 3D (hasil build)
teardown/                      blueprint teardown (hasil build)
firmware/siap_lintas/          firmware ESP32 (Arduino): HX711, HC-SR04P, probe kadar air, BLE UART, LittleFS
source/simulator/              sumber simulator 3D
source/teardown/               model dan gambar teknik teardown
docs/                          desain sistem (ADR), panduan juri, studi kelayakan
gambar/                        gambar teknik berlabel
```

## Aturan status (sama di firmware, aplikasi, dan simulator)

1. Tergenang atau amblesan > 5 cm → **MERAH**
2. r = θ / θ<sub>PL</sub> > 1,0 → **MERAH**
3. CI rata-rata 0–15 cm < 0,30 MPa → **MERAH**
4. Puncak CI 15–30 cm < 0,80 MPa → **MERAH** (kering semu bila r < 0,9)
5. 0,9 ≤ r ≤ 1,0 → **KUNING**, selain itu **HIJAU**
6. Prakiraan hujan BMKG 24 jam > 10 mm → status turun satu tingkat

## Tes

`tests/test_fixes.mjs` memeriksa aturan status di aplikasi dan simulator, isian 0 di kalkulator, dan bahwa tur demo tidak menimpa data pengguna. Butuh Node.js dan Playwright:

```
node tests/test_fixes.mjs <folder-berisi-playwright> index.html source/simulator/soil.js
```
