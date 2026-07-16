import type { LocalSession } from '../db/localDb';

export function sessionsToCsv(sessions: LocalSession[]): string {
  const header = ['startedAt', 'endedAt', 'chantName', 'count', 'durationSeconds'];
  const rows = sessions
    .filter((s) => !s.deleted)
    .map((s) =>
      [s.startedAt, s.endedAt ?? '', s.chantName, String(s.count), String(s.durationSeconds)]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(',')
    );
  return [header.join(','), ...rows].join('\n');
}

export function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Lightweight printable HTML “PDF” via browser print dialog. */
export function printHistoryPdf(sessions: LocalSession[], username: string) {
  const rows = sessions
    .filter((s) => !s.deleted)
    .map(
      (s) =>
        `<tr><td>${escapeHtml(new Date(s.startedAt).toLocaleString())}</td><td>${escapeHtml(
          s.chantName
        )}</td><td>${s.count}</td><td>${s.durationSeconds}s</td></tr>`
    )
    .join('');

  const html = `<!doctype html><html><head><title>Ramakoti History</title>
    <style>body{font-family:Georgia,serif;padding:24px}table{border-collapse:collapse;width:100%}
    th,td{border:1px solid #ccc;padding:8px;text-align:left}h1{color:#2a1810}</style></head>
    <body><h1>Ramakoti</h1><p>History for ${escapeHtml(username)}</p>
    <table><thead><tr><th>Started</th><th>Chant</th><th>Count</th><th>Duration</th></tr></thead>
    <tbody>${rows}</tbody></table>
    <script>window.onload=()=>window.print()</script></body></html>`;

  const w = window.open('', '_blank');
  if (!w) return;
  w.document.write(html);
  w.document.close();
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function dailyCounts(sessions: LocalSession[], days = 30): Array<{ date: string; count: number }> {
  const map = new Map<string, number>();
  const today = new Date();
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    d.setHours(0, 0, 0, 0);
    map.set(d.toISOString().slice(0, 10), 0);
  }
  for (const s of sessions.filter((x) => !x.deleted)) {
    const key = new Date(s.startedAt).toISOString().slice(0, 10);
    if (map.has(key)) map.set(key, (map.get(key) ?? 0) + s.count);
  }
  return [...map.entries()].map(([date, count]) => ({ date, count }));
}
