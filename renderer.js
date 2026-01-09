// =====================
// Global: Window controls
// =====================
window.addEventListener('DOMContentLoaded', () => {
  document.getElementById('btn-min')?.addEventListener('click', () => window.win.minimize());
  document.getElementById('btn-close')?.addEventListener('click', () => window.win.close());
});

// =====================
// GLOBAL HELPERS: History persistence (dipakai Timer & Report)
// =====================
function fdLoadHistory() {
  try { return JSON.parse(localStorage.getItem('fd:history') || '[]'); }
  catch { return []; }
}
function fdSaveHistory(list) {
  localStorage.setItem('fd:history', JSON.stringify(list));
}
function fdAddHistory(entry) {
  const list = fdLoadHistory();
  list.push(entry);
  fdSaveHistory(list);
}

// =====================
// home > select
// =====================
window.addEventListener('DOMContentLoaded', () => {
  document.getElementById('action-start')?.addEventListener('click', (e) => {
    e.preventDefault();
    window.location.href = 'select.html';
  });
});

// =====================
// select > home
// =====================
window.addEventListener('DOMContentLoaded', () => {
  document.getElementById('action-back')?.addEventListener('click', (e) => {
    e.preventDefault();
    window.location.href = 'home.html';
  });
});

// =====================
// SELECT: tabs & deep-link from finish
// =====================
window.addEventListener('DOMContentLoaded', () => {
  const selectTimer = document.querySelector('.select-timer');
  if (!selectTimer) return;

  const timeEl = selectTimer.querySelector('.time');
  const tabs = selectTimer.querySelectorAll('.tab');

  const setMMSS = (m) => String(m).padStart(2,'0') + ':00';

  // klik manual
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => { t.classList.remove('is-active'); t.setAttribute('aria-selected','false'); });
      tab.classList.add('is-active');
      tab.setAttribute('aria-selected','true');

      const mins = Number(tab.dataset.min);
      if (!Number.isNaN(mins) && timeEl) {
        timeEl.textContent = setMMSS(mins);
      }
    });
  });

  // aktifkan tab dari finish/rest-complete (tanpa .click())
  const next = sessionStorage.getItem('fd:nextTab'); // 'pomo' | 'short' | 'long'
  if (next) {
    let targetMin = 25;
    if (next === 'short') targetMin = 5;
    if (next === 'long')  targetMin = 15;

    const target = Array.from(tabs).find(t => Number(t.dataset.min) === targetMin);
    if (target) {
      tabs.forEach(t => { t.classList.remove('is-active'); t.setAttribute('aria-selected','false'); });
      target.classList.add('is-active');
      target.setAttribute('aria-selected','true');
      if (timeEl) timeEl.textContent = setMMSS(targetMin);
    }
    sessionStorage.removeItem('fd:nextTab');
  }
});

// =====================
// timer > select (Back)
// =====================
window.addEventListener('DOMContentLoaded', () => {
  document.getElementById('action-back-timer')?.addEventListener('click', (e) => {
    e.preventDefault();
    window.location.href = 'select.html';
  });
});

// =====================
// SELECT: simpan pilihan & ke timer
// =====================
window.addEventListener('DOMContentLoaded', () => {
  const selectTimer = document.querySelector('.select-timer');
  if (selectTimer) {
    const timeEl = selectTimer.querySelector('.time');
    const tabs = selectTimer.querySelectorAll('.tab');
    let currentMin = 25; // default

    const toMMSS = (m) => String(m).padStart(2,'0') + ':00';

    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        tabs.forEach(t => { t.classList.remove('is-active'); t.setAttribute('aria-selected','false'); });
        tab.classList.add('is-active');
        tab.setAttribute('aria-selected','true');

        currentMin = Number(tab.dataset.min || '25');
        if (timeEl) timeEl.textContent = toMMSS(currentMin);
      });
    });

    // Start → simpan & pindah
    const startBtn = document.getElementById('action-start-timer');
    if (startBtn) {
      startBtn.addEventListener('click', (e) => {
        e.preventDefault();

        const activeTab = selectTimer.querySelector('.tab.is-active');
        const mins = Number(activeTab?.dataset.min || '25');
        sessionStorage.setItem('fd:selectedMins', String(mins));

        // tebak mode dari menit
        const mode = (mins === 5) ? 'short' : (mins === 15) ? 'long' : 'pomo';
        sessionStorage.setItem('fd:selectedMode', mode);

        window.location.href = 'timer.html';
      });
    }
  }

  // tampilkan angka awal di timer (kalau ada elemen .timer di halaman ini—aman diabaikan jika tidak ada)
  const timerBox = document.querySelector('.timer');
  if (timerBox) {
    const mins = Number(sessionStorage.getItem('fd:selectedMins') || '25');
    timerBox.textContent = String(mins).padStart(2,'0') + ':00';
  }
});

