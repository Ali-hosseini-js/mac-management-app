import type { CollectionKey, StageDef } from "./schema";
import type { Currency, IrrUnit } from "./format";

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface Rec {
  id: string;
  demo: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
  updatedBy?: string;
  projectId?: string;
  archived?: boolean;
  archivedReason?: string;
  currency?: Currency;
  dedupeKey?: string;
  /** شناسه دسته ورودی که این رکورد را ساخت */
  importId?: string;
  /** فیلدهای نسخه ۱ که در مدل جدید جای مستقیم ندارند؛ دور ریخته نمی‌شوند */
  legacy?: { from: string; fields: Record<string, any> };
  [key: string]: any;
}

export interface StageHistoryItem {
  from: string;
  to: string;
  at: string;
  by: string;
  checks: string[];
  missing: string[];
  exception?: { reason: string; approver: string };
}

export interface Allocation {
  targetId: string;
  amount: number;
}

export interface DocVersion {
  v: number;
  fileName: string;
  stored: string;
  size: number;
  mime: string;
  sha256?: string;
  at: string;
  by: string;
  note?: string;
}

export interface WatchedFolder {
  id: string;
  label: string;
  path: string;
  addedAt: string;
  lastScanAt?: string;
  lastScanError?: string;
  /** مسیر نسبی → اثر فایل در آخرین پویش */
  files: Record<string, { sha256: string; size: number; mtimeMs: number; seenAt: string; importedSha?: string }>;
}

export interface Settings {
  /** نام بنیان‌گذار/مدیرعامل؛ در تاریخچه هر تغییر ثبت می‌شود و اقدام‌های «من» با آن شناخته می‌شوند */
  userName: string;
  irrUnit: IrrUnit;
  mode: "real" | "demo";
  selfApprovalPolicy: boolean;
  /** آخرین بازبینی مدیریتی (برای «تغییرات از آخرین بازبینی») */
  lastReviewAt?: string;
  reviewLog: string[];
  /** چند روز بدون رویداد مهم = پروژه راکد */
  staleDays: number;
  lifecycles: Record<string, StageDef[]>;
  folders: WatchedFolder[];
  /** هوش مصنوعی بیرونی؛ پیش‌فرض خاموش. بدون فعال‌سازی صریح هیچ متنی ارسال نمی‌شود */
  ai: { enabled: boolean; allowConfidential: boolean; provider?: string };
  /** نسخه ۱: فهرست نام‌ها (پس از مهاجرت به «افراد» منتقل شده و فقط برای سازگاری نگه داشته می‌شود) */
  people?: string[];
}

export interface AuditEvent {
  id: string;
  at: string;
  by: string;
  op: string;
  collection: CollectionKey | "settings" | "system";
  recordId?: string;
  projectId?: string;
  demo?: boolean;
  summary: string;
  changes?: { field: string; before: any; after: any }[];
  reason?: string;
  importId?: string;
}

export interface MigrationInfo {
  from: number;
  to: number;
  at: string;
  backupFile?: string;
  reportFile?: string;
}

export interface DB {
  schemaVersion: 2;
  rev: number;
  updatedAt: string;
  counters: Record<string, number>;
  settings: Settings;
  data: Record<CollectionKey, Rec[]>;
  audit: AuditEvent[];
  migrations?: MigrationInfo[];
}

/* ---------- پیشنهادهای استخراج‌شده از ورودی ---------- */

export type EvidenceState = "گزارش‌شده" | "پیشنهادی" | "تأییدشده";

