// برنامه مک SNP: همان برنامه Next.js را داخل خود اجرا می‌کند و در پنجره خودش نشان می‌دهد.
const { app, BrowserWindow, Menu, shell, ipcMain, dialog, nativeImage, utilityProcess, session } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");
const net = require("node:net");
const http = require("node:http");

const DATA_DIR = process.env.VETBI_DATA_DIR || path.join(os.homedir(), "Documents", "VetBI-Data");
const FILES_DIR = path.join(DATA_DIR, "files");
const PREFERRED_PORT = 37417; // ثابت، تا تنظیمات کوچک صفحه بین اجراها حفظ شود

let server = null;
let win = null;
let base = "";
let quitting = false;
let logStream = null;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
  app.whenReady().then(start);
}

function log(line) {
  try {
    if (!logStream) {
      const dir = app.getPath("logs");
      fs.mkdirSync(dir, { recursive: true });
      logStream = fs.createWriteStream(path.join(dir, "vetbi.log"), { flags: "a" });
    }
    logStream.write(`[${new Date().toISOString()}] ${line}\n`);
  } catch {
    /* لاگ اختیاری است */
  }
}

function serverDir() {
  return app.isPackaged ? path.join(process.resourcesPath, "server") : path.join(__dirname, "..", "build", "server");
}

function findPort(start) {
  return new Promise((resolve) => {
    const attempt = (p) => {
      const s = net.createServer();
      s.once("error", () => attempt(p + 1));
      s.once("listening", () => s.close(() => resolve(p)));
      s.listen(p, "127.0.0.1");
    };
    attempt(start);
  });
}

function waitReady(port, ms = 30000) {
  const end = Date.now() + ms;
  return new Promise((resolve, reject) => {
    const ping = () => {
      const req = http.get({ host: "127.0.0.1", port, path: "/api/info" }, (res) => {
        res.resume();
        resolve();
      });
      req.on("error", () => (Date.now() > end ? reject(new Error("server timeout")) : setTimeout(ping, 150)));
      req.setTimeout(3000, () => req.destroy());
    };
    ping();
  });
}

async function start() {
  buildMenu();
  const port = await findPort(PREFERRED_PORT);
  base = `http://127.0.0.1:${port}`;
  const dir = serverDir();
  log(`starting server from ${dir} on ${port}, data ${DATA_DIR}`);
  server = utilityProcess.fork(path.join(dir, "server.js"), [], {
    cwd: dir,
    stdio: "pipe",
    serviceName: "SNP Server",
    env: {
      ...process.env,
      NODE_ENV: "production",
      PORT: String(port),
      HOSTNAME: "127.0.0.1",
      VETBI_DATA_DIR: DATA_DIR,
      NEXT_TELEMETRY_DISABLED: "1",
    },
  });
  server.stdout?.on("data", (d) => log(String(d).trimEnd()));
  server.stderr?.on("data", (d) => log("ERR " + String(d).trimEnd()));
  server.on("exit", (code) => {
    log(`server exited ${code}`);
    if (!quitting) {
      dialog.showErrorBox("SNP", "بخش ذخیره‌سازی برنامه متوقف شد. برنامه بسته می‌شود؛ دوباره آن را باز کنید.\nجزئیات در گزارش: " + app.getPath("logs"));
      app.quit();
    }
  });

  try {
    await waitReady(port);
  } catch (e) {
    log("server not ready: " + e.message);
    dialog.showErrorBox("SNP", "برنامه نتوانست راه‌اندازی شود.\nجزئیات در گزارش: " + app.getPath("logs"));
    quitting = true;
    server?.kill();
    app.quit();
    return;
  }

  session.defaultSession.on("will-download", (_e, item) => {
    item.setSaveDialogOptions({ defaultPath: path.join(app.getPath("downloads"), item.getFilename()) });
  });
  createWindow();
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 960,
    minHeight: 620,
    title: "SNP",
    backgroundColor: "#14304b",
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });
  win.once("ready-to-show", () => win.show());
  win.loadURL(base + "/");
  // پیوندهای بیرونی در مرورگر پیش‌فرض باز می‌شوند
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (!url.startsWith(base)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (!url.startsWith(base)) {
      e.preventDefault();
      shell.openExternal(url);
    }
  });
  win.on("closed", () => (win = null));
}

