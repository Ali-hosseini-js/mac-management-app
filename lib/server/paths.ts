import os from "node:os";
import path from "node:path";

/** پوشه داده روی همین لپ‌تاپ. با متغیر محیطی VETBI_DATA_DIR قابل تغییر است. */
export const DATA_DIR = process.env.VETBI_DATA_DIR || path.join(os.homedir(), "Documents", "VetBI-Data");
export const DB_FILE = path.join(DATA_DIR, "db.json");
export const FILES_DIR = path.join(DATA_DIR, "files");
export const BACKUP_DIR = path.join(DATA_DIR, "backups");
export const TMP_DIR = path.join(DATA_DIR, ".tmp");
