// پل امن بین صفحه و برنامه مک؛ فقط همین دو قابلیت در اختیار صفحه است
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("vetbi", {
  isDesktop: true,
  /** کشیدن فایل واقعی از دیسک به Finder یا هر برنامه دیگر */
  startDrag: (stored, fileName) => ipcRenderer.send("vetbi:drag", { stored, fileName }),
});
