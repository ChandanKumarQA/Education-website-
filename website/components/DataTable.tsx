export function DataTable({ rows }: { rows: Record<string, any>[] }) {
  if (!rows.length) return <p className="rounded border border-dashed p-6 text-center text-slate-500">Nothing here yet.</p>;
  const cols = Object.keys(rows[0]);
  return (<div className="overflow-x-auto rounded-xl border"><table className="w-full text-sm">
    <thead className="bg-slate-50 text-left">{<tr>{cols.map(c => <th key={c} className="p-2 font-semibold">{c}</th>)}</tr>}</thead>
    <tbody>{rows.map((r, i) => <tr key={i} className="border-t">{cols.map(c => <td key={c} className="p-2">{String(r[c] ?? '')}</td>)}</tr>)}</tbody>
  </table></div>);
}
