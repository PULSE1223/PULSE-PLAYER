const { app, BrowserWindow, Menu, ipcMain } = require('electron');
const path = require('path');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
ipcMain.handle('app-icon', async () => (await app.getFileIcon(process.execPath, { size: 'large' })).toDataURL());
function create() {
  const w = new BrowserWindow({ width: 1280, height: 780, minWidth: 900, minHeight: 560, backgroundColor: '#0a0a0a', title: 'Pulse Player',
    webPreferences: { webSecurity: false, contextIsolation: true, preload: path.join(__dirname, 'preload.js') } });
  Menu.setApplicationMenu(null);
  w.loadFile('index.html');
}
app.whenReady().then(create);
app.on('window-all-closed', () => app.quit());
