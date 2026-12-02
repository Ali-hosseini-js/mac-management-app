"use client";
import React, { useEffect, useState } from "react";
import { ENTITIES, type CollectionKey } from "@/lib/schema";
import { useStore } from "./store";
import { Tabs } from "./ui";
import { EntityList } from "./EntityList";

/** چند فهرست در زبانه‌ها؛ زبانه انتخابی در همین مرورگر به خاطر سپرده می‌شود */
export function TabbedLists({ id, collections, projectId, before }: { id: string; collections: CollectionKey[]; projectId?: string; before?: Partial<Record<CollectionKey, React.ReactNode>> }) {
  const { recs } = useStore();
  const [tab, setTab] = useState<CollectionKey>(collections[0]);
  useEffect(() => {
    try {
      const v = localStorage.getItem(`tab.${id}`) as CollectionKey | null;
      if (v && collections.includes(v)) setTab(v);
    } catch {
      /* */
    }
  }, [id, collections]);
  return (
    <>
      <Tabs
        tabs={collections.map((c) => ({ key: c, label: ENTITIES[c].label, count: recs(c).filter((r) => !projectId || r.projectId === projectId).length }))}
        value={tab}
        onChange={(k) => {
          setTab(k);
          try {
            localStorage.setItem(`tab.${id}`, k);
          } catch {
            /* */
          }
        }}
      />
      {before?.[tab]}
      <EntityList key={tab} collection={tab} projectId={projectId} />
    </>
  );
}
