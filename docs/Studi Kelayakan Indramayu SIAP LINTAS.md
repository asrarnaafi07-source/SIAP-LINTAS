# Studi Kelayakan (*Ex-Ante*) & Simulasi Skenario SIAP LINTAS — Kabupaten Indramayu

> **Catatan Metodologi & Kejujuran Ilmiah:** Dokumen ini menyajikan studi kelayakan *ex-ante* (sebelum uji lapang primer) berbasis **data sekunder resmi** Kabupaten Indramayu (BPS, BBWS Cimanuk Cisanggarung/Kementerian PU, Bapanas) yang dipadukan dengan **asumsi kerja simulasi** yang dicatat secara eksplisit. Pengujian primer tetap dijadwalkan pada musim pertama melalui rancangan 30 pasang petak acak ([Desain Sistem SIAP LINTAS.md](./Desain%20Sistem%20SIAP%20LINTAS.md)).

---

## 1. Profil Lokasi Studi Kasus: Hamparan Irigasi DI Rentang, Kabupaten Indramayu

| Parameter Lokasi | Nilai / Karakteristik | Sumber / Status |
| :--- | :--- | :--- |
| **Lokasi percontohan** | Wilayah layanan Irigasi Teknis **DI Rentang** (contoh klaster sentra: Kec. Gabuswetan / Kroya / Cikedung, Kab. Indramayu, Jawa Barat; ±6,43° LS, 108,08° BT) | Data wilayah BBWS Cimanuk Cisanggarung & Dinas Pertanian Indramayu |
| **Skala sawah kabupaten** | Lahan Baku Sawah (LBS) ±**126.088 ha** (terluas di Jawa Barat); luas panen padi 2024 **212.866 ha**, produksi GKG ±**1,40–1,85 juta ton/tahun** | BPS Jawa Barat / Kemen-PU (2024–2025) |
| **Jenis tanah dominan** | **Aluvial / Inceptisol** (dataran endapan sungai) dan sebaran **Vertisol / Grumosol** (liat tinggi mengembang–mengerut, sangat peka kadar air saat basah) | Peta tanah Pantura Indramayu |
| **Pola tanam & musim** | IP 200–300: **MT I (*Rendeng*/musim hujan)** berisiko tinggi panen pada tanah jenuh air, dan **MT II (*Gadu*/kemarau)** relatif lebih kering | Kondisi operasional DI Rentang |
| **Kelembagaan eksisting** | **UPJA** (operator *combine harvester*), **Mitra Cai (P3A)** (pengatur pintu air tersier untuk pengeringan 7–10 hari), **Penebas** (pengguna antrean panen), **BPP & perguruan tinggi mitra** (Unwir / IPB / Unpad) | Kelembagaan lapangan Indramayu |
| **Harga acuan gabah** | HPP **GKP = Rp6.500/kg** di tingkat petani *(angka konservatif; harga pasar Indramayu 2025–2026 sempat Rp7.200–9.000/kg)* | Bapanas / Bulog Indramayu (2025–2026) |

---

## 2. Simulasi Teknis Skenario (1 Unit UPJA = 100 ha / Musim)

Simulasi dijalankan pada skala 1 unit alat SIAP LINTAS yang melayani **100 ha per musim** (10 blok × 10 ha, 2 musim/tahun = **200 ha/tahun**) menggunakan aturan keputusan di [siap-lintas.html](./aplikasi/siap-lintas.html):

| Skenario Simulasi | Kondisi Musim (Asumsi Kerja) | Distribusi Status Blok (100 ha) | Area Terinjak *Track* | Efek Operasional SIAP LINTAS |
| :--- | :--- | :--- | :--- | :--- |
| **Tanpa SIAP LINTAS** *(Jadwal Biasa)* | MT I (*Rendeng*), panen berurutan tanpa cek tanah | Semua petak dimasuki sesuai pesanan (termasuk ±30% petak basah/jenuh) | **±65–75%** luas petak (lintasan acak & bongkar di tengah petak) | Risiko *combine* terperosok tinggi, alur roda dalam, tapak bajak & lapisan >29 cm memadat |
| **SIAP LINTAS — MT I (*Rendeng*)** | Hujan 24 jam > 10 mm di beberapa hari panen; tanah Aluvial–Vertisol lembap | ±20% Hijau, ±50% Kuning (jalur tetap), ±30% Merah (keringkan 7–10 hr via Mitra Cai; petak lewat masak >5 hr masuk jalur tetap) | **±30–35%** luas petak (jalur tetap 10×10 m, bongkar di tepi) | Menghindari lintasan di blok jenuh air; **≥65% zona akar** bebas injakan berulang |
| **SIAP LINTAS — MT II (*Gadu*)** | Hujan < 10 mm, kadar air rata-rata < 0,9 θ_PL | ±70% Hijau, ±20% Kuning, ±10% Merah (petak drainase buruk/cekungan) | **±30–35%** luas petak (jalur tetap 10×10 m) | Antrean panen hampir tanpa penundaan; blok merah berulang dipetakan untuk prioritas pupuk organik |

---

