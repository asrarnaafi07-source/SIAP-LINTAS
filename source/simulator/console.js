// The console, a fixed 1600 x 900 layout over the canvas: the title, 01 the plot's status and the five rules of the
// design, 02 the sensor readings (sonar, load cell, CI, moisture, r) with the BLE log, 03 the CI profile chart,
// 04 the plot condition and the rain forecast, 05 views, 06 display modes, 07 the measurement bar with UKUR.
// update(s) redraws every live part from the frame's state; nothing here computes physics.
import {CAL, DEV, fmt, LAYERS, SCEN, SCEN_KEYS, STATUS} from './soil.js';

export const C = {ink: '#2a2521', mute: '#8f8373', faint: '#d9cdbb', line: '#e8dccb', panel: 'rgba(252,249,244,.94)', or: '#e3562a', blue: '#3c79a8'};
export const VIEWS = ['utama', 'kerucut', 'pegangan', 'penampang'];
export const VIEW_LABEL = {utama: 'UTAMA', kerucut: 'KERUCUT', pegangan: 'PEGANGAN', penampang: 'PENAMPANG'};
export const DISPLAY = ['label', 'casing', 'utuh', 'orbit'];
export const DISPLAY_LABEL = {label: 'LABEL', casing: 'BUKA CASING', utuh: 'TANAH UTUH', orbit: 'ORBIT'};
const PHASE = {
  idle: 'SIAP · TEKAN UKUR',
  A: 'PINDAH KE TITIK BERIKUTNYA',
  B: 'PELAT PIJAK DI PERMUKAAN · BACA KADAR AIR',
  S: 'AMBLES OLEH BERAT SENDIRI',
  K: 'TOMBOL GPIO27 · TARE · MULAI',
  C: 'MENEKAN 2 CM/S · 1 BARIS BLE PER CM',
  D: 'SELESAI · LED BERKEDIP 2×',
  E: 'CABUT KERUCUT',
  done: 'TITIK TERSIMPAN',
};

const CSS = `
#app{font-family:Inter,system-ui,sans-serif;color:${C.ink};-webkit-font-smoothing:antialiased;font-variant-numeric:tabular-nums}
.ui{position:absolute;inset:0;pointer-events:none}
.mo{font-family:'JetBrains Mono',ui-monospace,monospace}
.cp{position:absolute;background:${C.panel};border:1px solid ${C.line};border-radius:6px;box-shadow:0 2px 10px rgba(120,90,50,.07)}
.ph{position:absolute;display:flex;align-items:center;gap:9px;font:700 11px 'JetBrains Mono',monospace;letter-spacing:1.6px}
.ph i{display:block;width:3px;height:13px;background:${C.or}}
.pn{position:absolute;font:500 10px 'JetBrains Mono',monospace;color:${C.mute};letter-spacing:1px}
.sm{font:600 9.6px 'JetBrains Mono',monospace;letter-spacing:1.3px;color:${C.mute};text-transform:uppercase;white-space:nowrap}
.bt{position:absolute;height:24px;padding:0 8px;display:flex;align-items:center;justify-content:center;border:1px solid ${C.faint};border-radius:4px;background:#fffdf9;font:700 10px 'JetBrains Mono',monospace;letter-spacing:1.2px;color:${C.ink};white-space:nowrap;box-sizing:border-box}
.call{position:absolute;white-space:nowrap;background:rgba(252,249,244,.82);padding:2px 5px;border-radius:3px;margin:-2px -5px}
.call b{display:flex;align-items:center;gap:6px;font:700 10.4px 'JetBrains Mono',monospace;letter-spacing:1.1px;color:${C.ink}}
.call b i{display:block;width:6px;height:6px;background:${C.or}}
.call span{display:block;font:500 9px 'JetBrains Mono',monospace;letter-spacing:.8px;color:#6f6456;margin-top:2px}
.lay{position:absolute;white-space:nowrap;font:700 9.6px 'JetBrains Mono',monospace;letter-spacing:1.2px;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.35)}
.lay span{display:block;font:500 8.6px 'JetBrains Mono',monospace;letter-spacing:.6px;opacity:.9}
.cur{position:absolute;left:0;top:0;z-index:50;filter:drop-shadow(0 1px 2px rgba(0,0,0,.3))}
.ring{position:absolute;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:1.5px solid ${C.or};opacity:0;z-index:49}
.log div{height:13px;overflow:hidden}
`;
const el = (h) => {
  const d = document.createElement('div');
  d.innerHTML = h.trim();
  return d.firstElementChild;
};

