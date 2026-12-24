const { app, BrowserWindow, Menu, session } = require('electron');
const path = require('path');

const APP_URL = "https://h-masoud.vercel.app/?electron=true";

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    show: true,
    backgroundColor: '#f8fafc',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false
    },
    icon: path.join(__dirname, 'build', 'icon.png')
  });

  mainWindow.maximize();
  Menu.setApplicationMenu(null);

  mainWindow.webContents.session.on('will-download', (event, item) => {
    item.setSaveDialogOptions({
      title: 'حفظ الفاتورة / الملف',
      defaultPath: item.getFilename(),
      buttonLabel: 'حفظ'
    });
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) {
      require('electron').shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  let retryCount = 0;
  const MAX_RETRIES = 3;
  let loadFailed = false;
  let loadTimer = null;

  const loadingHtml = `
    <!DOCTYPE html>
    <html lang="ar" dir="rtl">
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: Tahoma, Arial, sans-serif; background: #f8fafc; color: #0f172a; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; margin: 0; }
        .spinner { width: 44px; height: 44px; border: 4px solid #e2e8f0; border-top-color: #0ea5e9; border-radius: 50%; animation: spin 0.9s linear infinite; margin-bottom: 16px; }
        @keyframes spin { to { transform: rotate(360deg); } }
        p { font-size: 16px; font-weight: bold; color: #334155; margin: 0; }
      </style>
    </head>
    <body>
      <div class="spinner"></div>
      <p>جاري تشغيل حانوتك والاتصال بالخادم...</p>
    </body>
    </html>
  `;

  const showErrorPage = (errorDescription, errorCode) => {
    const errorHtml = `
      <!DOCTYPE html>
      <html lang="ar" dir="rtl">
      <head>
        <meta charset="UTF-8">
        <style>
          body { font-family: Tahoma, Arial, sans-serif; background: #f8fafc; color: #0f172a; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
          .card { background: #fff; padding: 32px; border-radius: 16px; box-shadow: 0 10px 25px rgba(0,0,0,0.08); text-align: center; max-width: 440px; width: 90%; }
          h2 { margin-top: 0; color: #dc2626; }
          p { color: #475569; line-height: 1.7; font-size: 14px; }
          .code { background: #f1f5f9; padding: 6px 12px; border-radius: 6px; font-family: monospace; font-size: 12px; color: #334155; display: inline-block; margin-bottom: 18px; }
          button { background: #0ea5e9; color: #fff; border: none; padding: 12px 28px; border-radius: 10px; font-size: 15px; font-weight: bold; cursor: pointer; }
          button:hover { background: #0284c7; }
        </style>
      </head>
      <body>
        <div class="card">
          <h2>تعذّر الاتصال بالخادم</h2>
          <p>حدث انقطاع أو بطء في الشبكة أثناء فتح التطبيق. تأكد من اتصال الإنترنت (أو جرّب إيقاف الحماية/VPN مؤقتاً) ثم أعد المحاولة.</p>
          <div class="code">${errorDescription} (${errorCode})</div><br>
          <button onclick="window.location.href='${APP_URL}'">إعادة المحاولة</button>
        </div>
      </body>
      </html>
    `;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(errorHtml));
    }
  };

  const loadApp = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    loadFailed = false;
    if (loadTimer) clearTimeout(loadTimer);
    loadTimer = setTimeout(() => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      if (retryCount < MAX_RETRIES) {
        retryCount++;
        loadApp();
      } else {
        showErrorPage('ERR_CONNECTION_TIMED_OUT', -118);
      }
    }, 18000);
    mainWindow.loadURL(APP_URL, { extraHeaders: 'pragma: no-cache\n' });
  };

  mainWindow.webContents.on('did-start-loading', () => {
    loadFailed = false;
  });

  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    loadFailed = true;
    if (loadTimer) clearTimeout(loadTimer);

    if (retryCount < MAX_RETRIES) {
      retryCount++;
      setTimeout(() => {
        loadApp();
      }, 2000);
      return;
    }

    showErrorPage(errorDescription, errorCode);
  });

  mainWindow.webContents.on('did-finish-load', () => {
    if (loadTimer) clearTimeout(loadTimer);
    if (loadFailed) return;

    const currentUrl = mainWindow.webContents.getURL();
    if (currentUrl.startsWith('https://')) {
      retryCount = 0;
    }
  });

  mainWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(loadingHtml)).then(() => {
    mainWindow.webContents.session.clearCache().then(() => {
      loadApp();
    });
  });

  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.control && input.key.toLowerCase() === 'r') {
      mainWindow.reload();
      event.preventDefault();
    }
    if (input.control && input.shift && input.key.toLowerCase() === 'r') {
      mainWindow.webContents.session.clearCache().then(() => loadApp());
      event.preventDefault();
    }
    if (input.control && input.shift && input.key.toLowerCase() === 'i') {
      mainWindow.webContents.openDevTools();
      event.preventDefault();
    }
  });

  mainWindow.on('closed', function () {
    if (loadTimer) clearTimeout(loadTimer);
    mainWindow = null;
  });
}

app.commandLine.appendSwitch('ignore-certificate-errors');

app.on('ready', () => {
  session.defaultSession.clearCache().then(() => {
    createWindow();
  });
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', function () {
  if (mainWindow === null) {
    createWindow();
  }
});