/* ---------- کشیدن فایل به بیرون ---------- */
let dragIcon = null;
const dragDirs = [];
ipcMain.handle("vetbi:pickFolder", async () => {
  const r = await dialog.showOpenDialog(win, { title: "انتخاب پوشه برای پیوند فقط‌خواندنی", properties: ["openDirectory"] });
  return r.canceled || !r.filePaths.length ? null : r.filePaths[0];
});

ipcMain.handle("vetbi:printToPDF", async (e, name) => {
  const safe = String(name || "SNP-report").replace(/[\\/:*?"<>|]/g, "_").slice(0, 120);
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath("documents"), `${safe}.pdf`), filters: [{ name: "PDF", extensions: ["pdf"] }] });
  if (r.canceled || !r.filePath) return { ok: false };
  const data = await e.sender.printToPDF({ printBackground: true, pageSize: "A4", margins: { marginType: "default" } });
  fs.writeFileSync(r.filePath, data);
  return { ok: true, path: r.filePath };
});

ipcMain.on("vetbi:drag", (e, payload) => {
  try {
    if (!e.senderFrame || !e.senderFrame.url.startsWith(base)) return;
    const root = path.resolve(FILES_DIR) + path.sep;
    const abs = path.resolve(FILES_DIR, String(payload?.stored || ""));
    if (!abs.startsWith(root) || !fs.existsSync(abs)) return;
    // یک کپی (clone، بدون فضای اضافه روی APFS) با نام اصلی فایل؛ فایل اصلی دست‌نخورده می‌ماند
    let file = abs;
    try {
      const name = path.basename(String(payload?.fileName || path.basename(abs))).replace(/[\/:]/g, "_") || path.basename(abs);
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vetbi-drag-"));
      dragDirs.push(dir);
      const target = path.join(dir, name);
      fs.copyFileSync(abs, target, fs.constants.COPYFILE_FICLONE);
      file = target;
    } catch (err) {
      log("drag copy failed: " + err.message);
    }
    if (!dragIcon) dragIcon = nativeImage.createFromPath(path.join(__dirname, "drag-icon.png")).resize({ width: 48 });
    e.sender.startDrag({ file, icon: dragIcon });
  } catch (err) {
    log("drag failed: " + err.message);
  }
});

/* ---------- منو ---------- */
function buildMenu() {
  const template = [
    {
      label: app.name,
      submenu: [
        { role: "about", label: "درباره SNP" },
        { type: "separator" },
        { label: "باز کردن پوشه داده در Finder", click: () => shell.openPath(fs.existsSync(DATA_DIR) ? DATA_DIR : os.homedir()) },
        { label: "باز کردن گزارش خطا", click: () => shell.openPath(app.getPath("logs")) },
        { type: "separator" },
        { role: "hide", label: "پنهان کردن SNP" },
        { role: "hideOthers", label: "پنهان کردن بقیه" },
        { role: "unhide", label: "نمایش همه" },
        { type: "separator" },
        { role: "quit", label: "خروج از SNP" },
      ],
    },
    {
      label: "ویرایش",
      submenu: [
        { role: "undo", label: "واگرد" },
        { role: "redo", label: "ازنو" },
        { type: "separator" },
        { role: "cut", label: "برش" },
        { role: "copy", label: "کپی" },
        { role: "paste", label: "چسباندن" },
        { role: "selectAll", label: "انتخاب همه" },
      ],
    },
    {
      label: "نما",
      submenu: [
        { role: "reload", label: "بارگذاری دوباره" },
        { type: "separator" },
        { role: "resetZoom", label: "اندازه عادی" },
        { role: "zoomIn", label: "بزرگ‌نمایی" },
        { role: "zoomOut", label: "کوچک‌نمایی" },
        { type: "separator" },
        { role: "togglefullscreen", label: "تمام‌صفحه" },
        { role: "toggleDevTools", label: "ابزار توسعه‌دهنده" },
      ],
    },
    {
      label: "پنجره",
      submenu: [
        { role: "minimize", label: "کوچک کردن" },
        { role: "zoom", label: "بزرگ کردن" },
        { role: "close", label: "بستن پنجره" },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.on("activate", () => {
  if (!win && base) createWindow();
});

app.on("before-quit", () => {
  quitting = true;
  try {
    server?.kill();
  } catch {
    /* */
  }
  for (const d of dragDirs) fs.rm(d, { recursive: true, force: true }, () => undefined);
});
