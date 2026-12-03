import type { ReactNode } from "react";

export type DataColumn<T> = {
  key: string;
  header: string;
  /**
   * How the column reads on a phone, where a table turns into stacked cards:
   * title = the main line, amount = top right, meta = small line under the title,
   * action = bottom of the card, hidden = left out on phones.
   */
  mobile: "title" | "amount" | "meta" | "action" | "hidden";
  align?: "left" | "right";
  /** Drop this column from the table below a breakpoint, when the content area is narrow. */
  hideBelow?: "lg" | "xl";
  cell: (row: T) => ReactNode;
};

function hideClass<T>(c: DataColumn<T>) {
  if (c.hideBelow === "xl") return "hidden xl:table-cell";
  if (c.hideBelow === "lg") return "hidden lg:table-cell";
  return "";
}

/**
 * A real table from `md` up, and a stack of cards below it, from one column definition.
 * Both layouts stay in the DOM once each and the one not shown is `display: none`, so
 * screen readers hear the table only once. Pass `bare` inside a card that already
 * supplies the surface.
 */
export function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  onRowSelect,
  bare = false,
}: {
  caption: string;
  columns: DataColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  onRowSelect?: (row: T) => void;
  bare?: boolean;
}) {
  const titles = columns.filter((c) => c.mobile === "title");
  const amounts = columns.filter((c) => c.mobile === "amount");
  const metas = columns.filter((c) => c.mobile === "meta");
  const actions = columns.filter((c) => c.mobile === "action");
  const panel = bare ? "" : "glass overflow-hidden";

  return (
    <>
      {/* Tablet and desktop: a semantic table with a sticky-looking header row. */}
      <div className={`hidden md:block ${panel}`}>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">{caption}</caption>
            <thead>
              <tr>
                {columns.map((c) => (
                  <th
                    key={c.key}
                    scope="col"
                    className={`border-b border-line px-4 py-3 text-xs font-semibold text-muted ${c.align === "right" ? "text-right" : "text-left"} ${hideClass(c)}`}
                  >
                    {c.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="[&>tr:last-child>td]:border-b-0">
              {rows.map((row) => (
                <tr key={rowKey(row)} className="transition-colors hover:bg-surface-2/60">
                  {columns.map((c, i) => (
                    <td
                      key={c.key}
                      className={`border-b border-line px-4 py-2.5 align-middle ${c.align === "right" ? "num text-right" : "text-left"} ${hideClass(c)}`}
                    >
                      {i === 0 && onRowSelect ? (
                        <button
                          type="button"
                          onClick={() => onRowSelect(row)}
                          className="flex min-h-11 w-full items-center rounded-lg text-left font-semibold hover:text-brand"
                        >
                          {c.cell(row)}
                        </button>
                      ) : (
                        c.cell(row)
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Phones: one card per row, read from the same column definitions. */}
      <ul className={`grid min-w-0 grid-cols-[minmax(0,1fr)] md:hidden ${bare ? "divide-y divide-line" : "gap-2.5"}`}>
        {rows.map((row) => {
          const body = (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 break-words font-semibold">
                  {titles.map((c) => (
                    <div key={c.key}>{c.cell(row)}</div>
                  ))}
                </div>
                {amounts.map((c) => (
                  <div key={c.key} className="num shrink-0 text-right font-semibold">
                    {c.cell(row)}
                  </div>
                ))}
              </div>
              {metas.length > 0 && (
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                  {metas.map((c, i) => (
                    <span key={c.key} className="inline-flex items-center gap-2">
                      {i > 0 && <span aria-hidden="true">·</span>}
                      {c.cell(row)}
                    </span>
                  ))}
                </div>
              )}
            </>
          );
          return (
            <li key={rowKey(row)} className={bare ? "py-3" : "glass p-4"}>
              {onRowSelect ? (
                <button type="button" onClick={() => onRowSelect(row)} className="block w-full min-h-11 text-left">
                  {body}
                </button>
              ) : (
                body
              )}
              {actions.map((c) => (
                <div key={c.key} className="mt-2 flex justify-end">
                  {c.cell(row)}
                </div>
              ))}
            </li>
          );
        })}
      </ul>
    </>
  );
}