// =====================
// TIMER PAGE: logika timer + simpan history + redirect
// =====================
window.addEventListener('DOMContentLoaded', () => {
  const timerEl = document.querySelector('.timer');
  const barEl = document.querySelector('.progress-bar');
  const btnPause = document.getElementById('action-pause-timer');
  const btnReset = document.getElementById('action-reset-timer');

  if (!(timerEl && barEl)) return;

  const mins = Number(sessionStorage.getItem('fd:selectedMins') || '25');
  const totalMs = Math.max(1, mins) * 1 * 1000; // testing: 1 detik per "menit"

  const cap = parseFloat(getComputedStyle(barEl).getPropertyValue('--marker-cap')) || 100;

  let rafId = 0;
  let endTs = 0;
  let remaining = totalMs;
  let running = false;
  let paused = false;
  let navigated = false;

  const fmt = (ms) => {
    const s = Math.max(0, Math.ceil(ms / 1000));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  const render = () => {
    const pct       = Math.min(100, ((totalMs - remaining) / totalMs) * 100);
    const pctVisual = Math.min(cap, pct * (cap / 100));

    timerEl.textContent = fmt(remaining);
    barEl.style.setProperty('--progress', pct.toFixed(4));
    barEl.style.setProperty('--progress-visual', pctVisual.toFixed(4));
    barEl.style.setProperty('--progress-marker', pctVisual.toFixed(4));
  };

  const tick = (now) => {
    remaining = Math.max(0, endTs - now);
    render();

    if (remaining > 0) {
      rafId = requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(rafId);
      barEl.style.setProperty('--progress', '100');
      barEl.style.setProperty('--progress-visual', String(cap));
      barEl.style.setProperty('--progress-marker', String(cap));

      // ===== SIMPAN DATA SELESAI =====
      // ===== SIMPAN DATA SELESAI (untuk UI) =====
      sessionStorage.setItem('fd:lastCompletedMins', String(mins));

      const mode = sessionStorage.getItem('fd:selectedMode') ||
                  ((mins === 5) ? 'short' : (mins === 15) ? 'long' : 'pomo');

      // ===== HANYA simpan ke history kalau Pomodoro =====
      if (mode === 'pomo') {
        const FISH = [
          'Gupzilla','Wavepop','Moony','Spicyfin','Starbro','Polkadotty',
          'Jellybibi','Eggy Puff','Bunfish','TwinTuna','Peppy Puff','Spikeball'
        ];

        // pakai lastFishName kalau ada (biar refresh gak ganti), kalau belum ada pilih acak
        const fishName = sessionStorage.getItem('fd:lastFishName') ||
                        FISH[Math.floor(Math.random() * FISH.length)];
        sessionStorage.setItem('fd:lastFishName', fishName);

        fdAddHistory({
          mins,                 // menit selesai
          mode: 'pomo',         // tandai sebagai pomodoro
          fishName,             // nama ikan
          completedAt: new Date().toISOString()
        });
      }

      // ===== Redirect sesuai mode =====
      const target = (mode === 'pomo') ? 'finish.html' : 'rest-complete.html';
      if (!navigated) {
        navigated = true;
        setTimeout(() => { window.location.href = target; }, 0);
      }
    }
  };

  function startOrResume() {
    cancelAnimationFrame(rafId);
    endTs = performance.now() + remaining;
    running = true;
    paused = false;
    rafId = requestAnimationFrame(tick);
  }
  function pause()  { if (!running || paused) return; cancelAnimationFrame(rafId); running = false; paused = true; render(); }
  function reset()  { cancelAnimationFrame(rafId); running = false; paused = false; remaining = totalMs; render(); }

  // init
  remaining = totalMs;
  render();
  startOrResume();

  btnPause?.addEventListener('click', () => {
    if (running && !paused) { pause();  btnPause.textContent = 'Resume'; }
    else                   { startOrResume(); btnPause.textContent = 'Pause'; }
  });
  btnReset?.addEventListener('click', () => { reset(); btnPause.textContent = 'Start'; });

  window.addEventListener('beforeunload', () => cancelAnimationFrame(rafId));
});

// =====================
// FINISH PAGE: isi reward-info untuk Pomodoro saja
// =====================
window.addEventListener('DOMContentLoaded', () => {
  const rewardEl = document.querySelector('.reward-info');
  if (!rewardEl) return;

  const mode =
    sessionStorage.getItem('fd:selectedMode') ||
    ((Number(sessionStorage.getItem('fd:selectedMins')) === 5) ? 'short'
     : (Number(sessionStorage.getItem('fd:selectedMins')) === 15) ? 'long'
     : 'pomo');

  if (mode !== 'pomo') return; // biarkan teks "Break’s done!" di rest-complete.html

  const mins =
    Number(sessionStorage.getItem('fd:lastCompletedMins')) ||
    Number(sessionStorage.getItem('fd:selectedMins')) ||
    25;

  const FISH = [
    'Gupzilla','Wavepop','Moony','Spicyfin','Starbro','Polkadotty',
    'Jellybibi','Eggy Puff','Bunfish','TwinTuna','Peppy Puff','Spikeball', 'Bubblo', 'Finster'
  ];

  let name = sessionStorage.getItem('fd:lastFishName');
  if (!name) {
    name = FISH[Math.floor(Math.random() * FISH.length)];
    sessionStorage.setItem('fd:lastFishName', name);
  }

  const article = /^[aeiou]/i.test(name) ? 'an' : 'a';
  rewardEl.textContent = `Nice work! ${mins} min of focus got you ${article} ${name}.`;
});

// =====================
// FINISH -> SELECT (pilih tab)
// =====================
window.addEventListener('DOMContentLoaded', () => {
  const skipBtn  = document.getElementById('action-skip-break');   // Pomodoro selanjutnya
  const breakBtn = document.getElementById('action-start-break');  // Short Break

  skipBtn?.addEventListener('click', (e) => {
    e.preventDefault();
    sessionStorage.setItem('fd:nextTab', 'pomo');
    window.location.href = 'select.html';
  });

  breakBtn?.addEventListener('click', (e) => {
    e.preventDefault();
    sessionStorage.setItem('fd:nextTab', 'short');
    window.location.href = 'select.html';
  });
});

// =====================
// my-catches: tabs + zones per panel (Fish Tank = empty state)
// =====================
window.addEventListener('DOMContentLoaded', () => {
  const menu = document.querySelector('.select-menu');
  if (!menu) return;

  const tabs   = menu.querySelectorAll('.tabs .tab');
  const panels = menu.querySelectorAll('.panel .panel-view');

  // Tab -> Panel alias (label bisa "fish-tank", panel tetap "aquarium")
  const TAB_TO_PANEL = {
    'fish-tank': 'aquarium'
  };

  const normalize = (key) => TAB_TO_PANEL[key] || key;

  function activate(rawKey){
    const key = normalize(rawKey);

    // pastikan key valid; kalau tidak, fallback ke panel pertama
    const available = new Set([...panels].map(p => p.dataset.panel));
    const finalKey = available.has(key) ? key : panels[0]?.dataset.panel;

    // tab aktif (bandingkan setelah dinormalisasi)
    tabs.forEach(t => {
      const isActive = normalize(t.dataset.tab) === finalKey;
      t.classList.toggle('is-active', isActive);
      t.setAttribute('aria-selected', String(isActive));
    });

    // tampilkan panel yang cocok
    panels.forEach(p => {
      p.hidden = p.dataset.panel !== finalKey;
    });
  }

  // click handler
  tabs.forEach(t => t.addEventListener('click', () => activate(t.dataset.tab)));

  // initial tab (default ke 'report' jika tidak ada)
  activate(menu.querySelector('.tab.is-active')?.dataset.tab || 'report');

  // ----- Zones per panel -----
  // Fish Tank tidak punya zones → set [] agar auto nonaktif
  const ZONES = {
    catch:   ['Pond', 'River', 'Sea'],
    report:  ['This Week', 'Last Week', 'This Month'],
    aquarium: [] // ← tidak ada zones untuk Fish Tank
  };

  function wireZones(panelEl, list){
    const left  = panelEl.querySelector('.zone-arrow.left');
    const right = panelEl.querySelector('.zone-arrow.right');
    const label = panelEl.querySelector('.zone-label');

    // jika panel tidak pakai zones, sembunyikan bar-nya bila ada
    if (!list.length) {
      const bar = panelEl.querySelector('.zones, .zone-bar');
      if (bar) bar.hidden = true;
      return;
    }

    if (!(left && right && label)) return;

    let i = 0;
    const render = () => { label.textContent = list[i]; };
    left .addEventListener('click', () => { i = (i - 1 + list.length) % list.length; render(); });
    right.addEventListener('click', () => { i = (i + 1) % list.length; render(); });
    render();
  }

  panels.forEach(p => wireZones(p, ZONES[p.dataset.panel] || []));
});


// =====================
// my-catches: CATCH LOG (render koleksi ikan dari history)
// =====================
window.addEventListener('DOMContentLoaded', () => {
  const catchPanel = document.querySelector('.panel-view[data-panel="catch"]');
  if (!catchPanel) return;

  // --- daftar ikan ---
  const NORMAL_FISH = [
    'Gupzilla','Wavepop','Moony','Spicyfin','Starbro','Polkadotty',
    'Jellybibi','Eggy Puff','Bunfish','TwinTuna','Peppy Puff','Spikeball',
    // kalau nanti mau tambah slot normal di HTML, bisa tambahkan nama di sini:
    // 'Bubblo','Finster'
  ];
  const MILESTONE_FISH = [
    'Luminafin','Tempuffest','Crysteel','Nebble',
    'Goldora','Mochray','Aqualith','Zyphora'
  ];

  // --- baca history (tanpa optional chaining call) ---
  const history = fdLoadHistory(); // <- PENTING: jangan pakai fdLoadHistory?.()
  const ownedSet = new Set(
    history.filter(e => e.mode === 'pomo' && e.fishName).map(e => e.fishName)
  );

  // hitung jumlah per ikan
  const fishCounts = {};
  for (const e of history) {
    if (e.mode === 'pomo' && e.fishName) {
      fishCounts[e.fishName] = (fishCounts[e.fishName] || 0) + 1;
    }
  }

  // ambil 2 grid (normal & milestone)
  const fishGrids = catchPanel.querySelectorAll('.collection .fish');
  if (fishGrids.length < 2) return;
  const normalCards    = fishGrids[0].querySelectorAll('.fish-card');
  const milestoneCards = fishGrids[1].querySelectorAll('.fish-card');

  // ikon placeholder
  function fishIconSVG(size = 22) {
    return `
    <svg viewBox="0 0 64 40" width="${size}" height="${size}" aria-hidden="true">
      <ellipse cx="28" cy="20" rx="18" ry="12" fill="currentColor" />
      <path d="M44 10 L60 20 L44 30 Z" fill="currentColor"/>
      <circle cx="22" cy="17" r="2.5" fill="#fff"/>
      <circle cx="22" cy="17" r="1.2" fill="currentColor"/>
      <path d="M15 20 Q28 24 40 20" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".6"/>
    </svg>`;
  }

  // isi kartu
  function fillCards(cards, names) {
    names.forEach((name, i) => {
      const card = cards[i];
      if (!card) return;

      const owned = ownedSet.has(name);
      const count = fishCounts[name] || 0;

      card.dataset.fish = name;
      card.title = name;
      card.setAttribute('aria-label', `${name}${owned ? `, owned ${count}` : ', locked'}`);

      if (owned) {
        card.innerHTML = `
          ${fishIconSVG(22)}
          <span class="fish-count">${count}</span>
        `;
      } else {
        card.textContent = '???';
      }

      card.classList.toggle('is-owned', owned);
      card.classList.toggle('is-locked', !owned);
    });
  }

  fillCards(normalCards, NORMAL_FISH);
  fillCards(milestoneCards, MILESTONE_FISH);

  // --- counter gabungan (normal + milestone) ---
  const ownedNormalCount    = NORMAL_FISH.filter(n => ownedSet.has(n)).length;
  const ownedMilestoneCount = MILESTONE_FISH.filter(n => ownedSet.has(n)).length;
  const totalOwned  = ownedNormalCount + ownedMilestoneCount;
  const totalTypes  = NORMAL_FISH.length + MILESTONE_FISH.length;

  // id di HTML-mu: #title-total → kita isi gabungan
  const totalEl = document.getElementById('total');
  if (totalEl) totalEl.textContent = `${totalOwned}/${totalTypes}`;

  // (opsional) kalau mau tetap tampilkan progres per-kategori:
  const milestoneDescEl = catchPanel.querySelector('#desc');
  if (milestoneDescEl) {
    const maxMS  = Math.min(milestoneCards.length, MILESTONE_FISH.length);
    const ownedMS = MILESTONE_FISH.slice(0, maxMS).filter(n => ownedSet.has(n)).length;
    milestoneDescEl.textContent = `Unlocked ${ownedMS}/${maxMS}`;
  }
});



// =====================
// my-catches: REPORT (Summary + History dinamis)
// =====================
// ==== MY CATCHES — REPORT ====
window.addEventListener('DOMContentLoaded', () => {
  const reportPanel = document.querySelector('.panel-view[data-panel="report"]');
  if (!reportPanel) return;

  // ambil elemen VALUE (bukan label)
  const sumTodayVal = reportPanel.querySelector('#sum-today-value');
  const sumAllVal   = reportPanel.querySelector('#sum-all-value');
  const sumFishVal  = reportPanel.querySelector('#sum-fish-value');
  const historyList = reportPanel.querySelector('.history-panel .history-list'); // ⬅️ konsisten: historyList
  if (!(sumTodayVal && sumAllVal && sumFishVal && historyList)) return;

  const list = fdLoadHistory(); // pastikan fdLoadHistory didefinisikan global (seperti di file-mu)
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  let todayMin = 0;
  let allMin = 0;
  let fishCaught = 0;

  for (const e of list) {
    const m = Number(e.mins || 0);
    allMin += m;
    if (new Date(e.completedAt) >= startToday) todayMin += m;
    if (e.mode === 'pomo' && e.fishName) fishCaught += 1;
  }

  // format nilai
  const toHours = (m) => m / 60;
  const fmtHours = (h) => {
    if (h === 0) return '0';
    if (h < 1)   return h.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    return Math.round(h).toLocaleString('id-ID');
  };

  sumTodayVal.textContent = `${fmtHours(toHours(todayMin))} H`;
  sumAllVal.textContent   = `${fmtHours(toHours(allMin))} H`;
  sumFishVal.textContent  = `x${fishCaught}`;

  // ----- History -----
  const fmtWhen = (iso) => {
    const d = new Date(iso);
    return d.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
  };

  // kosongkan contoh dummy di HTML
  historyList.innerHTML = '';

  if (list.length === 0) {
    // Empty state
    const empty = document.createElement('div');
    empty.className = 'history-empty';
    empty.innerHTML = `
      <div class="history-empty-box">
        <div class="history-empty-title">The pond is quiet...</div>
        <div class="history-empty-desc">Start fishing to make your first catch!</div>
      </div>
    `;
    historyList.appendChild(empty);
    return; // tidak lanjut render item
  }

  // render terbaru dulu
  [...list].reverse().forEach(e => {
    const fish = (e.mode === 'pomo' && e.fishName) ? e.fishName : '—';
    const when = fmtWhen(e.completedAt);

    const row = document.createElement('div');
    row.className = 'history-box'; // item
    row.innerHTML = `
      <div class="history-info">
        <div class="fish-image">Fish photo</div>
      </div>
      <div class="history-info">
        <div class="fish-detail">
          <div class="finish-minute">${e.mins}m</div>
          <div class="fish-name">${fish}</div>
        </div>
        <div class="time-complete">${when}</div>
      </div>
    `;
    historyList.appendChild(row); // ⬅️ append ke historyList yang benar
  });
});



// RESET DATA SEMENTARA
window.addEventListener('DOMContentLoaded', () => {
  const btn = document.getElementById('action-reset-data');
  if (!btn) return;

  btn.addEventListener('click', () => {
    if (!confirm('Reset semua data Fishdoro?')) return;

    // bersihkan yang dipakai app
    localStorage.removeItem('fd:history');
    sessionStorage.removeItem('fd:lastCompletedMins');
    sessionStorage.removeItem('fd:selectedMins');
    sessionStorage.removeItem('fd:selectedMode');
    sessionStorage.removeItem('fd:lastFishName');
    sessionStorage.removeItem('fd:nextTab');

    alert('Data direset. Reload halaman untuk melihat hasilnya.');
    location.reload();
  });
});

// =====================
// home > my-catches
// =====================
window.addEventListener('DOMContentLoaded', () => {
  const btn = document.getElementById('action-catches');
  if (!btn) return;

  // kalau elemennya <button>, kita arahkan manual
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    window.location.href = 'my-catches.html';
  });
});

// hitung jumlah per ikan dari localStorage history
function getFishCounts() {
  const counts = {};
  const list = fdLoadHistory(); // sudah ada di file-mu
  for (const e of list) {
    if (e.mode === 'pomo' && e.fishName) {
      counts[e.fishName] = (counts[e.fishName] || 0) + 1;
    }
  }
  return counts;
}
