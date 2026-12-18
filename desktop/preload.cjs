const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('tinmoi24Desktop', {
  platform: process.platform,
  isDesktopApp: true,
});
