import type { CollectionKey } from "./schema";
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

export interface MeetingItem {
  key: string;
  kind: "task" | "decision";
  text: string;
  owner?: string;
  side?: string;
  due?: string;
  createdRef?: string;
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
  at: string;
  by: string;
  note?: string;
}

export interface Settings {
  userName: string;
  people: string[];
  irrUnit: IrrUnit;
  mode: "real" | "demo";
  selfApprovalPolicy: boolean;
  lastReportAt?: string;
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
}

export interface DB {
  schemaVersion: 1;
  rev: number;
  updatedAt: string;
  counters: Record<string, number>;
  settings: Settings;
  data: Record<CollectionKey, Rec[]>;
  audit: AuditEvent[];
}

/* ---------- عملیات ارسالی به سرور ---------- */
export type Op =
  /** برای صورت‌جلسه: items در همان ذخیره، کار و تصمیم پیشنهادی می‌سازد */
  | { type: "create"; collection: CollectionKey; data: Record<string, any>; dedupeKey?: string; items?: MeetingItem[] }
  | { type: "update"; collection: CollectionKey; id: string; baseVersion: number; patch: Record<string, any>; reason?: string }
  | { type: "archive"; collection: CollectionKey; id: string; baseVersion: number; reason: string }
  | { type: "unarchive"; collection: CollectionKey; id: string; baseVersion: number }
  | { type: "void"; collection: CollectionKey; id: string; baseVersion: number; reason: string }
  | { type: "settings"; patch: Partial<Settings> }
  | { type: "reviseDecision"; id: string; baseVersion: number; data: Record<string, any>; reason: string }
  | { type: "convertCommitment"; id: string; baseVersion: number; data: Record<string, any> }
  | {
      type: "advanceStage";
      id: string;
      baseVersion: number;
      to: string;
      checks: string[];
      exception?: { reason: string; approver: string };
    }
  | { type: "meetingItems"; id: string; baseVersion: number; items: MeetingItem[] }
  | { type: "clientToProject"; id: string; baseVersion: number; data: Record<string, any> }
  /** مسدود کردن کار با ثبت مانع مرتبط در یک عملیات */
  | { type: "blockTask"; id: string; baseVersion: number; data: { reason: string; owner?: string; due?: string } }
  /** رفع مانع؛ با unblock، کارهای متوقفی که مانع باز دیگری ندارند به وضعیت قبل برمی‌گردند */
  | { type: "resolveBlocker"; id: string; baseVersion: number; note?: string; unblock: boolean }
  /** تصویب درخواست تغییر: تصمیم مصوب ساخته و پیوند می‌شود */
  | { type: "approveChange"; id: string; baseVersion: number; data: { decider: string; date?: string; decision?: string; newBaseline?: string } }
  | { type: "setAllocations"; collection: "receipts" | "payments"; id: string; baseVersion: number; allocations: Allocation[] };

export interface OpRequest {
  opId: string;
  op: Op;
}

export interface OpResult {
  ok: boolean;
  rev?: number;
  /** رکوردهای ایجاد/تغییرکرده */
  records?: { collection: CollectionKey; record: Rec }[];
  settings?: Settings;
  audit?: AuditEvent[];
  error?: string;
  code?: "conflict" | "invalid" | "notfound" | "duplicate" | "server";
  current?: Rec;
  duplicateOf?: string;
  replayed?: boolean;
}
