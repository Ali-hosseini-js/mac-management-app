"use client";
import React from "react";
import type { ProjectStatus } from "@/lib/analytics";
import { faDigits } from "@/lib/format";
import { Unset } from "./ui";

/** پیشرفت فقط وقتی پشتوانه دارد: درصد با وزن مصوب، شمارش با نقاط عطف پذیرفته‌شده، در غیر این صورت «نامعلوم» */
export function ProgressText({ s }: { s: ProjectStatus }) {
  const p = s.progress;
  if (p.mode === "percent")
    return (
      <span title={p.rule} className="progress-cell">
        <span className="progress">
          <span style={{ width: `${p.percent}%` }} />
        </span>
        {faDigits(p.percent!)}٪
      </span>
    );
  if (p.mode === "count") return <span title={p.rule}>{faDigits(p.accepted)} از {faDigits(p.total)} پذیرفته‌شده</span>;
  return <Unset text="نامعلوم" />;
}

