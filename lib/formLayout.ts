// مرحله ۵ — چیدمان فرم: فیلدهای اصلی باز، بقیه در بخش‌های بسته که با یک کلیک باز می‌شوند.
import type { FieldDef } from "./schema";

/** بیشترین تعداد فیلدی که هنگام باز شدن فرم دیده می‌شود (به‌جز انتخاب پروژه) */
export const MAX_OPEN_FIELDS = 8;
export const MORE_GROUP = "جزئیات بیشتر";

export interface FormLayout {
  main: FieldDef[];
  /** بخش‌های بسته، به ترتیب تعریف */
  groups: { name: string; fields: FieldDef[] }[];
}

/**
 * فیلدهای بدون بخش «اصلی»اند. اگر بیش از سقف باشند، فیلدهای اجباری و ستون‌های فهرست
 * باز می‌مانند و بقیه به «جزئیات بیشتر» می‌روند. فیلد اجباری هرگز در بخش بسته نیست.
 */
export function formLayout(fields: FieldDef[]): FormLayout {
  const unsectioned = fields.filter((f) => !f.section || f.required);
  let main = unsectioned;
  let more: FieldDef[] = [];
  if (unsectioned.length > MAX_OPEN_FIELDS) {
    const keep = new Set(unsectioned.filter((f) => f.required).map((f) => f.key));
    for (const f of unsectioned) if (keep.size < MAX_OPEN_FIELDS && f.list) keep.add(f.key);
    main = unsectioned.filter((f) => keep.has(f.key));
    more = unsectioned.filter((f) => !keep.has(f.key));
  }
  const groups: FormLayout["groups"] = more.length ? [{ name: MORE_GROUP, fields: more }] : [];
  for (const f of fields) {
    if (!f.section || f.required) continue;
    let g = groups.find((x) => x.name === f.section);
    if (!g) groups.push((g = { name: f.section, fields: [] }));
    g.fields.push(f);
  }
  return { main, groups };
}
