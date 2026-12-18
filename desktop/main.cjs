const { app, BrowserWindow, Menu, Tray, nativeImage, shell } = require('electron');
const path = require('path');

const APP_ID = 'vn.tinmoi24.app';
const APP_URL = (process.env.TINMOI24_APP_URL || "https://tin-moi-24h.vercel.app").replace(/\/+$/, '');
const APP_HOST = (() => {
  try {
    return new URL(APP_URL).hostname;
  } catch {
    return 'tin-moi-24h.vercel.app';
  }
})();

// Critical for Windows 10/11 Taskbar pinning & grouping with the TinMoi24 icon
if (process.platform === 'win32') {
  app.setAppUserModelId(APP_ID);
}

let mainWindow = null;
let tray = null;
let isQuitting = false;

function getWindowIconPath() {
  return process.platform === 'win32'
    ? path.join(__dirname, 'resources', 'icon.ico')
    : path.join(__dirname, 'resources', 'icon.png');
}

function isInAppOAuthOrOwnUrl(targetUrl) {
  try {
    const parsed = new URL(targetUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === APP_HOST ||
      host.endsWith(`.${APP_HOST}`) ||
      host === 'accounts.google.com' ||
      host.endsWith('.firebaseapp.com') ||
      host.endsWith('.web.app')
    );
  } catch {
    return false;
  }
}

function setupWindowsJumpList() {
  if (process.platform !== 'win32') return;
  try {
    const iconPath = getWindowIconPath();
    app.setUserTasks([
      {
        program: process.execPath,
        arguments: '--open-home',
        iconPath,
        iconIndex: 0,
        title: 'Trang chủ TinMới24',
        description: 'Mở trang nhất TinMới24',
      },
      {
        program: process.execPath,
        arguments: '--open-cat=kinh-doanh',
        iconPath,
        iconIndex: 0,
        title: 'Kinh doanh & Chứng khoán',
        description: 'Xem tin kinh tế, vàng, VN-Index',
      },
      {
        program: process.execPath,
        arguments: '--open-cat=cong-nghe',
        iconPath,
        iconIndex: 0,
        title: 'Công nghệ & AI',
        description: 'Xem tin công nghệ mới nhất',
      },
    ]);
  } catch {
    // Ignore Jump List errors on restricted environments
  }
}

function createTray() {
  try {
    const trayPath =
      process.platform === 'win32'
        ? path.join(__dirname, 'resources', 'icon.ico')
        : path.join(__dirname, 'resources', 'tray-icon.png');
    const icon = nativeImage.createFromPath(trayPath);
    if (icon.isEmpty()) return;

    tray = new Tray(process.platform === 'darwin' ? icon.resize({ width: 18, height: 18 }) : icon);
    tray.setToolTip('TinMới24 — Báo Tổng Hợp AI Việt Nam');

    const contextMenu = Menu.buildFromTemplate([
      {
        label: 'Mở TinMới24',
        click: () => {
          if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.show();
            mainWindow.focus();
          }
        },
      },
      {
        label: 'Tải lại tin mới',
        click: () => {
          if (mainWindow) mainWindow.loadURL(APP_URL);
        },
      },
      { type: 'separator' },
      {
        label: 'Thoát TinMới24',
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ]);

    tray.setContextMenu(contextMenu);
    tray.on('double-click', () => {
      if (mainWindow) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.show();
        mainWindow.focus();
      }
    });
  } catch {
    // Tray optional
  }
}

function resolveStartUrl(argv) {
  const catArg = (argv || []).find((a) => typeof a === 'string' && a.startsWith('--open-cat='));
  if (catArg) {
    const cat = catArg.slice('--open-cat='.length).replace(/[^a-z-]/g, '');
    if (cat) return `${APP_URL}/chuyen-muc/${cat}`;
  }
  return APP_URL;
}

function createMainWindow(startUrl) {
  const winIcon = getWindowIconPath();
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 420,
    minHeight: 620,
    title: 'TinMới24 — Báo Tổng Hợp AI Việt Nam',
    icon: winIcon,
    backgroundColor: '#F8F6F2',
    autoHideMenuBar: process.platform === 'win32',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  // Explicitly register Windows Taskbar icon & relaunch details for clean pinning
  if (process.platform === 'win32' && typeof mainWindow.setAppDetails === 'function') {
    mainWindow.setAppDetails({
      appId: APP_ID,
      appIconPath: winIcon,
      appIconIndex: 0,
      relaunchCommand: `"${process.execPath}"`,
      relaunchDisplayName: 'TinMới24',
    });
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isInAppOAuthOrOwnUrl(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 680,
          icon: winIcon,
          autoHideMenuBar: true,
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }
    if (/^https?:\/\//i.test(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, _desc, validatedURL) => {
    // Ignore sub-frame or aborted loads
    if (errorCode === -3 || !validatedURL || validatedURL.startsWith('file://')) return;
    void mainWindow.loadFile(path.join(__dirname, 'offline.html'), {
      query: { target: startUrl || APP_URL },
    });
  });

  mainWindow.on('close', (event) => {
    if (process.platform === 'darwin' && !isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  void mainWindow.loadURL(startUrl || APP_URL);
}

const gotSingleLock = app.requestSingleInstanceLock();
if (!gotSingleLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
      const target = resolveStartUrl(argv);
      if (target !== APP_URL) {
        void mainWindow.loadURL(target);
      }
    }
  });

  app.whenReady().then(() => {
    if (process.platform === 'darwin' && app.dock) {
      const dockIcon = nativeImage.createFromPath(path.join(__dirname, 'resources', 'icon.png'));
      if (!dockIcon.isEmpty()) app.dock.setIcon(dockIcon);
    }

    setupWindowsJumpList();
    createMainWindow(resolveStartUrl(process.argv));
    createTray();

    app.on('activate', () => {
      if (!mainWindow) {
        createMainWindow(APP_URL);
      } else {
        mainWindow.show();
      }
    });
  });

  app.on('before-quit', () => {
    isQuitting = true;
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
