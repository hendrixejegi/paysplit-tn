export function csvUrl(rows: string[][]) {
  const csv = rows.map(row => row.map(value => {
    const cell = /^\s*[=+\-@]/.test(value) ? `'${value}` : value;
    return `"${cell.replaceAll('"', '""')}"`;
  }).join(",")).join("\r\n");
  return `data:text/csv;charset=utf-8,${encodeURIComponent("\uFEFF" + csv)}`;
}
