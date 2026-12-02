"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil, Archive, ArchiveRestore, Ban, GitBranch, ArrowLeftRight, FolderKanban, CheckCheck, OctagonAlert, CircleCheck } from "lucide-react";
import { ENTITIES, type CollectionKey, type FieldDef } from "@/lib/schema";
import { dependents, isVoid } from "@/lib/calc";
import { fmtDateTime } from "@/lib/format";
import type { Rec } from "@/lib/types";
import { useStore } from "./store";
import { Badge, Button, Drawer, Modal, ReasonDialog, Tabs } from "./ui";
import { FieldValue, RecLink } from "./display";
import { Allocations, DocVersions, History, InvoiceReceipts, MeetingItems } from "./extras";
import { JalaliDateInput, PersonInput } from "./inputs";
import { NextActionText, NextOutputText, WaitingOnText } from "./ProjectFacts";
import { ApproveChangeDialog, BlockTaskDialog, ResolveBlockerDialog } from "./Workflows";

/** فیلدهای پروژه که از مرحله ۲ از کار و خروجی خوانده می‌شوند و جداگانه نمایش داده می‌شوند */
const PROJECT_DERIVED = ["nextAction", "nextActionDue", "nextOutput", "waitingOn", "waitingNote"];

export function RecordView() {
  const { viewing, closeRecord, get, db } = useStore();
  const [tab, setTab] = useState<"info" | "history">("info");
  if (!viewing || !db) return null;
  const r = get(viewing.collection, viewing.id);
  const ent = ENTITIES[viewing.collection];
  if (!r) return null;
  const events = db.audit.filter((e) => e.recordId === r.id);
  return (
    <Drawer
      title={
        <>
          {ent.single}: {String(r[ent.titleField] || "").slice(0, 80)}
        </>
      }
      subtitle={
        <span className="row gap wrap">
          <span className="mono">{r.id}</span>
          {r.demo && <Badge value="نمونه نمایشی" tone="warn" />}
          {r.archived && <Badge value={`بایگانی: ${r.archivedReason || ""}`} tone="muted" />}
          {ent.statusField && r[ent.statusField] && <Badge value={r[ent.statusField]} />}
          <span className="muted small">آخرین تغییر {fmtDateTime(r.updatedAt)} · نسخه {r.version}</span>
        </span>
      }
      onClose={() => {
        setTab("info");
        closeRecord();
      }}
    >
      <Tabs
        tabs={[
          { key: "info", label: "اطلاعات" },
          { key: "history", label: "تاریخچه", count: events.length },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "info" ? <RecordBody collection={viewing.collection} r={r} /> : <History events={events} collection={viewing.collection} />}
    </Drawer>
  );
}

function RecordBody({ collection, r }: { collection: CollectionKey; r: Rec }) {
  const ent = ENTITIES[collection];
  const sections: { name: string; fields: FieldDef[] }[] = [];
  for (const f of ent.fields) {
    if (collection === "projects" && PROJECT_DERIVED.includes(f.key)) continue;
    const name = f.section || "";
    let s = sections.find((x) => x.name === name);
    if (!s) sections.push((s = { name, fields: [] }));
    s.fields.push(f);
  }
  return (
    <div className="record-body">
      <RecordActions collection={collection} r={r} />
      {collection === "projects" && (
        <div className="kv-section">
          <h4>وضعیت از کارها و خروجی‌ها</h4>
          <div className="kv-grid">
            <div className="kv full">
              <span>اقدام بعدی</span>
              <NextActionText p={r} />
            </div>
            <div className="kv full">
              <span>خروجی بعد</span>
              <NextOutputText p={r} />
            </div>
            <div className="kv full">
              <span>منتظر چه کسی</span>
              <WaitingOnText p={r} />
            </div>
          </div>
        </div>
      )}
      {ent.project && r.projectId && (
        <div className="kv">
          <span>پروژه</span>
          <RecLink collection="projects" id={r.projectId} />
        </div>
      )}
      {sections.map((s) => (
        <div key={s.name || "main"} className="kv-section">
          {s.name && <h4>{s.name}</h4>}
          <div className="kv-grid">
            {s.fields.map((f) => (
              <div key={f.key} className={`kv ${f.full || f.type === "textarea" ? "full" : ""}`}>
                <span>{f.label}</span>
                <FieldValue field={f} record={r} collection={collection} />
              </div>
            ))}
          </div>
        </div>
      ))}
      {r.voidReason && (
        <div className="alert alert-muted">
          ابطال‌شده در {fmtDateTime(r.voidedAt)} — دلیل: {r.voidReason}
        </div>
      )}
      {collection === "decisions" && (r.supersedes || r.supersededBy) && (
        <div className="sub-block">
          <h4>نسخه‌های تصمیم</h4>
          {r.supersedes && (
            <div className="small">
              جایگزین نسخه قبلی: <RecLink collection="decisions" id={r.supersedes} />
            </div>
          )}
          {r.supersededBy && (
            <div className="small">
              تصمیم معتبر جدید: <RecLink collection="decisions" id={r.supersededBy} />
            </div>
          )}
        </div>
      )}
      {collection === "meetings" && <MeetingItems key={r.version} meeting={r} />}
      {(collection === "receipts" || collection === "payments") && <Allocations key={r.version} rec={r} collection={collection} />}
      {collection === "invoices" && <InvoiceReceipts inv={r} />}
      {collection === "documents" && <DocVersions doc={r} />}
      {collection === "tasks" && <TaskLinks r={r} />}
      {collection === "commitments" && r.expenseId && (
        <div className="small">
          تبدیل‌شده به هزینه: <RecLink collection="expenses" id={r.expenseId} />
        </div>
      )}
      {collection === "expenses" && r.commitmentId && (
        <div className="small">
          از تعهد: <RecLink collection="commitments" id={r.commitmentId} />
        </div>
      )}
      {collection === "clients" && r.projectId && (
        <div className="small">
          پروژه مرتبط: <RecLink collection="projects" id={r.projectId} />
        </div>
      )}
    </div>
  );
}

function TaskLinks({ r }: { r: Rec }) {
  const { db } = useStore();
  if (!db) return null;
  const deps = dependents(db, r.id);
  const blockers = db.data.risks.filter((k) => !k.archived && k.kind === "مانع" && k.status !== "بسته" && (k.blockedTasks || []).includes(r.id));
  if (!deps.length && !blockers.length && !r.meetingId) return null;
  return (
    <div className="sub-block">
      <h4>وابستگی‌ها</h4>
      {r.meetingId && (
        <div className="small">
          از صورت‌جلسه: <RecLink collection="meetings" id={r.meetingId} />
        </div>
      )}
      {deps.length > 0 && (
        <div className="small">
          کارهایی که منتظر این کارند:{" "}
          {deps.map((d) => (
            <RecLink key={d.id} collection="tasks" id={d.id} />
          ))}
        </div>
      )}
      {blockers.map((b) => (
        <div key={b.id} className="small">
          مانع باز: <RecLink collection="risks" id={b.id} />
        </div>
      ))}
    </div>
  );
}

function RecordActions({ collection, r }: { collection: CollectionKey; r: Rec }) {
  const { openForm, run, closeRecord } = useStore();
  const router = useRouter();
  const ent = ENTITIES[collection];
  const [dlg, setDlg] = useState<null | "archive" | "void" | "revise" | "convert" | "toProject" | "accept" | "block" | "resolve" | "approveChange">(null);
  const taskOpen = collection === "tasks" && !r.archived && !["انجام‌شده", "لغوشده", "مسدود"].includes(r.status);
  const voidable = ent.voidable && !isVoid(r);
  const editable = !r.archived && !isVoid(r) && !(collection === "commitments" && r.status !== "باز") && r.status !== "جایگزین‌شده";

  return (
    <div className="record-actions">
      {editable && (
        <Button size="sm" variant="primary" onClick={() => openForm({ collection, id: r.id })}>
          <Pencil size={14} /> ویرایش
        </Button>
      )}
      {collection === "projects" && (
        <Link className="btn btn-sm" href={`/projects/${r.id}`} onClick={closeRecord}>
          <FolderKanban size={14} /> صفحه پروژه
        </Link>
      )}
      {collection === "clients" && !r.projectId && !r.archived && (
        <Button size="sm" onClick={() => setDlg("toProject")}>
          <ArrowLeftRight size={14} /> تبدیل به پروژه
        </Button>
      )}
      {collection === "decisions" && ["مصوب", "پیشنهاد"].includes(r.status) && !r.archived && (
        <Button size="sm" onClick={() => setDlg("revise")}>
          <GitBranch size={14} /> اصلاح تصمیم (نسخه جدید)
        </Button>
      )}
      {collection === "commitments" && r.status === "باز" && !r.archived && (
        <Button size="sm" onClick={() => setDlg("convert")}>
          <ArrowLeftRight size={14} /> تبدیل به هزینه
        </Button>
      )}
      {collection === "deliverables" && r.acceptance !== "پذیرفته‌شده توسط مشتری" && !r.archived && (
        <Button size="sm" onClick={() => setDlg("accept")}>
          <CheckCheck size={14} /> ثبت پذیرش مشتری
        </Button>
      )}
      {taskOpen && (
        <Button size="sm" variant="danger" onClick={() => setDlg("block")}>
          <OctagonAlert size={14} /> مسدود کردن
        </Button>
      )}
      {collection === "risks" && r.kind === "مانع" && r.status !== "بسته" && !r.archived && (
        <Button size="sm" onClick={() => setDlg("resolve")}>
          <CircleCheck size={14} /> رفع مانع
        </Button>
      )}
      {collection === "changes" && ["پیشنهادی", "در انتظار تأیید"].includes(r.status) && !r.archived && (
        <Button size="sm" onClick={() => setDlg("approveChange")}>
          <CheckCheck size={14} /> تصویب تغییر
        </Button>
      )}
      {collection === "changes" && r.status === "مصوب" && (
        <Button
          size="sm"
          onClick={() =>
            openForm({ collection: "tasks", projectId: r.projectId, initial: { title: `اجرای تغییر ${r.id}`, description: r.description, dedupeKey: `change:${r.id}` } })
          }
        >
          ساخت کار از تغییر مصوب
        </Button>
      )}
      {voidable && (
        <Button size="sm" variant="danger" onClick={() => setDlg("void")}>
          <Ban size={14} /> ابطال
        </Button>
      )}
      {!r.archived ? (
        <Button size="sm" variant="ghost" onClick={() => setDlg("archive")}>
          <Archive size={14} /> بایگانی
        </Button>
      ) : (
        <Button size="sm" variant="ghost" onClick={() => run({ type: "unarchive", collection, id: r.id, baseVersion: r.version })}>
          <ArchiveRestore size={14} /> خروج از بایگانی
        </Button>
      )}

      {dlg === "archive" && (
        <ReasonDialog
          title={`بایگانی ${ent.single} ${r.id}`}
          message="رکورد حذف نمی‌شود؛ از فهرست‌ها کنار می‌رود و با تاریخچه قابل بازگشت است."
          label="دلیل بایگانی"
          confirmText="بایگانی"
          onClose={() => setDlg(null)}
          onConfirm={async (reason) => (await run({ type: "archive", collection, id: r.id, baseVersion: r.version, reason })).ok}
        />
      )}
      {dlg === "void" && (
        <ReasonDialog
          title={`ابطال ${ent.single} ${r.id}`}
          message="ابطال، رکورد را حذف نمی‌کند؛ از محاسبات خارج می‌شود و ردپای آن در تاریخچه می‌ماند. برای اصلاح، پس از ابطال رکورد جدید ثبت کنید."
          label="دلیل ابطال"
          confirmText="ابطال"
          danger
          onClose={() => setDlg(null)}
          onConfirm={async (reason) => (await run({ type: "void", collection, id: r.id, baseVersion: r.version, reason })).ok}
        />
      )}
      {dlg === "revise" && <ReviseDecision r={r} onClose={() => setDlg(null)} />}
      {dlg === "convert" && <ConvertCommitment r={r} onClose={() => setDlg(null)} />}
      {dlg === "accept" && <AcceptDeliverable r={r} onClose={() => setDlg(null)} />}
      {dlg === "block" && <BlockTaskDialog task={r} onClose={() => setDlg(null)} />}
      {dlg === "resolve" && <ResolveBlockerDialog blocker={r} onClose={() => setDlg(null)} />}
      {dlg === "approveChange" && <ApproveChangeDialog change={r} onClose={() => setDlg(null)} />}
      {dlg === "toProject" && (
        <ToProject
          r={r}
          onClose={() => setDlg(null)}
          onDone={(pid) => {
            closeRecord();
            router.push(`/projects/${pid}`);
          }}
        />
      )}
    </div>
  );
}

function ReviseDecision({ r, onClose }: { r: Rec; onClose: () => void }) {
  const { run } = useStore();
  const [decision, setDecision] = useState(r.decision || "");
  const [reason, setReason] = useState("");
  const [date, setDate] = useState<string | null>(null);
  return (
    <Modal
      title={`اصلاح تصمیم ${r.id}`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>انصراف</Button>
          <Button
            variant="primary"
            disabled={!reason.trim() || !decision.trim()}
            onClick={async () => {
              const res = await run({ type: "reviseDecision", id: r.id, baseVersion: r.version, reason, data: { decision, date: date || undefined } }, { okText: "نسخه جدید تصمیم ثبت شد" });
              if (res.ok) onClose();
            }}
          >
            ثبت نسخه جدید
          </Button>
        </>
      }
    >
      <p className="muted-block">نسخه فعلی با وضعیت «جایگزین‌شده» حفظ می‌شود و نسخه جدید تصمیم معتبر خواهد بود.</p>
      <div className="field full">
        <label htmlFor="rv-d">متن تصمیم جدید</label>
        <textarea id="rv-d" rows={3} value={decision} onChange={(e) => setDecision(e.target.value)} />
      </div>
      <div className="field">
        <label>تاریخ تصمیم جدید</label>
        <JalaliDateInput value={date} onChange={setDate} />
      </div>
      <div className="field full">
        <label htmlFor="rv-r">
          دلیل اصلاح <span className="req">*</span>
        </label>
        <textarea id="rv-r" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
    </Modal>
  );
}

function ConvertCommitment({ r, onClose }: { r: Rec; onClose: () => void }) {
  const { run } = useStore();
  const [date, setDate] = useState<string | null>(null);
  const [evidence, setEvidence] = useState("");
  const [payee, setPayee] = useState("");
  const [approvedBy, setApprovedBy] = useState(r.approvedBy || "");
  return (
    <Modal
      title={`تبدیل تعهد ${r.id} به هزینه`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>انصراف</Button>
          <Button
            variant="primary"
            onClick={async () => {
              const res = await run({ type: "convertCommitment", id: r.id, baseVersion: r.version, data: { date, evidence, payee, approvedBy } }, { okText: "هزینه ثبت شد و تعهد بسته شد" });
              if (res.ok) onClose();
            }}
          >
            ثبت هزینه
          </Button>
        </>
      }
    >
      <p className="muted-block">مبلغ تعهد به هزینه منتقل می‌شود و تعهد «تبدیل‌شده» می‌شود تا دوباره شمرده نشود. پرداخت‌های تخصیص‌یافته به تعهد هم به هزینه منتقل می‌شوند.</p>
      <div className="grid-form">
        <div className="field">
          <label>تاریخ هزینه</label>
          <JalaliDateInput value={date} onChange={setDate} />
        </div>
        <div className="field">
          <label htmlFor="cc-p">ذی‌نفع</label>
          <input id="cc-p" value={payee} onChange={(e) => setPayee(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="cc-e">مدرک</label>
          <input id="cc-e" value={evidence} onChange={(e) => setEvidence(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="cc-a">تأییدکننده</label>
          <PersonInput id="cc-a" value={approvedBy} onChange={setApprovedBy} />
        </div>
      </div>
    </Modal>
  );
}

function AcceptDeliverable({ r, onClose }: { r: Rec; onClose: () => void }) {
  const { run } = useStore();
  const [by, setBy] = useState("");
  const [date, setDate] = useState<string | null>(null);
  return (
    <Modal
      title={`ثبت پذیرش مشتری برای ${r.id}`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>انصراف</Button>
          <Button
            variant="primary"
            disabled={!by.trim()}
            onClick={async () => {
              const res = await run({
                type: "update",
                collection: "deliverables",
                id: r.id,
                baseVersion: r.version,
                patch: { acceptance: "پذیرفته‌شده توسط مشتری", acceptedBy: by, acceptedAt: date },
              });
              if (res.ok) onClose();
            }}
          >
            ثبت پذیرش
          </Button>
        </>
      }
    >
      <p className="muted-block">«انجام‌شده توسط تیم» پذیرش نیست. فقط وقتی فرد مجاز مشتری پذیرفته ثبت کنید. اگر برنامه مطالبه‌ای به این خروجی وصل باشد، فقط «آماده بررسی مطالبه» می‌شود؛ صورتحسابی صادر نمی‌شود.</p>
      <div className="grid-form">
        <div className="field">
          <label htmlFor="ac-by">
            پذیرنده (فرد مجاز مشتری) <span className="req">*</span>
          </label>
          <input id="ac-by" value={by} onChange={(e) => setBy(e.target.value)} />
        </div>
        <div className="field">
          <label>تاریخ پذیرش</label>
          <JalaliDateInput value={date} onChange={setDate} />
        </div>
      </div>
    </Modal>
  );
}

function ToProject({ r, onClose, onDone }: { r: Rec; onClose: () => void; onDone: (pid: string) => void }) {
  const { run } = useStore();
  const [title, setTitle] = useState(r.name || "");
  const [manager, setManager] = useState(r.owner || "");
  return (
    <Modal
      title={`تبدیل «${r.name}» به پروژه`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>انصراف</Button>
          <Button
            variant="primary"
            disabled={!title.trim()}
            onClick={async () => {
              const res = await run({ type: "clientToProject", id: r.id, baseVersion: r.version, data: { title, manager } }, { okText: "پروژه ساخته شد" });
              const p = res.records?.find((x) => x.collection === "projects")?.record;
              if (res.ok && p) onDone(p.id);
            }}
          >
            ساخت پروژه
          </Button>
        </>
      }
    >
      <p className="muted-block">هدف ارتباط، اقدام بعدی و موعد از کارت فرصت به پروژه منتقل می‌شود؛ نیازی به ورود دوباره نیست.</p>
      <div className="field full">
        <label htmlFor="tp-t">عنوان پروژه</label>
        <input id="tp-t" value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="field full">
        <label htmlFor="tp-m">مدیر پروژه</label>
        <PersonInput id="tp-m" value={manager} onChange={setManager} />
      </div>
    </Modal>
  );
}
