"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil, Archive, ArchiveRestore, Ban, GitBranch, ArrowLeftRight, FolderKanban, CheckCheck, OctagonAlert, CircleCheck, CalendarClock, ThumbsUp, ThumbsDown, BadgeCheck, FileText } from "lucide-react";
import { DECISION_PENDING, ENTITIES, ACTION_OPEN, type CollectionKey, type FieldDef } from "@/lib/schema";
import { dependents, isVoid } from "@/lib/calc";
import { fmtDate, fmtDateTime, faDigits } from "@/lib/format";
import { addDaysIso, todayIso } from "@/lib/jalali";
import type { Rec } from "@/lib/types";
import { useStore } from "./store";
import { Badge, Button, Drawer, Modal, ReasonDialog, Tabs } from "./ui";
import { FieldValue, RecLink } from "./display";
import { Allocations, DocVersions, EventItems, History, InvoiceReceipts, fieldLabel } from "./extras";
import { JalaliDateInput, PersonInput } from "./inputs";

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
          {r.importId && <Badge value={`از ورود ${r.importId}`} tone="info" title="این رکورد پس از تأیید شما از یک ورودی ساخته شد" />}
          <span className="muted small">آخرین تغییر {fmtDateTime(r.updatedAt)} · نسخه {faDigits(r.version)}</span>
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
  const { db, get, recs } = useStore();
  const ent = ENTITIES[collection];
  const sections: { name: string; fields: FieldDef[] }[] = [];
  for (const f of ent.fields) {
    if (f.hideInForm && !["stage", "status", "supersedes", "expenseId", "commitmentId"].includes(f.key)) continue;
    const name = f.section || "";
    let s = sections.find((x) => x.name === name);
    if (!s) sections.push((s = { name, fields: [] }));
    s.fields.push(f);
  }
  const sources = (r.sourceIds || []).map((id: string) => get("sources", id)).filter(Boolean) as Rec[];
  const imp = r.importId ? get("imports", r.importId) : undefined;
  const proposal = imp?.proposals?.find((p: any) => p.result === r.id);
  const deps = collection === "actions" && db ? dependents(db, r.id) : [];
  const legacy = r.legacy?.fields && Object.keys(r.legacy.fields).length ? r.legacy : null;
  return (
    <div className="record-body">
      <RecordActions collection={collection} r={r} />
      {collection === "actions" && r.projectId === undefined && <p className="muted small">اقدام سطح شرکت (بدون پروژه).</p>}
      {sections.map((s) => {
        const body = (
          <div className="kv-grid">
            {s.fields.map((f) => (
              <div key={f.key} className={`kv ${f.full || f.type === "textarea" ? "full" : ""}`}>
                <span className="muted small">{f.label}</span>
                <FieldValue field={f} record={r} collection={collection} />
              </div>
            ))}
          </div>
        );
        return s.name ? (
          <details key={s.name} className="kv-section">
            <summary>
              <h4>{s.name}</h4>
            </summary>
            {body}
          </details>
        ) : (
          <div key="main" className="kv-section">
            {ent.project && (
              <div className="kv full">
                <span className="muted small">پروژه</span>
                {r.projectId ? <RecLink collection="projects" id={r.projectId} /> : <span>سطح شرکت</span>}
              </div>
            )}
            {body}
          </div>
        );
      })}
      {deps.length > 0 && (
        <div className="sub-block">
          <h4>اقدام‌های وابسته</h4>
          {deps.map((d) => (
            <div key={d.id} className="small">
              <RecLink collection="actions" id={d.id} />
            </div>
          ))}
        </div>
      )}
      {(sources.length > 0 || proposal) && (
        <div className="sub-block">
          <h4>منبع و شاهد</h4>
          {proposal?.evidence?.quote && (
            <blockquote className="evidence">
              «{proposal.evidence.quote}»{proposal.evidence.line ? <span className="muted small"> — سطر {faDigits(proposal.evidence.line)}</span> : null}
            </blockquote>
          )}
          {proposal?.ambiguities?.length > 0 && <p className="muted small">ابهام‌های هنگام ورود: {proposal.ambiguities.join("؛ ")}</p>}
          {sources.map((s) => (
            <div key={s.id} className="small row gap">
              <FileText size={14} /> <RecLink collection="sources" id={s.id} /> <Badge value={s.confidentiality} />
            </div>
          ))}
        </div>
      )}
      {collection === "receipts" && <Allocations rec={r} collection="receipts" />}
      {collection === "payments" && <Allocations rec={r} collection="payments" />}
      {collection === "invoices" && <InvoiceReceipts inv={r} />}
      {collection === "events" && <EventItems ev={r} />}
      {collection === "sources" && (
        <>
          <DocVersions doc={r} />
          {r.text && (
            <details className="sub-block">
              <summary>
                <h4>متن منبع ({faDigits(r.text.length)} نویسه)</h4>
              </summary>
              <pre className="source-text">{r.text.slice(0, 20000)}</pre>
            </details>
          )}
          <LinkedToSource id={r.id} />
        </>
      )}
      {collection === "imports" && <ImportTrail imp={r} />}
      {collection === "risks" && r.kind === "مانع" && (r.blockedActions || []).length > 0 && (
        <div className="sub-block">
          <h4>اقدام‌های متوقف</h4>
          {(r.blockedActions || []).map((id: string) => (
            <div key={id} className="small">
              <RecLink collection="actions" id={id} />
            </div>
          ))}
        </div>
      )}
      {collection === "milestones" && (
        <div className="sub-block">
          <h4>اقدام‌ها و شواهد</h4>
          {recs("actions")
            .filter((a) => a.milestoneId === r.id)
            .map((a) => (
              <div key={a.id} className="small">
                <RecLink collection="actions" id={a.id} /> <Badge value={a.status} />
              </div>
            ))}
          {recs("references")
            .filter((x) => x.milestoneId === r.id)
            .map((x) => (
              <div key={x.id} className="small">
                <RecLink collection="references" id={x.id} /> <Badge value={x.state} />
              </div>
            ))}
        </div>
      )}
      {legacy && (
        <details className="sub-block">
          <summary>
            <h4>سوابق نسخه ۱ ({faDigits(Object.keys(legacy.fields).length)} فیلد)</h4>
          </summary>
          <p className="muted small">این مقادیر از فرم قبلی «{legacy.from}» منتقل شده‌اند و دست‌نخورده نگه داشته می‌شوند.</p>
          <div className="kv-grid">
            {Object.entries(legacy.fields).map(([k, v]) => (
              <div key={k} className="kv">
                <span className="muted small">{fieldLabel(legacy.from === "clients" ? "organizations" : collection, k)}</span>
                <span className="pre">{typeof v === "object" ? JSON.stringify(v) : String(v)}</span>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

function LinkedToSource({ id }: { id: string }) {
  const { db } = useStore();
  if (!db) return null;
  const linked: { c: CollectionKey; r: Rec }[] = [];
  for (const c of ["actions", "events", "decisions", "milestones", "risks"] as CollectionKey[]) for (const r of db.data[c]) if ((r.sourceIds || []).includes(id)) linked.push({ c, r });
  if (!linked.length) return null;
  return (
    <div className="sub-block">
      <h4>رکوردهای ساخته‌شده یا به‌روزشده از این منبع</h4>
      {linked.map(({ c, r }) => (
        <div key={r.id} className="small">
          <RecLink collection={c} id={r.id} />
        </div>
      ))}
    </div>
  );
}

function ImportTrail({ imp }: { imp: Rec }) {
  return (
    <div className="sub-block">
      <h4>ردپای پیشنهادها و تصمیم شما</h4>
      <p className="muted small">
        {faDigits(imp.counts?.approved || 0)} تأیید · {faDigits(imp.counts?.rejected || 0)} رد · منبع <RecLink collection="sources" id={imp.sourceId} short />
      </p>
      <ol className="trail">
        {(imp.proposals || []).map((p: any) => (
          <li key={p.key} className={p.approve ? "" : "rejected"}>
            <Badge value={p.approve ? "تأیید شد" : "رد شد"} tone={p.approve ? "ok" : "muted"} /> <Badge value={p.state} tone="info" /> {p.summary}
            {p.result && <> → <span className="mono">{p.result}</span></>}
            {p.evidence?.quote && <div className="muted small">«{p.evidence.quote}»</div>}
          </li>
        ))}
      </ol>
    </div>
  );
}

function RecordActions({ collection, r }: { collection: CollectionKey; r: Rec }) {
  const { openForm, run, closeRecord } = useStore();
  const router = useRouter();
  const ent = ENTITIES[collection];
  const [dlg, setDlg] = useState<null | "archive" | "void" | "block" | "resolve" | "reschedule" | "accept" | "convert" | "revise" | "reject" | "orgToProject">(null);
  const isFinal = isVoid(r) || r.status === "تبدیل‌شده به هزینه";
  const today = todayIso();
  const openAction = collection === "actions" && ACTION_OPEN.includes(r.status);
  return (
    <div className="record-actions">
      {collection === "projects" && (
        <Link className="btn btn-primary btn-sm" href={`/portfolio/${r.id}`} onClick={closeRecord}>
          <FolderKanban size={14} /> صفحه پروژه
        </Link>
      )}
      {openAction && !r.archived && (
        <>
          <Button size="sm" variant="primary" onClick={() => run({ type: "completeAction", id: r.id, baseVersion: r.version }, { okText: r.status === "گزارش انجام" ? "انجام تأیید شد" : "انجام شد" })}>
            <CircleCheck size={14} /> {r.status === "گزارش انجام" ? "تأیید انجام" : "انجام شد"}
          </Button>
          <Button size="sm" onClick={() => setDlg("reschedule")}>
            <CalendarClock size={14} /> زمان‌بندی
          </Button>
          {r.status !== "مسدود" && (
            <Button size="sm" onClick={() => setDlg("block")}>
              <OctagonAlert size={14} /> مسدود کردن
            </Button>
          )}
        </>
      )}
      {collection === "risks" && r.kind === "مانع" && r.status !== "بسته" && (
        <Button size="sm" variant="primary" onClick={() => setDlg("resolve")}>
          <CheckCheck size={14} /> رفع مانع
        </Button>
      )}
      {collection === "decisions" && DECISION_PENDING.includes(r.status) && !r.archived && (
        <>
          <Button size="sm" variant="primary" onClick={() => run({ type: "decide", id: r.id, baseVersion: r.version, status: "مصوب" }, { okText: "تصویب شد" })}>
            <ThumbsUp size={14} /> تصویب
          </Button>
          <Button size="sm" onClick={() => setDlg("reject")}>
            <ThumbsDown size={14} /> رد / نیازمند اصلاح
          </Button>
        </>
      )}
      {collection === "decisions" && ["مصوب", "پیشنهاد", "در انتظار تصمیم"].includes(r.status) && (
        <Button size="sm" onClick={() => setDlg("revise")}>
          <GitBranch size={14} /> اصلاح تصمیم (نسخه جدید)
        </Button>
      )}
      {collection === "milestones" && !["پذیرفته‌شده", "لغوشده"].includes(r.status) && !r.archived && (
        <>
          <Button size="sm" variant="primary" onClick={() => setDlg("accept")}>
            <BadgeCheck size={14} /> ثبت پذیرش
          </Button>
          {r.status !== "در انتظار پذیرش" && (
            <Button size="sm" onClick={() => run({ type: "update", collection: "milestones", id: r.id, baseVersion: r.version, patch: { status: "در انتظار پذیرش" } })}>
              ارسال برای پذیرش
            </Button>
          )}
        </>
      )}
      {collection === "commitments" && r.status === "باز" && (
        <Button size="sm" onClick={() => setDlg("convert")}>
          <ArrowLeftRight size={14} /> تبدیل به هزینه
        </Button>
      )}
      {collection === "organizations" && r.relationshipStage !== "تبدیل به پروژه" && !r.archived && (
        <Button size="sm" onClick={() => setDlg("orgToProject")}>
          <FolderKanban size={14} /> ساخت پروژه
        </Button>
      )}
      {!r.archived && !isFinal && !["imports"].includes(collection) && !(collection === "decisions" && ["مصوب", "جایگزین‌شده"].includes(r.status)) && (
        <Button size="sm" onClick={() => openForm({ collection, id: r.id })}>
          <Pencil size={14} /> ویرایش
        </Button>
      )}
      {ent.voidable && !isVoid(r) && !r.archived && (
        <Button size="sm" variant="danger" onClick={() => setDlg("void")}>
          <Ban size={14} /> ابطال
        </Button>
      )}
      {!r.archived && collection !== "imports" && !(collection === "decisions" && r.status === "مصوب") && (
        <Button size="sm" variant="ghost" onClick={() => setDlg("archive")}>
          <Archive size={14} /> بایگانی
        </Button>
      )}
      {r.archived && (
        <Button size="sm" onClick={() => run({ type: "unarchive", collection, id: r.id, baseVersion: r.version })}>
          <ArchiveRestore size={14} /> خروج از بایگانی
        </Button>
      )}

      {dlg === "archive" && (
        <ReasonDialog
          title={`بایگانی ${ent.single}`}
          message="رکورد حذف نمی‌شود؛ از فهرست‌ها پنهان و در تاریخچه نگه داشته می‌شود."
          label="دلیل بایگانی"
          onClose={() => setDlg(null)}
          onConfirm={async (reason) => (await run({ type: "archive", collection, id: r.id, baseVersion: r.version, reason })).ok}
        />
      )}
      {dlg === "void" && (
        <ReasonDialog
          title={`ابطال ${ent.single}`}
          danger
          message="ابطال قابل بازگشت نیست. رکورد و دلیل ابطال در تاریخچه می‌مانند؛ برای اصلاح، رکورد اصلاحی جدید ثبت کنید."
          label="دلیل ابطال"
          onClose={() => setDlg(null)}
          onConfirm={async (reason) => (await run({ type: "void", collection, id: r.id, baseVersion: r.version, reason })).ok}
        />
      )}
      {dlg === "block" && <BlockDialog r={r} onClose={() => setDlg(null)} />}
      {dlg === "resolve" && (
        <ReasonDialog
          title="رفع مانع"
          message={(r.blockedActions || []).length ? "اقدام‌های متوقف به وضعیت قبل از مسدودی برمی‌گردند (اگر مانع باز دیگری نداشته باشند)." : undefined}
          label="شرح رفع (اختیاری)"
          confirmText="رفع شد"
          onClose={() => setDlg(null)}
          onConfirm={async (note) => (await run({ type: "resolveBlocker", id: r.id, baseVersion: r.version, note, unblock: true })).ok}
        />
      )}
      {dlg === "reject" && <RejectDialog r={r} onClose={() => setDlg(null)} />}
      {dlg === "revise" && <ReviseDialog r={r} onClose={() => setDlg(null)} />}
      {dlg === "reschedule" && <RescheduleDialog r={r} onClose={() => setDlg(null)} today={today} />}
      {dlg === "accept" && <AcceptDialog r={r} onClose={() => setDlg(null)} />}
      {dlg === "convert" && <ConvertDialog r={r} onClose={() => setDlg(null)} />}
      {dlg === "orgToProject" && (
        <ReasonDialog
          title="ساخت پروژه از سازمان"
          message="پروژه با نام سازمان ساخته می‌شود و اقدام‌های پیگیری باز این سازمان به آن وصل می‌شوند."
          label="عنوان پروژه (اختیاری)"
          confirmText="ساخت پروژه"
          onClose={() => setDlg(null)}
          onConfirm={async (title) => {
            const res = await run({ type: "orgToProject", id: r.id, baseVersion: r.version, data: { title: title || undefined } });
            const p = res.records?.find((x) => x.collection === "projects");
            if (p) {
              closeRecord();
              router.push(`/portfolio/${p.record.id}`);
            }
            return res.ok;
          }}
        />
      )}
    </div>
  );
}

function BlockDialog({ r, onClose }: { r: Rec; onClose: () => void }) {
  const { run } = useStore();
  const [reason, setReason] = useState("");
  const [owner, setOwner] = useState("");
  const [due, setDue] = useState<string | null>(null);
  return (
    <Modal
      title={`مسدود کردن «${r.title}»`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>انصراف</Button>
          <Button variant="primary" disabled={!reason.trim()} onClick={async () => (await run({ type: "blockAction", id: r.id, baseVersion: r.version, data: { reason, owner, due: due || undefined } })).ok && onClose()}>
            ثبت مانع
          </Button>
        </>
      }
    >
      <div className="form">
        <div className="field full">
          <label htmlFor="b-reason">چه چیزی مانع است؟ *</label>
          <textarea id="b-reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        <div className="grid-form">
          <div className="field">
            <label htmlFor="b-owner">چه کسی باید رفعش کند؟</label>
            <PersonInput id="b-owner" value={owner} onChange={setOwner} />
          </div>
          <div className="field">
            <label htmlFor="b-due">موعد رفع</label>
            <JalaliDateInput id="b-due" value={due} onChange={setDue} />
          </div>
        </div>
      </div>
    </Modal>
  );
}

function RescheduleDialog({ r, onClose, today }: { r: Rec; onClose: () => void; today: string }) {
  const { run } = useStore();
  const [due, setDue] = useState<string | null>(r.due || null);
  const [planned, setPlanned] = useState<string | null>(r.plannedFor || null);
  const save = async (d: string | null, p: string | null) => (await run({ type: "rescheduleAction", id: r.id, baseVersion: r.version, due: d, plannedFor: p }, { okText: "زمان‌بندی ذخیره شد" })).ok && onClose();
  return (
    <Modal
      title={`زمان‌بندی «${r.title}»`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>انصراف</Button>
          <Button variant="primary" onClick={() => save(due, planned)}>
            ذخیره
          </Button>
        </>
      }
    >
      <div className="row gap wrap mb">
        <Button size="sm" onClick={() => save(r.due || null, today)}>امروز به آن می‌پردازم</Button>
        <Button size="sm" onClick={() => save(addDaysIso(r.due && r.due > today ? r.due : today, 1), null)}>موعد: فردا</Button>
        <Button size="sm" onClick={() => save(addDaysIso(r.due && r.due > today ? r.due : today, 7), null)}>یک هفته بعد</Button>
      </div>
      <div className="grid-form">
        <div className="field">
          <label htmlFor="rs-due">موعد</label>
          <JalaliDateInput id="rs-due" value={due} onChange={setDue} />
          {r.dueBaseline && <div className="field-hint">موعد مبنا {fmtDate(r.dueBaseline)} حفظ می‌شود.</div>}
        </div>
        <div className="field">
          <label htmlFor="rs-plan">برنامه‌ریزی برای روز</label>
          <JalaliDateInput id="rs-plan" value={planned} onChange={setPlanned} />
        </div>
      </div>
    </Modal>
  );
}

function AcceptDialog({ r, onClose }: { r: Rec; onClose: () => void }) {
  const { run } = useStore();
  const [by, setBy] = useState("");
  const [ev, setEv] = useState("");
  const [date, setDate] = useState<string | null>(todayIso());
  return (
    <Modal
      title={`ثبت پذیرش «${r.title}»`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>انصراف</Button>
          <Button variant="primary" disabled={!by.trim()} onClick={async () => (await run({ type: "acceptMilestone", id: r.id, baseVersion: r.version, acceptedBy: by, evidence: ev, date: date || undefined })).ok && onClose()}>
            ثبت پذیرش
          </Button>
        </>
      }
    >
      <p className="muted small">پذیرش مبنای پیشرفت است و فقط با نام پذیرنده ثبت می‌شود. مطالبه مرتبط «آماده بررسی» می‌شود؛ صورتحساب خودکار صادر نمی‌شود.</p>
      <div className="grid-form">
        <div className="field">
          <label htmlFor="ac-by">پذیرنده *</label>
          <PersonInput id="ac-by" value={by} onChange={setBy} />
        </div>
        <div className="field">
          <label htmlFor="ac-date">تاریخ پذیرش</label>
          <JalaliDateInput id="ac-date" value={date} onChange={setDate} />
        </div>
        <div className="field full">
          <label htmlFor="ac-ev">شاهد پذیرش</label>
          <input id="ac-ev" value={ev} onChange={(e) => setEv(e.target.value)} placeholder="مثلاً صورت‌جلسه تحویل، ایمیل تأیید" />
        </div>
      </div>
    </Modal>
  );
}

function RejectDialog({ r, onClose }: { r: Rec; onClose: () => void }) {
  const { run } = useStore();
  const [status, setStatus] = useState<"رد" | "نیازمند اصلاح" | "پس‌گرفته‌شده">("رد");
  const [note, setNote] = useState("");
  return (
    <Modal
      title={`تعیین تکلیف «${r.subject}»`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>انصراف</Button>
          <Button variant="primary" onClick={async () => (await run({ type: "decide", id: r.id, baseVersion: r.version, status, note })).ok && onClose()}>
            ثبت
          </Button>
        </>
      }
    >
      <div className="row gap mb">
        {(["رد", "نیازمند اصلاح", "پس‌گرفته‌شده"] as const).map((s) => (
          <label key={s} className="check">
            <input type="radio" checked={status === s} onChange={() => setStatus(s)} /> {s}
          </label>
        ))}
      </div>
      <div className="field full">
        <label htmlFor="rj-note">توضیح</label>
        <textarea id="rj-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
    </Modal>
  );
}

function ReviseDialog({ r, onClose }: { r: Rec; onClose: () => void }) {
  const { run } = useStore();
  const [text, setText] = useState(r.decision || "");
  const [reason, setReason] = useState("");
  return (
    <Modal
      title="اصلاح تصمیم"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>انصراف</Button>
          <Button variant="primary" disabled={!reason.trim()} onClick={async () => (await run({ type: "reviseDecision", id: r.id, baseVersion: r.version, data: { decision: text }, reason })).ok && onClose()}>
            ثبت نسخه جدید
          </Button>
        </>
      }
    >
      <p className="muted small">نسخه فعلی «جایگزین‌شده» می‌شود و در تاریخچه می‌ماند.</p>
      <div className="field full">
        <label htmlFor="rv-text">متن جدید تصمیم</label>
        <textarea id="rv-text" rows={3} value={text} onChange={(e) => setText(e.target.value)} />
      </div>
      <div className="field full">
        <label htmlFor="rv-reason">دلیل اصلاح *</label>
        <input id="rv-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
    </Modal>
  );
}

function ConvertDialog({ r, onClose }: { r: Rec; onClose: () => void }) {
  const { run } = useStore();
  const [date, setDate] = useState<string | null>(todayIso());
  const [payee, setPayee] = useState("");
  const [evidence, setEvidence] = useState("");
  const [approvedBy, setApprovedBy] = useState(r.approvedBy || "");
  return (
    <Modal
      title={`تبدیل تعهد «${r.title}» به هزینه`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>انصراف</Button>
          <Button variant="primary" onClick={async () => (await run({ type: "convertCommitment", id: r.id, baseVersion: r.version, data: { date, payee, evidence, approvedBy } })).ok && onClose()}>
            ثبت هزینه
          </Button>
        </>
      }
    >
      <p className="muted small">مبلغ تعهد یک بار به هزینه منتقل می‌شود و دوباره شمرده نمی‌شود.</p>
      <div className="grid-form">
        <div className="field">
          <label htmlFor="cv-date">تاریخ</label>
          <JalaliDateInput id="cv-date" value={date} onChange={setDate} />
        </div>
        <div className="field">
          <label htmlFor="cv-ap">تأییدکننده</label>
          <PersonInput id="cv-ap" value={approvedBy} onChange={setApprovedBy} />
        </div>
        <div className="field">
          <label htmlFor="cv-payee">ذی‌نفع</label>
          <input id="cv-payee" value={payee} onChange={(e) => setPayee(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="cv-ev">مدرک</label>
          <input id="cv-ev" value={evidence} onChange={(e) => setEvidence(e.target.value)} />
        </div>
      </div>
    </Modal>
  );
}
