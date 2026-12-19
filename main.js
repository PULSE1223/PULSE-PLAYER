const { app, BrowserWindow, Menu, ipcMain } = require('electron');
const path = require('path');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
ipcMain.handle('app-icon', async () => (await app.getFileIcon(process.execPath, { size: 'large' })).toDataURL());
ipcMain.handle('app-version', () => app.getVersion());
function create() {
  const w = new BrowserWindow({ width: 1280, height: 780, minWidth: 900, minHeight: 560, backgroundColor: '#0a0a0a', title: 'Pulse Player',
    webPreferences: { webSecurity: false, contextIsolation: true, spellcheck: false, backgroundThrottling: false, preload: path.join(__dirname, 'preload.js') } });
  Menu.setApplicationMenu(null);
  w.loadFile('index.html');
}
app.whenReady().then(create);
app.on('window-all-closed', () => app.quit());
