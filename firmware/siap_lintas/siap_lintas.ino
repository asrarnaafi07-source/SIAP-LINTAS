/*
  SIAP LINTAS v2.0 — Firmware Penetrometer IoT "Tahan-Sawah"
  Papan   : ESP32 DevKit V1 (Arduino core for ESP32)
  Pustaka : "HX711" oleh Bogdan Necula, LittleFS (bawaan ESP32 core)

  Pembaruan v2.0 (hasil review arsitektur & ilmu tanah):
  1. Protokol BLE aman: MTU 128 byte + delimiter '\n' agar terbaca penuh oleh Web Bluetooth (siap-lintas.html).
  2. Buffer luring LittleFS (/queue.csv): jika koneksi BLE putus di sawah, data tetap tersimpan di flash
     ESP32 dan otomatis dikirim ulang (auto-flush) saat ponsel terhubung kembali.
  3. Sensor ultrasonik HC-SR04P: jeda antar-ping 60 ms (mencegah tabrakan gema) + auto-zero kedalaman
     saat tombol ditekan di permukaan pelat pijak.
  4. HX711 mode cepat 80 SPS (hubungkan pin RATE HX711 ke VCC 3,3 V) agar tidak tertinggal pada laju
     tekan 2 cm/detik + proteksi beban lebih (> 48 kgf) dengan alarm buzzer.
  5. Umpan balik lapangan tanpa menatap layar HP: LED RGB status instan (HIJAU/KUNING/MERAH) + buzzer
     pasif pemandu ritme tekan (~2 cm/detik) dan peringatan beban lebih.
  6. Ringkasan Dua Zona Anti-False-Green: menghitung CI rata-rata 0–15 cm (lapisan olah) DAN puncak
     CI 15–30 cm (integritas tapak bajak) lalu mengirim keduanya di baris SELESAI.

  Kalibrasi wajib sebelum pemakaian lapangan:
  - LOADCELL_FACTOR : gantung beban standar (mis. 5 kg), sesuaikan sampai kgf tepat.
  - MOIST_DRY / MOIST_WET : bacaan ADC probe kapasitif v1.2 di tanah kering oven & jenuh air.
  - THETA_SAT / THETA_PL  : kadar air jenuh dan batas plastis (Atterberg) tanah sawah setempat.
*/

#include <Arduino.h>
#include <LittleFS.h>
#include "HX711.h"
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>

// ---------- Pemetaan Pin ESP32 DevKit V1 ----------
const int PIN_HX_DT   = 16;
const int PIN_HX_SCK  = 4;    // Pastikan pin RATE pada modul HX711 terhubung ke 3,3 V (80 SPS)
const int PIN_TRIG    = 5;
const int PIN_ECHO    = 18;
const int PIN_MOIST   = 34;   // ADC1 (aman digunakan bersamaan dengan radio BLE)
const int PIN_BUTTON  = 27;   // Tombol ukur (INPUT_PULLUP)
const int PIN_BUZZER  = 25;   // Buzzer pasif (panduan laju 2 cm/s & alarm beban lebih)
const int PIN_LED_R   = 26;   // LED RGB common-cathode (status instan di terik sawah)
const int PIN_LED_G   = 32;
const int PIN_LED_B   = 33;

// ---------- Parameter Mekanis & Kalibrasi ----------
const float CONE_AREA_MM2   = 130.0;    // Kerucut 30 deg, diameter dasar 12,83 mm (ASABE S313)
const float LOADCELL_FACTOR = -21000.0; // [KALIBRASI] skala HX711 -> kgf
const int   MAX_DEPTH_CM    = 40;
const int   MOIST_DRY       = 3000;     // [KALIBRASI] ADC probe di tanah kering
const int   MOIST_WET       = 1300;     // [KALIBRASI] ADC probe di tanah jenuh
const float THETA_SAT_PCT   = 55.0;     // [KALIBRASI] kadar air jenuh (% vol.)
const float THETA_PL_PCT    = 44.0;     // [KALIBRASI] batas plastis (% vol.)
const float CI_TOP_CRIT     = 0.30;     // [KALIBRASI] batas lunak 0–15 cm (MPa)
const float CI_PAN_CRIT     = 0.80;     // [KALIBRASI] batas integritas puncak 15–30 cm (MPa)
const float MAX_SAFE_KGF    = 48.0;     // Batas aman sel beban tipe S 50 kg
const char* QUEUE_FILE      = "/queue.csv";

// ---------- BLE UART (Nordic UART Service) ----------
#define SERVICE_UUID "6E400001-B5A3-F393-E0A9-E50E24DCCA9E"
#define CHAR_TX_UUID "6E400003-B5A3-F393-E0A9-E50E24DCCA9E"
BLECharacteristic *txChar = nullptr;
bool bleConnected = false;
bool needFlush = false;

