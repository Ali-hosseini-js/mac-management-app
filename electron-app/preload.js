// پل امن بین صفحه و برنامه مک؛ فقط همین قابلیت‌ها در اختیار صفحه است
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("vetbi", {
  isDesktop: true,
  /** کشیدن فایل واقعی از دیسک به Finder یا هر برنامه دیگر */
  startDrag: (stored, fileName) => ipcRenderer.send("vetbi:drag", { stored, fileName }),
  /** انتخاب پوشه برای پیوند فقط‌خواندنی (مسیر را سرور دوباره اعتبارسنجی می‌کند) */
  pickFolder: () => ipcRenderer.invoke("vetbi:pickFolder"),
  /** ذخیره گزارش جاری به PDF (پنجره ذخیره macOS؛ چیزی ارسال نمی‌شود) */
  printToPDF: (name) => ipcRenderer.invoke("vetbi:printToPDF", name),
});
