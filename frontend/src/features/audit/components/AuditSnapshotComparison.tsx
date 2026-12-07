import { useLanguage } from "@/i18n/useLanguage";
import { auditLabels } from "../i18n/auditLabels";
import type { FinancialEntity } from "../types/audit.types";
import {
  compareSnapshots,
  formatSnapshotValue,
} from "../utils/auditFormatting";

export function AuditSnapshotComparison({
  entity,
  before,
  after,
}: {
  entity: FinancialEntity;
  before: unknown;
  after: unknown;
}) {
  const { language, locale } = useLanguage();
  const l = auditLabels[language];
  const rows = compareSnapshots(entity, before, after);
  return (
    <section aria-label={l.snapshot} className="min-w-0 space-y-3">
      <h3 className="font-semibold text-primary">{l.snapshot}</h3>
      <p className="text-xs text-text-secondary">{l.snapshotNote}</p>
      {rows.length === 0 ? (
        <p className="text-sm text-text-secondary">{l.noSnapshot}</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[30rem] table-fixed text-left text-sm">
            <thead className="bg-sage text-primary">
              <tr>
                {[l.field, l.before, l.after, l.change].map((name) => (
                  <th scope="col" key={name} className="p-3">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.field} className="border-t border-border">
                  <th scope="row" className="break-words p-3 text-primary">
                    {l[row.field]}
                  </th>
                  <td className="whitespace-pre-wrap break-words p-3">
                    {formatSnapshotValue(row.field, row.before, l, locale)}
                  </td>
                  <td className="whitespace-pre-wrap break-words p-3">
                    {formatSnapshotValue(row.field, row.after, l, locale)}
                  </td>
                  <td
                    className={`break-words p-3 ${row.comparison === "changed" ? "font-semibold text-primary" : "text-text-secondary"}`}
                  >
                    {l[row.comparison]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {entity === "FinancialAdjustment" && (
        <p className="text-xs text-text-secondary">{l.currencyMissing}</p>
      )}
    </section>
  );
}
