const { app, BrowserWindow, Menu } = require('electron');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
function create() {
  const w = new BrowserWindow({ width: 1280, height: 780, minWidth: 900, minHeight: 560, backgroundColor: '#0f141b', title: 'Pulse Player',
    webPreferences: { webSecurity: false, contextIsolation: true } });
  Menu.setApplicationMenu(null);
  w.loadFile('index.html');
}
app.whenReady().then(create);
app.on('window-all-closed', () => app.quit());
