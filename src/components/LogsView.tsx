import React, { useState } from 'react';
import { Download, Search } from 'lucide-react';
import { LogEntry } from '../types/os';

interface LogsViewProps {
  logs: LogEntry[];
}

export const LogsView: React.FC<LogsViewProps> = ({ logs }) => {
  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | LogEntry['kind']>('all');

  const filtered = logs.filter((entry) => {
    const matchesKind = kindFilter === 'all' || entry.kind === kindFilter;
    const matchesQuery =
      entry.message.toLowerCase().includes(query.toLowerCase()) ||
      entry.agent.toLowerCase().includes(query.toLowerCase()) ||
      entry.sector.toLowerCase().includes(query.toLowerCase());
    return matchesKind && matchesQuery;
  });

  const handleExportCsv = () => {
    const header = 'Timestamp,Sector,Agent,Type,Message\n';
    const rows = filtered
      .map(
        (l) =>
          `"${l.timestamp}","${l.sector}","${l.agent}","${l.kind}","${l.message.replace(/"/g, '""')}"`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ultron-os-operations-log.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 overflow-y-auto p-5 crt-grid">
      <div className="max-w-6xl mx-auto border border-[#164429] bg-[#06120A] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#123721] pb-4">
          <div>
            <div className="text-[11px] font-mono-tabular tracking-[0.14em] text-[#6FA883]">
              AUDIT & TELEMETRY STREAM
            </div>
            <h1 className="font-display text-2xl font-bold text-[#D8FBE4] mt-0.5">
              OPERATIONS & REVENUE LEDGER
            </h1>
          </div>

          <button
            onClick={handleExportCsv}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-mono-tabular border border-[#22FF7A]/60 bg-[#0A2213] text-[#22FF7A] hover:bg-[#22FF7A]/15 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>EXPORT CSV</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-3.5 h-3.5 text-[#568968] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search agent, sector, or event..."
              className="w-full bg-[#040B06] border border-[#164429] pl-8 pr-3 py-2 text-xs font-mono-tabular text-[#D8FBE4] placeholder-[#4B7A5C] focus:outline-none focus:border-[#22FF7A]"
            />
          </div>

          <div className="flex items-center gap-1.5 font-mono-tabular text-xs overflow-x-auto">
            {(['all', 'revenue', 'info', 'command', 'warning'] as const).map((k) => (
              <button
                key={k}
                onClick={() => setKindFilter(k)}
                className={`px-3 py-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
                  kindFilter === k
                    ? 'border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A]'
                    : 'border-[#164429] bg-[#040B06] text-[#6FA883] hover:text-[#D8FBE4]'
                }`}
              >
                {k.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="border border-[#123721] bg-[#040B06] overflow-x-auto">
          <table className="w-full text-left text-xs font-mono-tabular">
            <thead className="border-b border-[#123721] text-[#6FA883]">
              <tr>
                <th className="px-4 py-2.5">TIME</th>
                <th className="px-4 py-2.5">SECTOR</th>
                <th className="px-4 py-2.5">UNIT</th>
                <th className="px-4 py-2.5">TYPE</th>
                <th className="px-4 py-2.5">EVENT DETAIL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#10301D]">
              {filtered.map((entry) => (
                <tr key={entry.id} className="hover:bg-[#07150C]">
                  <td className="px-4 py-2.5 text-[#6FA883] whitespace-nowrap">
                    {entry.timestamp}
                  </td>
                  <td className="px-4 py-2.5 text-[#C6F6D5] whitespace-nowrap">{entry.sector}</td>
                  <td className="px-4 py-2.5 font-bold text-[#22FF7A] whitespace-nowrap">
                    {entry.agent}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <span
                      className={
                        entry.kind === 'revenue'
                          ? 'text-[#F59E0B]'
                          : entry.kind === 'warning'
                            ? 'text-[#F43F5E]'
                            : entry.kind === 'command'
                              ? 'text-[#38BDF8]'
                              : 'text-[#6FA883]'
                      }
                    >
                      {entry.kind.toUpperCase()}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-sans text-[#D8FBE4]">{entry.message}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-[#5C9270]">
                    No matching operations entries found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
