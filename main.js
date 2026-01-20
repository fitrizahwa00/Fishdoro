const { app, BrowserWindow, ipcMain, powerMonitor } = require('electron');
const path = require('path');

app.commandLine.appendSwitch('high-dpi-support', '1');

// ⬇️ Tambahkan ini
app.setName('Fishdoro');                  // nama aplikasi
app.setAppUserModelId('com.fishdoro.app'); // ID unik (penting utk Windows toast)

ipcMain.handle('is-user-idle', () => {
  const idleTime = powerMonitor.getSystemIdleTime(); // dalam detik
  return idleTime >= 3600; // anggap idle kalau lebih dari 60 menit
});

let win;

function createWindow() {
  const PAD_R = 16;
  const PAD_B = 16;

  win = new BrowserWindow({
    width: 400 + PAD_R,
    height: 576 + PAD_B,
    resizable: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,

    // 🔧 penting untuk Windows (frameless + transparent):
    focusable: true,        // pastikan window bisa fokus
    thickFrame: true,       // memastikan style window lengkap (WS_CAPTION)
    minimizable: true,      // aktifkan WS_MINIMIZEBOX
    skipTaskbar: false,     // harus tampil di taskbar supaya bisa minimize
    title: 'Fishdoro',      // bantu asosiasi di taskbar

     // ✅ pakai .ico (Windows)
    icon: path.join(__dirname, "assets/icon/fishdoro.ico"),

    webPreferences: {
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    }
  });

  // jaga-jaga set via API (beberapa environment Windows perlu ini)
  win.setMinimizable(true);
  win.setSkipTaskbar(false);
  win.setFocusable(true);

  win.removeMenu();
  win.loadFile('home.html');
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ==== IPC ====
ipcMain.handle('win:minimize', () => {
  if (!win) return;

  // Logging ringan untuk memastikan status
  console.log('[IPC] minimize: ', {
    minimizable: win.isMinimizable?.() ?? 'unk',
    minimized: win.isMinimized?.() ?? 'unk',
    visible: win.isVisible?.() ?? 'unk',
    focused: win.isFocused?.() ?? 'unk',
  });

  // Kadang perlu lepas fokus sebentar
  try { win.blur(); } catch {}

  // Coba minimize
  win.minimize();

  // Fallback kecil: kalau belum minimized, coba lagi di tick berikutnya
  setTimeout(() => {
    if (win && !win.isMinimized()) {
      // pastikan flag masih benar
      win.setMinimizable(true);
      win.setSkipTaskbar(false);
      try { win.minimize(); } catch {}
      console.log('[IPC] after retry -> minimized:', win.isMinimized());
    }
  }, 0);
});

ipcMain.handle('win:close', () => { if (win) win.close(); });

ipcMain.handle('win:focus', () => {
  if (win) {
    win.show();        // show jika tersembunyi
    win.focus();       // minta fokus
    win.setAlwaysOnTop(true);  // dorong ke depan sejenak
    setTimeout(() => win.setAlwaysOnTop(false), 1000);
  }
});

