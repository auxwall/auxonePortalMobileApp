export const maxInvoiceBytes = 12 * 1024 * 1024;
export const invoiceFields = [
  "name",
  "project_code",
  "project_company",
] as const;
export type InvoiceFields = Record<(typeof invoiceFields)[number], string>;
export type InvoiceItem = { item_name: string; planned_qty: string };
export type InvoiceDraft = InvoiceFields & { items: InvoiceItem[] };

export function reviewedItems(items: InvoiceItem[]) {
  if (items.length > 250) throw Error("Choose up to 250 project items.");
  return items.map((item, index) => {
    const name = item.item_name.trim(),
      qty = item.planned_qty.trim();
    if (
      !name ||
      [...name].length > 200 ||
      !/^[1-9]\d*$/.test(qty) ||
      Number(qty) > 100000000
    ) {
      throw Error(
        "Check the name and whole planned quantity for item " +
          (index + 1) +
          ".",
      );
    }
    return { item_name: name, planned_qty: qty };
  });
}
export function decodeInvoice(input: unknown): InvoiceDraft {
  const data = input as InvoiceDraft;
  if (
    !data ||
    !invoiceFields.every((k) => typeof data[k] === "string") ||
    !Array.isArray(data.items) ||
    data.items.length > 250
  )
    throw Error("The invoice reader returned an incomplete draft.");
  const items = data.items.map((item) => {
    if (
      typeof item?.item_name !== "string" ||
      typeof item.planned_qty !== "string"
    )
      throw Error("Could not read the invoice item.");
    return { item_name: item.item_name, planned_qty: item.planned_qty };
  });
  return {
    name: data.name,
    project_code: data.project_code,
    project_company: data.project_company,
    items,
  };
}
export function fillInvoiceFields<T extends Record<string, unknown>>(
  values: T,
  previous: Partial<InvoiceFields>,
  draft: InvoiceDraft,
): T {
  const filled = { ...values } as Record<string, unknown>;
  for (const key of invoiceFields)
    if (draft[key] && (!values[key] || values[key] === previous[key]))
      filled[key] = draft[key];
  return filled as T;
}