class ServerCallbacks : public BLEServerCallbacks {
  void onConnect(BLEServer *s) override {
    bleConnected = true;
    needFlush = true;
  }
  void onDisconnect(BLEServer *s) override {
    bleConnected = false;
    s->getAdvertising()->start();
  }
};

HX711 scale;
int pointNo = 0;
float distZeroCm = 62.0; // Diperbarui otomatis via auto-zero tiap kali tombol ditekan

// ---------- LED RGB & Buzzer ----------
void setRGB(bool r, bool g, bool b) {
  digitalWrite(PIN_LED_R, r ? HIGH : LOW);
  digitalWrite(PIN_LED_G, g ? HIGH : LOW);
  digitalWrite(PIN_LED_B, b ? HIGH : LOW);
}

void beep(int freqHz, int ms) {
  tone(PIN_BUZZER, freqHz, ms);
  delay(ms + 15);
  noTone(PIN_BUZZER);
}

// ---------- Penyimpanan Luring LittleFS & Kirim BLE ----------
void appendOffline(const String &line) {
  File f = LittleFS.open(QUEUE_FILE, FILE_APPEND);
  if (f) {
    f.println(line);
    f.close();
  }
}

void bleNotifyLine(const String &line) {
  String payload = line + "\n"; // Wajib akhiran '\n' untuk parser Web Bluetooth
  // Pecah per 60 byte agar aman meski negosiasi MTU kecil
  for (size_t i = 0; i < payload.length(); i += 60) {
    String chunk = payload.substring(i, min(payload.length(), i + 60));
    txChar->setValue(chunk.c_str());
    txChar->notify();
    delay(12);
  }
}

void sendRecord(const String &line) {
  Serial.println(line);
  if (bleConnected && txChar) {
    bleNotifyLine(line);
  } else {
    appendOffline(line); // Luring aman: tidak ada data hilang jika BLE terputus
  }
}

void flushOfflineQueue() {
  if (!bleConnected || !txChar || !LittleFS.exists(QUEUE_FILE)) return;
  File f = LittleFS.open(QUEUE_FILE, FILE_READ);
  if (!f) return;
  bleNotifyLine("#SYNC_MULAI");
  while (f.available()) {
    String line = f.readStringUntil('\n');
    line.trim();
    if (line.length() > 0 && bleConnected) bleNotifyLine(line);
  }
  f.close();
  if (bleConnected) {
    LittleFS.remove(QUEUE_FILE);
    bleNotifyLine("#SYNC_SELESAI");
  }
}

// ---------- Pembacaan Sensor Tahan-Sawah ----------
float readDistanceCmOnce() {
  digitalWrite(PIN_TRIG, LOW);  delayMicroseconds(2);
  digitalWrite(PIN_TRIG, HIGH); delayMicroseconds(10);
  digitalWrite(PIN_TRIG, LOW);
  unsigned long us = pulseIn(PIN_ECHO, HIGH, 25000UL);
  if (us == 0) return -1.0;
  return us * 0.0343 / 2.0;
}

float readDistanceMedianCm() {
  // Jeda 60 ms antar-ping agar pantulan gema dari pelat pijak benar-benar reda
  float a = readDistanceCmOnce(); delay(60);
  float b = readDistanceCmOnce(); delay(60);
  float c = readDistanceCmOnce();
  float m = max(min(a, b), min(max(a, b), c));
  return (m > 2.0 && m < 120.0) ? m : -1.0;
}

float readDepthCm() {
  float dNow = readDistanceCmOnce();
  if (dNow < 0) return -1.0;
  return distZeroCm - dNow;
}

float readMoistureIndexPct() {
  long sum = 0;
  for (int i = 0; i < 8; i++) sum += analogRead(PIN_MOIST);
  float raw = sum / 8.0;
  float pct = (MOIST_DRY - raw) * 100.0 / (MOIST_DRY - MOIST_WET);
  return constrain(pct, 0.0f, 100.0f);
}

float kgfToMPa(float kgf) {
  return (kgf * 9.80665) / CONE_AREA_MM2;
}