export interface Proposal {
  /** کلید پایدار در همان دسته (برای تأیید انتخابی) */
  key: string;
  action: "create" | "update";
  collection: CollectionKey;
  /** برای create: داده رکورد جدید؛ برای update: فقط فیلدهای تغییر */
  data: Record<string, any>;
  /** برای update */
  targetId?: string;
  targetVersion?: number;
  changes?: { field: string; old: any; new: any }[];
  /** خلاصه یک‌خطی برای صفحه بازبینی */
  summary: string;
  /** شاهد در متن منبع */
  evidence: { quote: string; line?: number; sourceId?: string };
  /** گزارش‌شده (مثلاً تیم گفته انجام شد) / پیشنهادی / تأییدشده */
  state: EvidenceState;
  ambiguities: string[];
  /** با وضعیت موجود تعارض دارد؛ تا تصمیم شما وضعیت موجود حفظ می‌شود */
  conflict?: string;
  /** رکورد مشابه موجود (ورود دوباره) */
  duplicateOf?: string;
  /** پیشنهاد پیش‌فرض صفحه بازبینی */
  selected: boolean;
  /** شناسه پیشنهاد دیگری که این پیشنهاد به رکوردش ارجاع می‌دهد (مثلاً پروژه جدید) */
  dependsOn?: string;
  dedupeKey: string;
}

export interface ExtractResult {
  sourceText: string;
  sourceKind: string;
  sourceTitle: string;
  sha256: string;
  /** تاریخ سند اگر در متن آمده باشد (نه تاریخ ثبت) */
  documentDate?: string;
  proposals: Proposal[];
  warnings: string[];
  /** این متن قبلاً با همین محتوا وارد شده است */
  previousImportId?: string;
}

/* ---------- عملیات ارسالی به سرور ---------- */
export type Op =
  | { type: "create"; collection: CollectionKey; data: Record<string, any>; dedupeKey?: string }
  | { type: "update"; collection: CollectionKey; id: string; baseVersion: number; patch: Record<string, any>; reason?: string }
  | { type: "archive"; collection: CollectionKey; id: string; baseVersion: number; reason: string }
  | { type: "unarchive"; collection: CollectionKey; id: string; baseVersion: number }
  | { type: "void"; collection: CollectionKey; id: string; baseVersion: number; reason: string }
  | { type: "settings"; patch: Partial<Settings> }
  | { type: "reviseDecision"; id: string; baseVersion: number; data: Record<string, any>; reason: string }
  | { type: "decide"; id: string; baseVersion: number; status: "مصوب" | "رد" | "نیازمند اصلاح" | "پس‌گرفته‌شده"; decider?: string; note?: string }
  | { type: "convertCommitment"; id: string; baseVersion: number; data: Record<string, any> }
  | { type: "setStage"; id: string; baseVersion: number; to: string; checks: string[]; exception?: { reason: string; approver: string } }
  | { type: "orgToProject"; id: string; baseVersion: number; data: Record<string, any> }
  | { type: "blockAction"; id: string; baseVersion: number; data: { reason: string; owner?: string; due?: string } }
  | { type: "resolveBlocker"; id: string; baseVersion: number; note?: string; unblock: boolean }
  | { type: "completeAction"; id: string; baseVersion: number; note?: string }
  | { type: "rescheduleAction"; id: string; baseVersion: number; due?: string | null; plannedFor?: string | null; reason?: string }
  | { type: "acceptMilestone"; id: string; baseVersion: number; acceptedBy: string; evidence?: string; date?: string }
  | { type: "setAllocations"; collection: "receipts" | "payments"; id: string; baseVersion: number; allocations: Allocation[] }
  | { type: "markReviewed" }
  | {
      type: "commitImport";
      batch: { title: string; sourceKind: string; sourceText: string; sha256: string; documentDate?: string; confidentiality?: string; projectId?: string; fileName?: string; folderRef?: { folderId: string; rel: string } };
      /** همه پیشنهادها (برای ثبت ردپای کامل)؛ فقط آن‌هایی که approve=true دارند اعمال می‌شوند */
      proposals: (Proposal & { approve: boolean })[];
    };

export interface OpRequest {
  opId: string;
  op: Op;
}

export interface OpResult {
  ok: boolean;
  rev?: number;
  records?: { collection: CollectionKey; record: Rec }[];
  settings?: Settings;
  audit?: AuditEvent[];
  error?: string;
  code?: "conflict" | "invalid" | "notfound" | "duplicate" | "server";
  current?: Rec;
  duplicateOf?: string;
  replayed?: boolean;
  /** برای commitImport: جزئیات تعارض‌ها */
  conflicts?: { key: string; message: string }[];
}
