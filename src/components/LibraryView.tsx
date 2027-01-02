import React, { useState } from 'react';
import {
  Archive,
  CheckSquare,
  Download,
  Gamepad2,
  Package,
  Pencil,
  Square,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';
import { DirectoryConfig, LibraryItem } from '../types/os';
import { createZipBlob } from '../utils/generators';
import { exportGodotProjectFromLibraryGame } from '../utils/godotExport';

interface LibraryViewProps {
  items: LibraryItem[];
  directory: DirectoryConfig;
  onUpdateItem: (id: string, patch: Partial<LibraryItem>) => void;
  onDeleteItem: (id: string) => void;
  onLogZipExport: (count: number, zipSizeBytes: number) => void;
  onExportManifest: () => void;
  onOpenDirectorySettings: () => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  items,
  directory,
  onUpdateItem,
  onDeleteItem,
  onLogZipExport,
  onExportManifest,
  onOpenDirectorySettings,
}) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [filterKind, setFilterKind] = useState<'all' | LibraryItem['kind']>('all');
  const [zoomItem, setZoomItem] = useState<LibraryItem | null>(null);
  const [playGameItem, setPlayGameItem] = useState<LibraryItem | null>(null);
  const [editingItem, setEditingItem] = useState<LibraryItem | null>(null);
  const [titleDraft, setTitleDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');

  const filtered = filterKind === 'all' ? items : items.filter((it) => it.kind === filterKind);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllVisible = () => {
    if (filtered.length > 0 && filtered.every((it) => selectedIds.has(it.id))) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((it) => it.id)));
    }
  };

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const handleDownloadSingle = (item: LibraryItem) => {
    const slug = item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || item.id;
    if (item.blob) {
      triggerDownload(item.blob, `${slug}.${item.kind}`);
      return;
    }
    const textContent = item.text ?? item.note ?? item.title;
    const ext = item.kind === 'html' ? 'html' : 'txt';
    triggerDownload(
      new Blob([textContent], { type: item.kind === 'html' ? 'text/html' : 'text/plain' }),
      `${slug}.${ext}`
    );
  };

  const handleCompileZip = async (mode: 'selected' | 'all') => {
    const target = mode === 'selected' ? items.filter((it) => selectedIds.has(it.id)) : items;
    if (target.length === 0) return;

    const enc = new TextEncoder();
    const files: { name: string; bytes: Uint8Array }[] = [];

    for (let i = 0; i < target.length; i++) {
      const it = target[i];
      const base = `${String(i + 1).padStart(2, '0')}_${it.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
      if (it.blob) {
        const buf = await it.blob.arrayBuffer();
        files.push({ name: `assets/${base}.${it.kind}`, bytes: new Uint8Array(buf) });
      } else if (it.text) {
        files.push({
          name: `assets/${base}.${it.kind === 'html' ? 'html' : 'txt'}`,
          bytes: enc.encode(it.text),
        });
      }
    }

    const manifest = {
      station: 'ULTRON-OS · Colony AGI Catalog',
      exportedAt: new Date().toISOString(),
      itemCount: target.length,
      items: target.map((it) => ({
        id: it.id,
        title: it.title,
        sector: it.sector,
        agent: it.agent,
        kind: it.kind,
        bytes: it.bytes,
        note: it.note ?? '',
      })),
    };
    files.push({ name: 'manifest.json', bytes: enc.encode(JSON.stringify(manifest, null, 2)) });

    const catalogHtml = `<!doctype html><meta charset="utf-8"><title>ULTRON-OS Product Catalog</title>
<body style="background:#040A06;color:#D8FBE4;font-family:monospace;padding:24px">
<h1 style="color:#22FF7A">ULTRON-OS DELIVERABLE CATALOG (${target.length} ITEMS)</h1>
<ul>${target
      .map(
        (it) =>
          `<li><b>${it.title.replace(/</g, '&lt;')}</b> · ${it.sector} · ${it.agent} · ${it.kind.toUpperCase()} (${it.bytes} bytes)</li>`
      )
      .join('')}</ul>
</body>`;
    files.push({ name: 'catalog.html', bytes: enc.encode(catalogHtml) });

    const zipBlob = createZipBlob(files);
    triggerDownload(zipBlob, `ultron-library-${target.length}-items.zip`);
    onLogZipExport(target.length, zipBlob.size);
  };

  const totalBytes = items.reduce((sum, it) => sum + it.bytes, 0);

  return (
    <div className="flex-1 overflow-y-auto p-4 lg:p-5 crt-grid">
      <div className="max-w-7xl mx-auto space-y-4">
        {/* Header & Compiler Controls */}
        <div className="border border-[#164429] bg-[#06120A] p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-mono-tabular tracking-[0.14em] text-[#6FA883]">
              COLONY AGI · SELLABLE DELIVERABLE VAULT
            </div>
            <h1 className="font-display text-2xl lg:text-3xl font-bold tracking-[0.06em] text-[#D8FBE4] mt-0.5">
              PRODUCT LIBRARY &amp; .ZIP COMPILER
            </h1>
            <p className="text-xs text-[#87BA98] mt-1">
              {items.length} artifacts stored · {(totalBytes / 1024).toFixed(1)} KB total ·{' '}
              <button
                onClick={onOpenDirectorySettings}
                className="text-[#34D399] underline hover:text-[#22FF7A] cursor-pointer"
              >
                {directory.localFolderName
                  ? `Mounted Folder: /${directory.localFolderName}`
                  : `Directory Mode: ${directory.accessMode.toUpperCase()} (${directory.offlineVaultCount} indexed)`}
              </button>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular">
            <button
              onClick={onExportManifest}
              className="flex items-center gap-1.5 px-3 py-2 border border-[#34D399]/70 bg-[#34D399]/10 text-[#34D399] hover:bg-[#34D399]/20 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>MANIFEST.JSON</span>
            </button>

            <button
              onClick={selectAllVisible}
              disabled={filtered.length === 0}
              className="flex items-center gap-1.5 px-3 py-2 border border-[#164429] bg-[#040B06] text-[#D8FBE4] hover:border-[#22FF7A] disabled:opacity-40 cursor-pointer"
            >
              <CheckSquare className="w-3.5 h-3.5 text-[#22FF7A]" />
              <span>
                {filtered.length > 0 && filtered.every((it) => selectedIds.has(it.id))
                  ? 'CLEAR SELECTION'
                  : 'SELECT ALL'}
              </span>
            </button>

            <button
              onClick={() => handleCompileZip('selected')}
              disabled={selectedIds.size === 0}
              className="flex items-center gap-1.5 px-3.5 py-2 border border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8] hover:bg-[#38BDF8]/25 disabled:opacity-40 cursor-pointer"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>COMPILE SELECTED ({selectedIds.size})</span>
            </button>

            <button
              onClick={() => handleCompileZip('all')}
              disabled={items.length === 0}
              className="flex items-center gap-1.5 px-3.5 py-2 border border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A] hover:bg-[#22FF7A]/25 disabled:opacity-40 font-semibold cursor-pointer"
            >
              <Package className="w-3.5 h-3.5" />
              <span>COMPILE ALL (.ZIP)</span>
            </button>
          </div>
        </div>

        {/* Filter Strip */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular">
          {(['all', 'png', 'wav', 'html', 'text'] as const).map((kind) => {
            const count =
              kind === 'all' ? items.length : items.filter((it) => it.kind === kind).length;
            const active = filterKind === kind;
            return (
              <button
                key={kind}
                onClick={() => setFilterKind(kind)}
                className={`px-3 py-1.5 border transition-colors cursor-pointer uppercase ${
                  active
                    ? 'border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A] font-semibold'
                    : 'border-[#164429] bg-[#06120A] text-[#6FA883] hover:text-[#D8FBE4]'
                }`}
              >
                {kind === 'all' ? 'ALL ARTIFACTS' : kind} ({count})
              </button>
            );
          })}
        </div>

        {/* Artifact Grid */}
        {filtered.length === 0 ? (
          <div className="border border-[#164429] bg-[#06120A] p-10 text-center space-y-2">
            <Package className="w-8 h-8 text-[#22FF7A]/60 mx-auto" />
            <div className="font-mono-tabular text-sm text-[#D8FBE4]">
              NO SELLABLE DELIVERABLES IN LIBRARY YET
            </div>
            <p className="text-xs text-[#87BA98] max-w-lg mx-auto">
              Use the Live Build Studio inside Factory 1 or Factory 2, run Competitor Copy Analysis
              in Research Lab, or send a direct command on the Facility Map (e.g. &ldquo;echo laser
              sfx&rdquo;, &ldquo;cipher flappy game&rdquo;, &ldquo;pixel dragon sprite&rdquo;) to
              generate real files.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((item) => {
              const checked = selectedIds.has(item.id);
              return (
                <div
                  key={item.id}
                  className={`border bg-[#06120A] p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                    checked ? 'border-[#22FF7A]' : 'border-[#164429]'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        onClick={() => toggleSelect(item.id)}
                        className="flex items-start gap-2 text-left min-w-0 cursor-pointer"
                      >
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-[#22FF7A] shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-4 h-4 text-[#5C9270] shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div className="font-mono-tabular text-xs font-bold text-[#D8FBE4] truncate">
                            {item.title}
                          </div>
                          <div className="text-[10px] font-mono-tabular text-[#6FA883]">
                            {item.sector} · {item.agent} · +{item.xpAwarded} XP
                          </div>
                        </div>
                      </button>

                      <span className="px-1.5 py-0.5 text-[10px] font-mono-tabular border border-[#164429] bg-[#040B06] text-[#22FF7A] uppercase shrink-0">
                        {item.kind}
                      </span>
                    </div>

                    {/* Media Preview */}
                    {item.kind === 'png' && item.dataUrl && (
                      <button
                        onClick={() => setZoomItem(item)}
                        className="relative group w-full aspect-video border border-[#123721] bg-[#040B06] overflow-hidden cursor-pointer block"
                      >
                        <img
                          src={item.dataUrl}
                          alt={item.title}
                          className="w-full h-full object-contain [image-rendering:pixelated]"
                        />
                        <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 bg-black/80 border border-[#22FF7A]/60 text-[10px] font-mono-tabular text-[#22FF7A] flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <ZoomIn className="w-3 h-3" />
                          ZOOM
                        </span>
                      </button>
                    )}

                    {item.kind === 'wav' && item.dataUrl && (
                      <div className="border border-[#123721] bg-[#040B06] p-2.5">
                        <audio controls src={item.dataUrl} className="w-full h-9" />
                      </div>
                    )}

                    {item.kind === 'html' && (
                      <div className="border border-[#123721] bg-[#040B06] p-3 space-y-2">
                        <div className="text-[10.5px] font-mono-tabular text-[#A3D9B5]">
                          HTML5 PLAYABLE BUILD · POWERVR-SAFE
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            onClick={() => setPlayGameItem(item)}
                            className="flex-1 min-w-[110px] flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[10.5px] font-mono-tabular font-semibold border border-[#E879F9] bg-[#E879F9]/15 text-[#E879F9] hover:bg-[#E879F9]/25 cursor-pointer"
                          >
                            <Gamepad2 className="w-3.5 h-3.5" />
                            <span>PLAY DEMO</span>
                          </button>
                          <button
                            onClick={() => {
                              const out = exportGodotProjectFromLibraryGame(item);
                              onLogZipExport(1, out.bytes);
                            }}
                            title="Export Godot 4 Android Editor project (.ZIP with GL Compatibility renderer)"
                            className="flex-1 min-w-[110px] flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[10.5px] font-mono-tabular font-semibold border border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8] hover:bg-[#38BDF8]/25 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>GODOT .ZIP</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {item.kind === 'text' && item.text && (
                      <pre className="border border-[#123721] bg-[#040B06] p-2.5 text-[11px] font-mono-tabular text-[#9DFFc0] max-h-32 overflow-y-auto whitespace-pre-wrap">
                        {item.text}
                      </pre>
                    )}

                    {item.note && (
                      <p className="text-[11px] text-[#87BA98] border-t border-[#10301D] pt-1.5">
                        {item.note}
                      </p>
                    )}
                  </div>

                  {/* Card Footer Actions */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#10301D] text-[11px] font-mono-tabular">
                    <span className="text-[#5C9270]">
                      {(item.bytes / 1024).toFixed(1)} KB ·{' '}
                      {new Date(item.createdAt).toLocaleTimeString()}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          setEditingItem(item);
                          setTitleDraft(item.title);
                          setNoteDraft(item.note ?? '');
                        }}
                        aria-label={`Edit ${item.title}`}
                        className="p-1.5 border border-[#164429] text-[#87BA98] hover:text-[#22FF7A] hover:border-[#22FF7A] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDownloadSingle(item)}
                        aria-label={`Download ${item.title}`}
                        className="p-1.5 border border-[#164429] text-[#87BA98] hover:text-[#22FF7A] hover:border-[#22FF7A] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteItem(item.id)}
                        aria-label={`Delete ${item.title}`}
                        className="p-1.5 border border-[#164429] text-[#F43F5E]/80 hover:text-[#F43F5E] hover:border-[#F43F5E] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Image Zoom Modal */}
      {zoomItem && zoomItem.dataUrl && (
        <div
          onClick={() => setZoomItem(null)}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl border border-[#22FF7A] bg-[#06120A] p-4 space-y-3"
          >
            <div className="flex items-center justify-between border-b border-[#164429] pb-2">
              <div className="font-mono-tabular text-sm font-bold text-[#D8FBE4]">
                {zoomItem.title}
              </div>
              <button
                onClick={() => setZoomItem(null)}
                className="p-1 border border-[#164429] text-[#6FA883] hover:text-[#22FF7A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={zoomItem.dataUrl}
              alt={zoomItem.title}
              className="w-full max-h-[70vh] object-contain bg-[#020604] [image-rendering:pixelated]"
            />
          </div>
        </div>
      )}

      {/* Playable HTML5 Vibe Coder Sandbox Modal */}
      {playGameItem && playGameItem.text && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="w-full max-w-lg border border-[#E879F9] bg-[#06120A] p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#164429] pb-2">
              <div>
                <div className="text-[10px] font-mono-tabular text-[#E879F9]">
                  VIBE CODER SANDBOX · {playGameItem.agent}
                </div>
                <div className="font-display text-lg font-bold text-[#D8FBE4]">
                  {playGameItem.title}
                </div>
              </div>
              <button
                onClick={() => setPlayGameItem(null)}
                className="p-1.5 border border-[#164429] text-[#6FA883] hover:text-[#E879F9] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="w-full aspect-[3/4] border border-[#164429] bg-black overflow-hidden">
              <iframe
                title={playGameItem.title}
                srcDoc={playGameItem.text}
                sandbox="allow-scripts"
                className="w-full h-full border-0"
              />
            </div>
          </div>
        </div>
      )}

      {/* Edit Title/Note Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md border border-[#22FF7A] bg-[#06120A] p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#164429] pb-2">
              <h3 className="font-display text-base font-bold text-[#D8FBE4]">
                EDIT LIBRARY METADATA
              </h3>
              <button
                onClick={() => setEditingItem(null)}
                className="p-1 border border-[#164429] text-[#6FA883] hover:text-[#22FF7A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs font-mono-tabular">
              <div>
                <label className="block text-[10px] text-[#6FA883] mb-1">ITEM TITLE</label>
                <input
                  type="text"
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  className="w-full bg-[#040B06] border border-[#164429] px-2.5 py-2 text-[#D8FBE4] focus:outline-none focus:border-[#22FF7A]"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#6FA883] mb-1">CATALOG NOTE</label>
                <textarea
                  rows={3}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  className="w-full bg-[#040B06] border border-[#164429] px-2.5 py-2 text-[#D8FBE4] focus:outline-none focus:border-[#22FF7A]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setEditingItem(null)}
                className="px-3 py-1.5 text-xs font-mono-tabular border border-[#164429] text-[#87BA98] cursor-pointer"
              >
                CANCEL
              </button>
              <button
                onClick={() => {
                  onUpdateItem(editingItem.id, {
                    title: titleDraft.trim() || editingItem.title,
                    note: noteDraft.trim(),
                  });
                  setEditingItem(null);
                }}
                className="px-3.5 py-1.5 text-xs font-mono-tabular font-semibold border border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A] cursor-pointer"
              >
                SAVE
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