## 3. Analisis Kelayakan Finansial (*Ex-Ante*, Skenario Konservatif)

Perhitungan sengaja menggunakan **asumsi sangat konservatif** agar tidak melebih-lebihkan manfaat:

* **Komponen Biaya (1 unit untuk 100 ha/musim):**
  * Bahan perangkat (termasuk selongsong beban lebih, pelindung air, LED RGB & *buzzer*): **Rp805.000**
  * Perakitan & kalibrasi awal (musim pertama): **Rp195.000**
  * Total investasi tahun pertama: **Rp1.000.000/unit** → **Rp10.000/ha** (1 musim) atau **Rp5.000/ha** (2 musim/tahun = 200 ha).
  * Estimasi biaya pemeliharaan/baterai tahunan: **Rp200.000/tahun** → total biaya tahun 1 **Rp1.200.000** (**Rp6.000/ha/tahun**).
* **Basis Nilai Panen Indramayu (Konservatif):**
  * Produktivitas konservatif **6,0 ton GKP/ha** × HPP **Rp6.500/kg** = **Rp39.000.000/ha**.
* **Perbandingan Skenario Manfaat per Musim (100 ha):**

| Skenario Manfaat | Asumsi Kerja (Jauh di Bawah Rentang Literatur 6–34%) | Estimasi Manfaat / Musim (100 ha) | Rasio Manfaat–Biaya (*B/C Ratio*, Tahun 1) | Titik Impas (*Payback*) |
| :--- | :--- | :--- | :---: | :---: |
| **A. Paling Konservatif (Operator saja)** | 0% klaim kenaikan hasil padi; hanya mencegah **2 insiden *combine* terperosok** @ Rp600.000 (evakuasi, solar boros, henti operasi) | **Rp1.200.000** | **1,2×** | **< 1 musim** (2 kejadian) |
| **B. Konservatif (Petani + Operator)** | Mencegah kehilangan hasil hanya **1%** pada **30% petak basah** (30 ha × 1% × Rp39 jt = Rp11,7 jt) + 2 insiden macet (Rp1,2 jt) | **Rp12.900.000** | **12,9×** | **< 1 musim** (impas cukup jika menyelamatkan **0,09% hasil** pada 30 ha!) |
| **C. Moderat (Jalur Tetap + Jadwal)** | Mencegah kehilangan hasil **3%** pada 30% petak basah (Rp35,1 jt) + 2 insiden macet (Rp1,2 jt) | **Rp36.300.000** | **36,3×** | **< 1 minggu panen** |

---

## 4. Kelayakan Kelembagaan di Indramayu

1. **Operator UPJA & Ketua Poktan:** Mengukur 3–5 titik pola W (±10–15 menit/blok) menggunakan penetrometer BLE luring; insentif langsung bagi operator adalah **berkurangnya risiko *combine* amblas dan boros solar**.
2. **Mitra Cai (P3A) DI Rentang:** Menutup aliran tersier 7–10 hari sebelum panen pada blok berstatus **MERAH** sesuai koordinasi jadwal blok.
3. **Penebas / Pengusaha Gabah:** Memakai daftar antrean aplikasi (fitur *Salin Jadwal WA*) yang sudah mempertimbangkan umur masak gabah sehingga risiko gabah rontok tetap rendah.
4. **BPP & Perguruan Tinggi Mitra (Unwir / IPB / Unpad):** Melaksanakan kalibrasi laboratorium musim pertama (batas plastis Atterberg dan uji tekan terkekang pada tanah Aluvial & Vertisol Indramayu) serta pendampingan uji 30 pasang petak acak.

---

## 5. Paragraf & Tabel Ringkas Siap Sisip ke Bab 2.4 Esai

> **Teks siap pakai (±140 kata, tetap menjaga batas maks. 10 halaman):**
>
> Sebagai simulasi kelayakan *ex-ante*, sistem ini dimodelkan pada skala satu unit layanan UPJA (100 ha per musim) di sentra padi **Kabupaten Indramayu** (luas panen 212.866 ha pada 2024; BPS Jawa Barat, 2025) yang didominasi tanah Aluvial–Inceptisol dan sebagian Vertisol pada jaringan irigasi teknis DI Rentang. Secara kelembagaan, pengeringan petak merah selama 7–10 hari dapat dijalankan melalui **Mitra Cai (P3A)** setempat, sedangkan kalibrasi batas plastis musim pertama menggandeng perguruan tinggi mitra. Dengan biaya awal Rp1.000.000 per unit (Rp10.000/ha pada musim pertama), produktivitas konservatif 6,0 ton GKP/ha, dan HPP GKP Rp6.500/kg (Bapanas, 2025), pencegahan kehilangan hasil sebesar **1% saja pada 30% petak basah** (jauh di bawah rentang dampak pemadatan 6–34%; Obour & Ugarte, 2021) sudah bernilai Rp11,7 juta per musim (*B/C ratio* > 10), bahkan tanpa menghitung penghematan biaya evakuasi *combine* yang terperosok. Simulasi peta frekuensi 10 × 10 m juga menunjukkan jalur tetap menekan luas terinjak *track* dari sekitar 70% menjadi 35%.