// ---------- Pengukuran 1 Titik Pola W (0–40 cm) ----------
void measurePoint() {
  pointNo++;
  setRGB(false, false, true); // Biru: kalibrasi nol & baca kadar air
  scale.tare(10);

  // Auto-zero jarak ke pelat pijak saat kerucut tepat menyentuh permukaan tanah
  float z0 = readDistanceMedianCm();
  if (z0 > 15.0 && z0 < 95.0) distZeroCm = z0;

  float moistIdx = readMoistureIndexPct();
  float thetaPct = (moistIdx / 100.0) * THETA_SAT_PCT;
  sendRecord("MULAI," + String(pointNo) + ",kadar_air_indeks," + String(moistIdx, 1) + ",z0_cm," + String(distZeroCm, 1));
  beep(1200, 120);

  int nextDepth = 0;
  float sumCiTop = 0.0;
  int cntTop = 0;
  float peakCiPan = 0.0;
  bool overloaded = false;

  unsigned long tStart = millis();
  unsigned long lastPaceBeep = tStart;
  unsigned long lastPingMs = 0;

  while (nextDepth <= MAX_DEPTH_CM && (millis() - tStart) < 60000UL) {
    // Panduan ritme tekan +/- 2 cm/detik (bunyi pendek tiap 0,5 detik = 1 cm)
    if (millis() - lastPaceBeep >= 500UL) {
      tone(PIN_BUZZER, 900, 25);
      lastPaceBeep = millis();
    }
    // Hormati jeda minimum 60 ms antar-ping HC-SR04P
    if (millis() - lastPingMs < 60UL) continue;
    lastPingMs = millis();

    float d = readDepthCm();
    if (d < 0) continue;

    if (d >= nextDepth) {
      float kgf = scale.get_units(2); // Cepat pada mode HX711 80 SPS (~25 ms)
      if (kgf > MAX_SAFE_KGF) {
        overloaded = true;
        sendRecord("PERINGATAN,beban_lebih,kedalaman," + String(nextDepth));
        setRGB(true, false, false);
        for (int k = 0; k < 3; k++) beep(2400, 180);
        break;
      }
      float ci = kgfToMPa(max(kgf, 0.0f));
      if (nextDepth <= 15) { sumCiTop += ci; cntTop++; }
      if (nextDepth >= 15 && nextDepth <= 30 && ci > peakCiPan) peakCiPan = ci;

      sendRecord(String(pointNo) + "," + String(nextDepth) + "," + String(ci, 3) + "," + String(moistIdx, 1));
      nextDepth++;
    }
  }

  float avgCiTop = cntTop > 0 ? (sumCiTop / cntTop) : 0.0;
  sendRecord("SELESAI," + String(pointNo) + ",ci15," + String(avgCiTop, 3) + ",ciPan," + String(peakCiPan, 3));

  // Status instan di pegangan (LED RGB) sesuai logika Dua Zona Anti-False-Green
  float r = thetaPct / THETA_PL_PCT;
  if (overloaded || r > 1.0 || avgCiTop < CI_TOP_CRIT || peakCiPan < CI_PAN_CRIT) {
    setRGB(true, false, false); // MERAH
    beep(600, 300);
  } else if (r >= 0.9) {
    setRGB(true, true, false);  // KUNING
    beep(1000, 120); beep(1000, 120);
  } else {
    setRGB(false, true, false); // HIJAU
    beep(1500, 100); beep(1900, 120);
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_TRIG, OUTPUT);
  pinMode(PIN_ECHO, INPUT);
  pinMode(PIN_BUTTON, INPUT_PULLUP);
  pinMode(PIN_BUZZER, OUTPUT);
  pinMode(PIN_LED_R, OUTPUT);
  pinMode(PIN_LED_G, OUTPUT);
  pinMode(PIN_LED_B, OUTPUT);
  analogReadResolution(12);

  LittleFS.begin(true);

  scale.begin(PIN_HX_DT, PIN_HX_SCK);
  scale.set_scale(LOADCELL_FACTOR);
  scale.tare(20);

  BLEDevice::init("SIAP-LINTAS-01");
  BLEDevice::setMTU(128);
  BLEServer *server = BLEDevice::createServer();
  server->setCallbacks(new ServerCallbacks());
  BLEService *svc = server->createService(SERVICE_UUID);
  txChar = svc->createCharacteristic(CHAR_TX_UUID, BLECharacteristic::PROPERTY_NOTIFY);
  txChar->addDescriptor(new BLE2902());
  svc->start();
  server->getAdvertising()->start();

  setRGB(false, true, false);
  beep(1400, 100);
  delay(300);
  setRGB(false, false, false);
  Serial.println("SIAP LINTAS v2.0 siap (LittleFS + BLE MTU 128 + Dua Zona). Tekan tombol untuk mengukur.");
}

void loop() {
  if (needFlush && bleConnected) {
    needFlush = false;
    delay(400);
    flushOfflineQueue();
  }
  if (digitalRead(PIN_BUTTON) == LOW) {
    delay(50);
    if (digitalRead(PIN_BUTTON) == LOW) {
      while (digitalRead(PIN_BUTTON) == LOW) delay(10);
      measurePoint();
    }
  }
}
