const { app, BrowserWindow, Menu, Tray, Notification, ipcMain, net, session, shell } = require('electron');
const path = require('path');

let pencere = null;
let tepsi = null;
let cikiliyor = false;
const ikon = path.join(__dirname, 'build', 'icon.ico');

function goster() {
  if (!pencere) return;
  if (pencere.isMinimized()) pencere.restore();
  pencere.show();
  pencere.focus();
}

function pencereAc() {
  pencere = new BrowserWindow({
    width: 420, height: 800, minWidth: 360, minHeight: 600, title: 'HY Santral', icon: ikon, autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false },
  });
  pencere.removeMenu();
  pencere.loadFile(path.join(__dirname, 'app', 'index.html'));
  // Kart bağlantıları varsayılan tarayıcıda açılır; uygulama penceresi başka sayfaya gitmez.
  pencere.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
  pencere.webContents.on('will-navigate', (e) => e.preventDefault());
  // Pencere kapatılınca bildirim alanında çalışmaya devam eder, gelen arama çalar.
  pencere.on('close', (e) => { if (!cikiliyor) { e.preventDefault(); pencere.hide(); } });
}

function tepsiKur() {
  tepsi = new Tray(ikon);
  tepsi.setToolTip('HY Santral');
  tepsi.setContextMenu(Menu.buildFromTemplate([
    { label: 'Aç', click: goster },
    { label: 'Windows açılışında başlat', type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin, click: (m) => app.setLoginItemSettings({ openAtLogin: m.checked }) },
    { type: 'separator' },
    { label: 'Çıkış', click: () => { cikiliyor = true; app.quit(); } },
  ]));
  tepsi.on('click', goster);
}

// HY istekleri ana süreçten gider (dosyadan açılan sayfada CORS engeli olmaz).
ipcMain.handle('hy-istek', async (_e, o) => {
  if (!String(o.url).startsWith('https://')) throw new Error('Yalnız https');
  const r = await net.fetch(o.url, { method: o.method, headers: o.headers, body: o.body });
  return { durum: r.status, metin: await r.text() };
});

ipcMain.on('gelen-arama', (_e, ad) => {
  goster();
  pencere?.flashFrame(true);
  if (Notification.isSupported()) {
    const n = new Notification({ title: 'HY Santral, gelen arama', body: String(ad || 'Gizli numara'), silent: true });
    n.on('click', goster);
    n.show();
  }
});
ipcMain.on('arama-bitti', () => pencere?.flashFrame(false));

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', goster);
  app.on('before-quit', () => { cikiliyor = true; });
  app.whenReady().then(() => {
    app.setAppUserModelId('com.hesaplayonet.santral');
    session.defaultSession.setPermissionRequestHandler((_w, izin, cevap) => cevap(izin === 'media'));
    pencereAc();
    tepsiKur();
  });
}
