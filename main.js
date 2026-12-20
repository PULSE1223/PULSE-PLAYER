const { app, BrowserWindow, Menu, ipcMain, screen } = require('electron');
const path = require('path');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
ipcMain.handle('app-version', () => app.getVersion());
function create() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  const w = new BrowserWindow({ width, height, backgroundColor: '#0a0a0a', title: 'Pulse Player', icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { webSecurity: false, contextIsolation: true, spellcheck: false, backgroundThrottling: false, preload: path.join(__dirname, 'preload.js') } });
  Menu.setApplicationMenu(null);
  w.maximize();
  w.loadFile('index.html');
}
app.whenReady().then(create);
app.on('window-all-closed', () => app.quit());