export function createConsole(app) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const ui = el(`<div class="ui"></div>`);
  app.appendChild(ui);
  const add = (h) => {
    const n = el(h);
    ui.appendChild(n);
    return n;
  };
  const panel = (x, y, w, h, title, n) => {
    add(`<div class="cp" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></div>`);
    add(`<div class="ph" style="left:${x + 14}px;top:${y + 13}px"><i></i>${title}</div>`);
    add(`<div class="pn" style="right:${1600 - x - w + 14}px;top:${y + 15}px">${n}</div>`);
  };
  const btn = {};

  // ------------------------------------------------------------ header
  add(`<div style="position:absolute;left:0;top:0;width:1600px;height:92px;background:rgba(239,231,218,.94);border-bottom:1px solid ${C.line}"></div>`);
  add(`<div style="position:absolute;left:0;top:872px;width:1600px;height:28px;background:rgba(239,231,218,.94);border-top:1px solid ${C.line}"></div>`);
  add(`<div style="position:absolute;left:0;top:0;width:150px;height:92px;background:${C.or}"></div>`);
  add(`<svg style="position:absolute;left:44px;top:14px" width="62" height="66" viewBox="0 0 62 66"><g fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M12 8h38"/><path d="M31 8v44"/></g><path d="M27 52h8l-4 12z" fill="#fff"/><rect x="5" y="12" width="14" height="10" rx="2" fill="#fff"/><path d="M2 46h22" stroke="#fff" stroke-width="2.4" opacity=".7"/><path d="M38 46h22" stroke="#fff" stroke-width="2.4" opacity=".7"/></svg>`);
  add(`<div class="sm" style="position:absolute;left:174px;top:20px;letter-spacing:2.4px">PENETROMETER IoT · ESAI WSD 2026</div>`);
  add(`<div style="position:absolute;left:173px;top:35px;font-size:33px;font-weight:700;letter-spacing:-.6px;line-height:1">SIAP LINTAS <span style="color:${C.or};font-weight:400">/</span></div>`);
  add(`<div class="mo" style="position:absolute;left:174px;top:74px;font-size:11.4px;letter-spacing:1.8px;color:#6d6357">KAPAN SAWAH SIAP DILINTASI COMBINE HARVESTER</div>`);
  add(`<div class="sm" style="position:absolute;left:1010px;top:30px;line-height:16px;letter-spacing:1.8px;text-align:right;width:330px">KERUCUT 30° · 130 MM² · ASABE S313<br>SEL BEBAN 50 KG · HC-SR04P · KAPASITIF<br>ESP32 · BLE · BEKERJA LURING</div>`);
  add(`<div style="position:absolute;left:1360px;top:28px;width:1px;height:52px;background:${C.faint}"></div>`);
  add(`<div style="position:absolute;left:1378px;top:26px;color:${C.or};font-size:30px;font-weight:700;letter-spacing:-.6px;line-height:1">±Rp825rb</div>`);
  add(`<div class="sm" style="position:absolute;left:1380px;top:62px;letter-spacing:1.8px">BAHAN PER UNIT</div>`);

  // ------------------------------------------------------------ 01 status
  panel(24, 112, 292, 262, 'STATUS LINTAS', '01');
  const chip = add(`<div style="position:absolute;left:38px;top:146px;width:264px;height:62px;border-radius:5px"></div>`);
  const chipT = add(`<div style="position:absolute;left:52px;top:152px;font-size:27px;font-weight:800;letter-spacing:.5px;color:#fff"></div>`);
  const chipN = add(`<div class="mo" style="position:absolute;left:53px;top:186px;font-size:10px;font-weight:700;letter-spacing:1.4px;color:#fff"></div>`);
  const stN = add(`<div class="sm" style="position:absolute;left:38px;top:216px"></div>`);
  const stWhy = add(`<div class="mo" style="position:absolute;left:38px;top:230px;width:264px;font-size:9.6px;font-weight:700;letter-spacing:.8px;white-space:nowrap;overflow:hidden"></div>`);
  const RULES = [
    ['flood', 'TERGENANG / AMBLES > 5 CM', 'MERAH'],
    ['wet', 'r > 1,0', 'MERAH'],
    ['soft', 'CI 0–15 CM < 0,30 MPa', 'MERAH'],
    ['pan', 'PUNCAK CI 15–30 CM < 0,80 MPa', 'MERAH'],
    ['edge', '0,9 ≤ r ≤ 1,0', 'KUNING'],
    ['rain', 'HUJAN 24 J > 10 MM', '−1 TINGKAT'],
  ];
  const ruleEls = RULES.map(([k, name, out], i) => {
    const y = 252 + i * 20; // 6 rows must fit inside the 262 px panel
    add(`<div style="position:absolute;left:38px;top:${y - 5}px;width:264px;height:1px;background:${C.line}"></div>`);
    const dot = add(`<div style="position:absolute;left:38px;top:${y + 3}px;width:8px;height:8px;border-radius:50%"></div>`);
    const nm = add(`<div class="mo" style="position:absolute;left:54px;top:${y}px;font-size:9.6px;font-weight:600;letter-spacing:.5px">${name}</div>`);
    const val = add(`<div class="mo" style="position:absolute;right:${1600 - 302}px;top:${y}px;font-size:9.6px;font-weight:700"></div>`);
    return {k, out, dot, nm, val};
  });

  // ------------------------------------------------------------ 02 sensors
  panel(24, 388, 292, 352, 'PEMBACAAN SENSOR', '02');
  const ROWS = [
    ['KEDALAMAN', 'HC-SR04P'],
    ['GAYA TEKAN', 'SEL BEBAN + HX711'],
    ['TAHANAN PENETRASI', 'CI = GAYA ÷ 130 MM²'],
    ['KADAR AIR θ', 'PROBE KAPASITIF'],
    ['RASIO r = θ ÷ θ_PL', 'θ_PL 0,44'],
  ];
  const rows = ROWS.map(([n, src], i) => {
    const y = 424 + i * 43;
    add(`<div class="sm" style="position:absolute;left:38px;top:${y}px;color:${C.ink}">${n}</div>`);
    add(`<div class="sm" style="position:absolute;left:38px;top:${y + 26}px;font-size:8.6px;letter-spacing:.8px">${src}</div>`);
    const v = add(`<div class="mo" style="position:absolute;right:${1600 - 302}px;top:${y - 3}px;font-size:15px;font-weight:700"></div>`);
    add(`<div style="position:absolute;left:38px;top:${y + 17}px;width:264px;height:4px;background:#efe6d8;border-radius:2px"></div>`);
    const f = add(`<div style="position:absolute;left:38px;top:${y + 17}px;height:4px;background:${C.or};border-radius:2px"></div>`);
    const mk = add(`<div style="position:absolute;top:${y + 14}px;width:1.5px;height:10px;background:${C.ink};display:none"></div>`);
    const sub = add(`<div class="mo" style="position:absolute;right:${1600 - 302}px;top:${y + 26}px;font-size:8.8px;color:${C.mute};letter-spacing:.3px"></div>`);
    return {v, f, mk, sub};
  });
  add(`<div class="sm" style="position:absolute;left:38px;top:642px">BLE · UART NORDIC · CSV</div>`);
  const bleDot = add(`<div style="position:absolute;left:285px;top:643px;width:8px;height:8px;border-radius:50%;background:${C.blue}"></div>`);
  add(`<div style="position:absolute;left:38px;top:658px;width:264px;height:70px;border-radius:4px;background:#f3ece1"></div>`);
  const log = add(`<div class="mo log" style="position:absolute;left:46px;top:662px;width:250px;font-size:9.4px;color:#4f463c;letter-spacing:.2px"></div>`);

  // ------------------------------------------------------------ 03 CI profile
  panel(1284, 112, 292, 318, 'PROFIL CI', '03');
  const chart = add(`<svg style="position:absolute;left:1298px;top:146px" width="264" height="276"></svg>`);

  // ------------------------------------------------------------ 04 plot condition, 05 views, 06 display
  panel(1284, 444, 292, 126, 'KONDISI PETAK', '04');
  SCEN_KEYS.forEach((k, i) => {
    const x = 1298 + (i % 2) * 134;
    const y = 478 + Math.floor(i / 2) * 29;
    btn[k] = add(`<div class="bt" style="left:${x}px;top:${y}px;width:128px">${SCEN[k].label}</div>`);
  });
  btn.hujan = add(`<div class="bt" style="left:1298px;top:538px;width:128px">HUJAN &gt; 10 MM</div>`);
  const rainV = add(`<div class="mo" style="position:absolute;left:1434px;top:543px;font-size:9.6px;font-weight:600;color:#5f564b"></div>`);
  const btnGrid = (keys, labels, y) =>
    keys.forEach((k, i) => {
      btn[k] = add(`<div class="bt" style="left:${1298 + (i % 2) * 134}px;top:${y + Math.floor(i / 2) * 29}px;width:128px">${labels[k]}</div>`);
    });
  panel(1284, 584, 292, 98, 'TAMPILAN', '05');
  btnGrid(VIEWS, VIEW_LABEL, 618);
  panel(1284, 696, 292, 98, 'MODE', '06');
  btnGrid(DISPLAY, DISPLAY_LABEL, 730);

  // ------------------------------------------------------------ 07 the measurement
  panel(340, 762, 920, 104, 'PENGUKURAN', '07');
  btn.ukur = add(`<div class="bt" style="left:356px;top:796px;width:56px;height:56px;border-radius:50%;border:none;background:${C.or};color:#fff;font-size:11px;letter-spacing:1px">UKUR</div>`);
  const phase = add(`<div class="mo" style="position:absolute;left:432px;top:792px;font-size:10.4px;font-weight:700;letter-spacing:1.2px;color:${C.or}"></div>`);
  const BAR = {x: 432, w: 560, y: 820};
  add(`<div style="position:absolute;left:${BAR.x}px;top:${BAR.y}px;width:${BAR.w}px;height:4px;background:#efe6d8;border-radius:2px"></div>`);
  for (const z of [0, 15, 19.5, 28.8, 40]) {
    const x = BAR.x + (z / 40) * BAR.w;
    add(`<div style="position:absolute;left:${x}px;top:${BAR.y - 4}px;width:1px;height:12px;background:${C.faint}"></div>`);
    add(`<div class="sm" style="position:absolute;left:${x - 20}px;width:40px;text-align:center;top:${BAR.y + 12}px;font-size:8.6px;letter-spacing:.4px">${fmt(z, z % 1 ? 1 : 0)}</div>`);
  }
  const barF = add(`<div style="position:absolute;left:${BAR.x}px;top:${BAR.y}px;height:4px;background:${C.or};border-radius:2px"></div>`);
  const barK = add(`<div style="position:absolute;top:${BAR.y - 6}px;width:16px;height:16px;margin-left:-8px;border-radius:50%;background:#fff;border:2px solid ${C.or};box-sizing:border-box"></div>`);
  const tTool = add(`<div class="mo" style="position:absolute;right:${1600 - BAR.x - BAR.w}px;top:792px;font-size:9.6px;color:${C.mute};letter-spacing:.6px"></div>`);
  add(`<div class="sm" style="position:absolute;left:432px;top:846px;font-size:8.6px">KEDALAMAN CM · LAPISAN OLAH | PERALIHAN | TAPAK BAJAK | BAWAH</div>`);
  add(`<div class="sm" style="position:absolute;left:1014px;top:792px">TITIK (POLA W)</div>`);
  const dots = [0, 1, 2, 3, 4].map((i) => add(`<div class="mo" style="position:absolute;left:${1014 + i * 22}px;top:810px;width:18px;height:18px;border-radius:50%;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:700">${i + 1}</div>`));
  add(`<div class="sm" style="position:absolute;left:1136px;top:792px">KECEPATAN</div>`);
  const SP = {x: 1138, w: 80, y: 822};
  add(`<div style="position:absolute;left:${SP.x}px;top:${SP.y}px;width:${SP.w}px;height:3px;background:#efe6d8;border-radius:2px"></div>`);
  const spF = add(`<div style="position:absolute;left:${SP.x}px;top:${SP.y}px;height:3px;background:${C.or};border-radius:2px"></div>`);
  const spK = add(`<div style="position:absolute;top:${SP.y - 6}px;width:15px;height:15px;margin-left:-7.5px;border-radius:50%;background:#fff;border:2px solid ${C.or};box-sizing:border-box"></div>`);
  const spV = add(`<div class="mo" style="position:absolute;left:1222px;top:816px;font-size:10px;font-weight:700"></div>`);

  // ------------------------------------------------------------ footer
  add(`<div class="sm" style="position:absolute;left:24px;top:880px;letter-spacing:1.6px">MODEL PROSEDURAL · ANGKA ALAT DARI DESAIN SISTEM &amp; FIRMWARE · NILAI CI TANAH = ASUMSI KERJA, WAJIB DIKALIBRASI</div>`);
  add(`<div class="sm" style="position:absolute;right:24px;top:880px;letter-spacing:1.6px">PENAMPANG MELALUI SUMBU BATANG <span style="color:${C.or}">//////</span></div>`);

  // ------------------------------------------------------------ overlays
  const ovSvg = add(`<svg style="position:absolute;inset:0;overflow:visible" width="1600" height="900"></svg>`);
  const ovDiv = add(`<div style="position:absolute;inset:0"></div>`);
  const ring = add(`<div class="ring"></div>`);
  const cur = add(`<div class="cur"><svg width="22" height="22" viewBox="0 0 34 34"><path d="M4 3 L30 13.5 L17.5 17.5 L13.5 30 Z" fill="#111" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></svg></div>`);
  const centre = (n) => {
    const r = n.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  const spots = Object.fromEntries(Object.entries(btn).map(([k, n]) => [k, centre(n)]));
  const pointer = (c) => {
    cur.style.display = c.x < 0 ? 'none' : 'block';
    cur.style.transform = `translate(${(c.x - 3).toFixed(2)}px, ${(c.y - 2).toFixed(2)}px) scale(${c.press ? 0.88 : 1})`;
    ring.style.left = `${c.ringX}px`;
    ring.style.top = `${c.ringY}px`;
    ring.style.opacity = String(c.ring * 0.85);
    ring.style.transform = `scale(${(0.35 + 0.9 * (1 - c.ring)).toFixed(3)})`;
  };

  const onBtn = (k, on) => {
    btn[k].style.background = on ? C.or : '#fffdf9';
    btn[k].style.color = on ? '#fff' : C.ink;
    btn[k].style.borderColor = on ? C.or : C.faint;
  };
  const bar = (r, k, mk) => {
    r.f.style.width = `${(Math.max(0, Math.min(1, k)) * 264).toFixed(1)}px`;
    if (mk === undefined) r.mk.style.display = 'none';
    else {
      r.mk.style.display = 'block';
      r.mk.style.left = `${(38 + mk * 264).toFixed(1)}px`;
    }
  };

  // the chart frame: x 0..4 MPa, y 0..40 cm
  const CH = {x0: 30, x1: 254, y0: 16, y1: 236};
  const cx = (ci) => CH.x0 + (Math.min(4, ci) / 4) * (CH.x1 - CH.x0);
  const cy = (z) => CH.y0 + (z / 40) * (CH.y1 - CH.y0);
  let chartBase = '';
  {
    const bands = ['#efe3d1', '#e7d8c3', '#dccab2', '#f1e7d8'];
    LAYERS.forEach((L, i) => {
      chartBase += `<rect x="${CH.x0}" y="${cy(L.z0)}" width="${CH.x1 - CH.x0}" height="${cy(Math.min(40, L.z1)) - cy(L.z0)}" fill="${bands[i]}"/>`;
    });
    chartBase += `<text x="${CH.x1 - 4}" y="${cy(25.6)}" text-anchor="end" font-size="8.4" font-family="JetBrains Mono" font-weight="700" letter-spacing="1" fill="#8a7355">TAPAK BAJAK</text>`;
    chartBase += `<text x="${CH.x1 - 4}" y="${cy(8)}" text-anchor="end" font-size="8.4" font-family="JetBrains Mono" font-weight="700" letter-spacing="1" fill="#a08a6c">LAPISAN OLAH</text>`;
    for (let m = 0; m <= 4; m++) {
      chartBase += `<line x1="${cx(m)}" x2="${cx(m)}" y1="${CH.y0}" y2="${CH.y1}" stroke="#fff" stroke-width="1" opacity=".7"/>`;
      chartBase += `<text x="${cx(m)}" y="${CH.y1 + 13}" text-anchor="middle" font-size="9" font-family="JetBrains Mono" fill="${C.mute}">${m}</text>`;
    }
    for (let z = 0; z <= 40; z += 10) chartBase += `<text x="${CH.x0 - 6}" y="${cy(z) + 3}" text-anchor="end" font-size="9" font-family="JetBrains Mono" fill="${C.mute}">${z}</text>`;
    // CI critical over 0–15 cm, the load cell's safe limit
    chartBase += `<line x1="${cx(CAL.ciCrit)}" x2="${cx(CAL.ciCrit)}" y1="${cy(0)}" y2="${cy(15)}" stroke="#d4402b" stroke-width="1.2" stroke-dasharray="3 2"/>`;
    chartBase += `<text x="${cx(CAL.ciCrit) + 4}" y="${cy(13.8)}" font-size="8.2" font-family="JetBrains Mono" font-weight="700" fill="#d4402b">CI kritis 0,3</text>`;
    const lim = (DEV.cellSafe * DEV.g) / DEV.coneA;
    chartBase += `<line x1="${cx(lim)}" x2="${cx(lim)}" y1="${CH.y0}" y2="${CH.y1}" stroke="${C.ink}" stroke-width="1" stroke-dasharray="2 3" opacity=".5"/>`;
    chartBase += `<text x="${cx(lim) - 3}" y="${CH.y1 - 5}" text-anchor="end" font-size="8.2" font-family="JetBrains Mono" fill="${C.ink}" opacity=".7">batas 48 kgf</text>`;
    chartBase += `<line x1="${CH.x0}" x2="${CH.x1}" y1="${CH.y0}" y2="${CH.y0}" stroke="${C.ink}" stroke-width="1"/><line x1="${CH.x0}" x2="${CH.x0}" y1="${CH.y0}" y2="${CH.y1}" stroke="${C.ink}" stroke-width="1"/>`;
    chartBase += `<text x="${CH.x0}" y="${CH.y1 + 30}" font-size="8.6" font-family="JetBrains Mono" letter-spacing=".4" fill="${C.mute}">CI MPa → · cm ↓</text>`;
  }
  const path = (ci, upto) => {
    let p = '';
    for (let z = 0; z <= Math.min(40, upto); z++) if (ci[z] !== undefined) p += `${p ? 'L' : 'M'}${cx(ci[z]).toFixed(1)} ${cy(z).toFixed(1)}`;
    return p;
  };

  return {
    spots,
    btn,
    root: ui,
    BAR,
    SP,
    update(s) {
      // 01 status
      const st = s.status;
      const S = STATUS[st.key];
      chip.style.background = S.col;
      chipT.textContent = S.label;
      chipN.textContent = S.note;
      chipT.style.color = chipN.style.color = st.key === 'kuning' ? '#3a2c06' : '#fff';
      stN.textContent = st.flood ? (st.n ? `${st.n}/5 TITIK · GENANGAN SUDAH CUKUP` : 'PENGAMATAN LANGSUNG · TANPA UKUR') :`${st.n}/5 TITIK · ${st.final ? 'STATUS FINAL (≥ 3 TITIK)' : st.n ? 'SEMENTARA, PERLU ≥ 3 TITIK' : 'RATA-RATA 3–5 TITIK'}`;
      stWhy.textContent = st.why;
      stWhy.style.color = st.key === 'none' ? C.mute : S.col === STATUS.kuning.col ? '#a87a06' : S.col;
      const vals = {
        flood: st.flood ? (st.n ? `YA · ${fmt(st.sink, 0)} cm` : 'YA') : st.n ? `${fmt(st.sink, 0)} cm` : '—',
        wet: st.r === null ? '—' : fmt(st.r, 2),
        soft: st.ci15 === null ? '—' : `${fmt(st.ci15, 2)} MPa`,
        pan: st.ciPan === null ? '—' : `${fmt(st.ciPan, 2)} MPa`,
        edge: st.r === null ? '—' : fmt(st.r, 2),
        rain: `${st.rain} mm`,
      };
      // the rule that decided: the first one that fires, in the design's order
      const decided = st.rules.flood ? 'flood' : st.rules.wet ? 'wet' : st.rules.soft ? 'soft' : st.rules.pan ? 'pan' : st.rules.edge ? 'edge' : null;
      for (const r of ruleEls) {
        const on = st.rules[r.k] && (r.k === 'rain' ? st.base !== 'none' : true);
        const lead = r.k === decided || (r.k === 'rain' && on);
        r.dot.style.background = on ? (r.out === 'KUNING' ? STATUS.kuning.col : r.k === 'rain' ? C.blue : STATUS.merah.col) : '#e4d9c8';
        r.nm.style.color = lead ? C.ink : on ? '#6f6456' : '#a3978a';
        r.val.textContent = vals[r.k];
        r.val.style.color = on ? C.ink : '#a3978a';
      }
      // 02 sensors
      const m = s.mech;
      const p = s.point;
      bar(rows[0], m.d / 40);
      rows[0].v.textContent = `${fmt(m.d, 1)} cm`;
      rows[0].sub.textContent = `jarak ${fmt(m.sonar.cm, 1)} cm · echo ${m.sonar.us} µs`;
      bar(rows[1], m.kgf / DEV.cellMax, DEV.cellSafe / DEV.cellMax);
      rows[1].v.textContent = `${fmt(m.kgf, 1)} kgf`;
      rows[1].sub.textContent = `${fmt(m.kgf * DEV.g, 0)} N · HX711 ${m.raw.toLocaleString('id-ID')}`;
      bar(rows[2], m.ci / 4, CAL.ciCrit / 4);
      rows[2].v.textContent = `${fmt(m.ci, 2)} MPa`;
      rows[2].sub.textContent = m.pushing ? `lapisan: ${LAYERS.find((L) => m.d < L.z1)?.name.toLowerCase()}` : '';
      bar(rows[3], p && s.moistRead ? p.theta / 0.6 : 0, CAL.thetaPL / 0.6);
      rows[3].v.textContent = p && s.moistRead ? fmt(p.theta, 3) : '—';
      rows[3].sub.textContent = p && s.moistRead ? `ADC ${p.adc} · indeks ${fmt(p.idx, 0)}%` : 'belum dibaca';
      bar(rows[4], p && s.moistRead ? p.r / 1.4 : 0, 1 / 1.4);
      rows[4].v.textContent = p && s.moistRead ? fmt(p.r, 2) : '—';
      rows[4].v.style.color = p && s.moistRead ? (p.r > 1 ? STATUS.merah.col : p.r >= 0.9 ? '#b07d00' : STATUS.hijau.col) : C.ink;
      rows[4].sub.textContent = '0,9 kuning · 1,0 merah';
      log.innerHTML = s.log.slice(-5).map((l) => `<div>${l}</div>`).join('');
      bleDot.style.opacity = s.bleBlink ? '1' : '.35';
      // 03 chart: earlier points faint, the current one in the accent, the mean of finished points dashed
      {
        let h = chartBase;
        for (const q of s.pts) h += `<path d="${path(q.ci, 40)}" fill="none" stroke="#9b8f80" stroke-width="1.1" opacity=".55"/>`;
        if (s.pts.length > 1) {
          const mean = Array.from({length: 41}, (_, z) => s.pts.reduce((a, q) => a + q.ci[z], 0) / s.pts.length);
          h += `<path d="${path(mean, 40)}" fill="none" stroke="${C.ink}" stroke-width="1.4" stroke-dasharray="4 2"/>`;
        }
        if (s.curCi && s.curCi.length) {
          h += `<path d="${path(s.curCi, 40)}" fill="none" stroke="${C.or}" stroke-width="2.2" stroke-linejoin="round"/>`;
          if (m.pushing) h += `<circle cx="${cx(m.ci).toFixed(1)}" cy="${cy(m.d).toFixed(1)}" r="3.6" fill="${C.or}"/>`;
        }
        h += `<g font-family="JetBrains Mono" font-size="8.4"><line x1="150" x2="164" stroke-linecap="round" y1="${CH.y1 + 26}" y2="${CH.y1 + 26}" stroke="${C.or}" stroke-width="2.2"/><text x="168" y="${CH.y1 + 29}" fill="${C.ink}">titik ini</text><line x1="222" x2="236" y1="${CH.y1 + 26}" y2="${CH.y1 + 26}" stroke="${C.ink}" stroke-dasharray="4 2"/><text x="240" y="${CH.y1 + 29}" fill="${C.ink}">rata</text></g>`;
        chart.innerHTML = h;
      }
      // 04–06
      for (const k of SCEN_KEYS) onBtn(k, s.scen === k);
      onBtn('hujan', s.rainOn);
      rainV.textContent = `BMKG 24 J: ${s.status.rain} mm`;
      for (const k of VIEWS) onBtn(k, s.view === k);
      for (const k of DISPLAY) onBtn(k, !!s.display[k]);
      // 07
      btn.ukur.style.opacity = s.busy ? '.55' : '1';
      btn.ukur.textContent = s.paused ? '▶' : s.pts.length >= 5 && !s.busy ? 'ULANG' : 'UKUR';
      phase.textContent = s.paused ? 'JEDA · SPASI UNTUK LANJUT' : PHASE[m.phase] ?? '';
      const k = m.d / 40;
      barF.style.width = `${(k * BAR.w).toFixed(1)}px`;
      barK.style.left = `${(BAR.x + k * BAR.w).toFixed(1)}px`;
      tTool.textContent = `waktu tekan ${fmt(m.pushT, 1)} / ${fmt((40 - (p?.sink ?? 0)) / DEV.rate, 0)} s`;
      dots.forEach((d, i) => {
        const done = i < s.pts.length;
        const curr = s.busy && i === s.pts.length;
        d.style.background = done ? C.ink : '#fffdf9';
        d.style.color = done ? '#fff' : curr ? C.or : C.mute;
        d.style.border = `1.5px solid ${curr ? C.or : done ? C.ink : C.faint}`;
      });
      spF.style.width = `${(s.speedK * SP.w).toFixed(1)}px`;
      spK.style.left = `${(SP.x + s.speedK * SP.w).toFixed(1)}px`;
      spV.textContent = `${s.speed.toFixed(0)}×`;
      // overlays: callouts with leaders, layer names on the cut, the sonar distance, the depth tag at the tip
      let sv = '';
      let dv = '';
      for (const c of s.callouts) {
        if (c.o < 0.02 || !c.at) continue;
        const [ax, ay] = c.at;
        const [lx, ly] = c.label;
        const right = lx > ax;
        const ex = right ? lx - 6 : lx + c.w + 6;
        sv += `<polyline points="${ax.toFixed(1)},${ay.toFixed(1)} ${ex.toFixed(1)},${(ly + 7).toFixed(1)}" fill="none" stroke="${C.or}" stroke-width="1" opacity="${c.o.toFixed(2)}"/><circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="2.6" fill="${C.or}" opacity="${c.o.toFixed(2)}"/>`;
        dv += `<div class="call" style="left:${lx.toFixed(1)}px;top:${(ly - 1).toFixed(1)}px;opacity:${c.o.toFixed(2)};${right ? '' : `width:${c.w}px;text-align:right`}"><b style="${right ? '' : 'justify-content:flex-end'}"><i></i>${c.name}</b><span>${c.sub}</span></div>`;
      }
      for (const L of s.layers) {
        if (!L.at || L.o < 0.02) continue;
        dv += `<div class="lay" style="left:${(L.at[0] - 6).toFixed(1)}px;top:${(L.at[1] - 11).toFixed(1)}px;transform:translateX(-100%);text-align:right;opacity:${L.o.toFixed(2)}">${L.name}<span>${L.sub}</span></div>`;
      }
      if (s.dim && s.dim.a && s.dim.b && s.dim.o > 0.02) {
        const [x0, y0] = s.dim.a;
        const [, y1] = s.dim.b;
        const x = x0 + 26;
        sv += `<g opacity="${s.dim.o.toFixed(2)}" stroke="${C.blue}" stroke-width="1"><line x1="${x}" x2="${x}" y1="${y0}" y2="${y1}"/><line x1="${x - 4}" x2="${x + 4}" y1="${y0}" y2="${y0}"/><line x1="${x - 4}" x2="${x + 4}" y1="${y1}" y2="${y1}"/></g>`;
        dv += `<div class="mo" style="position:absolute;left:${x + 7}px;top:${((y0 + y1) / 2 - 8).toFixed(1)}px;font-size:10.4px;font-weight:700;color:${C.blue};opacity:${s.dim.o.toFixed(2)};background:rgba(252,249,244,.85);padding:1px 4px;border-radius:3px">${fmt(m.sonar.cm, 1)} cm</div>`;
      }
      if (s.tipTag && s.tipTag.at && m.d > 0.3) {
        const [x, y] = s.tipTag.at;
        dv += `<div class="mo" style="position:absolute;left:${(x - 18).toFixed(1)}px;top:${(y - 9).toFixed(1)}px;transform:translateX(-100%);font-size:11px;font-weight:700;color:#fff;background:${C.or};padding:2px 6px;border-radius:3px;white-space:nowrap;opacity:${s.tipTag.o.toFixed(2)}">${fmt(m.d, 1)} cm · ${fmt(m.ci, 2)} MPa</div>`;
        sv += `<line x1="${(x - 18).toFixed(1)}" x2="${(x - 6).toFixed(1)}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${C.or}" stroke-width="1.2" opacity="${s.tipTag.o.toFixed(2)}"/>`;
      }
      ovSvg.innerHTML = sv;
      ovDiv.innerHTML = dv;
      pointer(s.cursor);
    },
  };
}
