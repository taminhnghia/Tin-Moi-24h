import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Download,
  ExternalLink,
  FolderPlus,
  FileText,
  Printer,
  Trash2,
  Plus,
} from 'lucide-react';
import { Lang } from '../types';
import {
  PROVENANCE_LABELS,
  loadWorkspaceState,
  saveWorkspaceState,
  type DataProvenance,
  type WorkspaceState,
} from '../lib/vistaPlatform';
import { buildCsvDocument } from '../lib/vistaEntities';

interface ResearchWorkspaceViewProps {
  lang: Lang;
  onBack: () => void;
}

export const ResearchWorkspaceView: React.FC<ResearchWorkspaceViewProps> = ({ lang, onBack }) => {
  const [workspace, setWorkspace] = useState<WorkspaceState>(() => loadWorkspaceState());
  const [selectedFolderId, setSelectedFolderId] = useState<string>(
    () => loadWorkspaceState().folders[0]?.id || 'default-macro',
  );
  const [newFolderName, setNewFolderName] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [noteSourceUrl, setNoteSourceUrl] = useState('');
  const [noteProvenance, setNoteProvenance] = useState<DataProvenance>('editorial');

  const update = (next: WorkspaceState) => {
    setWorkspace(next);
    saveWorkspaceState(next);
  };

  const handleAddFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newFolderName.trim().slice(0, 60);
    if (!name) return;
    const id = `folder-${Date.now().toString(36)}`;
    const next: WorkspaceState = {
      ...workspace,
      folders: [
        ...workspace.folders,
        { id, name, description: '', createdAt: new Date().toISOString() },
      ],
    };
    update(next);
    setSelectedFolderId(id);
    setNewFolderName('');
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    const title = noteTitle.trim().slice(0, 140);
    const body = noteBody.trim().slice(0, 4000);
    if (!title || !body) return;
    const now = new Date().toISOString();
    const safeUrl = /^https?:\/\//i.test(noteSourceUrl.trim()) ? noteSourceUrl.trim() : undefined;
    const next: WorkspaceState = {
      ...workspace,
      notes: [
        {
          id: `note-${Date.now().toString(36)}`,
          folderId: selectedFolderId,
          title,
          body,
          sourceUrl: safeUrl,
          sourceName: safeUrl ? new URL(safeUrl).hostname.replace(/^www\./, '') : undefined,
          provenance: noteProvenance,
          createdAt: now,
          updatedAt: now,
        },
        ...workspace.notes,
      ],
    };
    update(next);
    setNoteTitle('');
    setNoteBody('');
    setNoteSourceUrl('');
  };

  const handleDeleteNote = (id: string) => {
    update({ ...workspace, notes: workspace.notes.filter((n) => n.id !== id) });
  };

  const activeFolder = workspace.folders.find((f) => f.id === selectedFolderId) || workspace.folders[0];
  const folderNotes = useMemo(
    () => workspace.notes.filter((n) => n.folderId === activeFolder?.id),
    [workspace.notes, activeFolder?.id],
  );

  const exportMarkdownReport = () => {
    const folderName = activeFolder?.name || 'Research';
    const content = [
      `# VISTA24 Research Report — ${folderName}`,
      `Exported: ${new Date().toISOString()}`,
      ``,
      ...folderNotes.flatMap((n) => [
        `## ${n.title}`,
        `Provenance: ${PROVENANCE_LABELS[n.provenance].en}${n.sourceUrl ? ` · Source: ${n.sourceUrl}` : ''}`,
        ``,
        n.body,
        ``,
        `---`,
        ``,
      ]),
    ].join('\n');
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vista24-research-${(activeFolder?.id || 'report').slice(0, 24)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vista24-workspace-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportCsv = () => {
    const csv = buildCsvDocument(
      ['Title', 'Provenance', 'SourceName', 'SourceUrl', 'UpdatedAt', 'Body'],
      folderNotes.map((n) => [
        n.title,
        n.provenance,
        n.sourceName || '',
        n.sourceUrl || '',
        n.updatedAt,
        n.body,
      ]),
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vista24-research-${(activeFolder?.id || 'report').slice(0, 24)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-200 dark:border-stone-800 pb-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 hover:text-[#B91C1C] mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {lang === 'vi' ? 'Về trang chủ' : 'Back to Discover'}
          </button>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B91C1C]">
            VISTA24 · Research Studio V4
          </p>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#141210] dark:text-[#F4F2ED]">
            {lang === 'vi' ? 'Không gian Nghiên cứu' : 'Research Studio'}
          </h1>
          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400">
            {lang === 'vi'
              ? 'Không gian cá nhân cục bộ (ngoại tuyến). Chia sẻ nhóm tổ chức được khóa cho đến khi bật xác thực đa người dùng ở máy chủ.'
              : 'Local-first personal workspace. Organization multi-user sharing stays disabled until server tenant verification is enabled.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-stone-300 dark:border-stone-700 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 print:hidden"
          >
            <Printer className="w-3.5 h-3.5" />
            {lang === 'vi' ? 'In báo cáo' : 'Print'}
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-stone-300 dark:border-stone-700 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 print:hidden"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={exportMarkdownReport}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-stone-300 dark:border-stone-700 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 print:hidden"
          >
            <FileText className="w-3.5 h-3.5" />
            {lang === 'vi' ? 'Xuất MD' : 'Export MD'}
          </button>
          <button
            type="button"
            onClick={exportJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#141210] dark:bg-[#F4F2ED] text-white dark:text-[#141210] rounded-lg hover:opacity-90 print:hidden"
          >
            <Download className="w-3.5 h-3.5" />
            JSON
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-white dark:bg-[#191614] border border-stone-200 dark:border-stone-800 rounded-lg p-4 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              {lang === 'vi' ? 'Thư mục nghiên cứu' : 'Research Folders'}
            </h2>
            <div className="space-y-1">
              {workspace.folders.map((folder) => {
                const count = workspace.notes.filter((n) => n.folderId === folder.id).length;
                const active = folder.id === activeFolder?.id;
                return (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => setSelectedFolderId(folder.id)}
                    className={`w-full text-left px-3 py-2 rounded-md text-xs flex items-center justify-between transition-colors ${
                      active
                        ? 'bg-[#B91C1C]/10 text-[#B91C1C] font-semibold'
                        : 'text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    <span className="truncate">{folder.name}</span>
                    <span className="font-mono text-[11px] tabular-nums opacity-80">{count}</span>
                  </button>
                );
              })}
            </div>
            <form onSubmit={handleAddFolder} className="flex gap-2 pt-2 border-t border-stone-200 dark:border-stone-800">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder={lang === 'vi' ? 'Tên thư mục mới...' : 'New folder name...'}
                className="flex-1 px-2.5 py-1.5 text-xs bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-md focus:outline-none focus:ring-1 focus:ring-[#B91C1C]"
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 bg-[#B91C1C] text-white rounded-md text-xs font-semibold hover:bg-red-800"
                aria-label="Add folder"
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </aside>

        <section className="lg:col-span-8 space-y-4">
          <form
            onSubmit={handleAddNote}
            className="bg-white dark:bg-[#191614] border border-stone-200 dark:border-stone-800 rounded-lg p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#141210] dark:text-[#F4F2ED]">
                {lang === 'vi'
                  ? `Thêm ghi chú vào "${activeFolder?.name}"`
                  : `Add note to "${activeFolder?.name}"`}
              </h2>
              <select
                value={noteProvenance}
                onChange={(e) => setNoteProvenance(e.target.value as DataProvenance)}
                className="text-[11px] px-2 py-1 rounded border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900"
              >
                <option value="editorial">{lang === 'vi' ? 'Ghi chú cá nhân / biên tập' : 'Editorial Note'}</option>
                <option value="source">{lang === 'vi' ? 'Trích từ nguồn gốc' : 'Original Source'}</option>
                <option value="ai_summary">{lang === 'vi' ? 'Tóm tắt AI' : 'AI Summary'}</option>
              </select>
            </div>
            <input
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder={lang === 'vi' ? 'Tiêu đề ghi chú...' : 'Note headline...'}
              className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-md focus:outline-none focus:ring-1 focus:ring-[#B91C1C]"
              required
            />
            <textarea
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              rows={3}
              placeholder={
                lang === 'vi'
                  ? 'Nội dung phân tích, dữ kiện quan trọng hoặc câu hỏi cần kiểm chứng...'
                  : 'Key takeaways, facts, or verification questions...'
              }
              className="w-full px-3 py-2 text-xs bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-md focus:outline-none focus:ring-1 focus:ring-[#B91C1C]"
              required
            />
            <div className="flex flex-wrap gap-2 items-center">
              <input
                type="url"
                value={noteSourceUrl}
                onChange={(e) => setNoteSourceUrl(e.target.value)}
                placeholder={lang === 'vi' ? 'URL nguồn dẫn (tùy chọn)' : 'Source URL (optional)'}
                className="flex-1 min-w-[200px] px-3 py-1.5 text-xs bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-md focus:outline-none focus:ring-1 focus:ring-[#B91C1C]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-[#B91C1C] text-white rounded-md hover:bg-red-800"
              >
                <Plus className="w-3.5 h-3.5" />
                {lang === 'vi' ? 'Lưu ghi chú' : 'Save Note'}
              </button>
            </div>
          </form>

          {folderNotes.length === 0 ? (
            <div className="p-8 text-center text-sm text-stone-500 border border-dashed border-stone-300 dark:border-stone-700 rounded-lg">
              {lang === 'vi'
                ? 'Thư mục này chưa có ghi chú nào. Bạn có thể thêm trực tiếp ở trên hoặc lưu từ Business Radar / VISTA Ask.'
                : 'No notes in this folder yet. Add one above or save briefs from Business Radar / VISTA Ask.'}
            </div>
          ) : (
            <div className="space-y-3">
              {folderNotes.map((note) => {
                const prov = PROVENANCE_LABELS[note.provenance];
                return (
                  <article
                    key={note.id}
                    className="p-4 bg-white dark:bg-[#191614] border border-stone-200 dark:border-stone-800 rounded-lg space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <span
                          className={`inline-block text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 border rounded ${prov.tone}`}
                        >
                          {lang === 'vi' ? prov.vi : prov.en}
                        </span>
                        <h3 className="font-serif text-base font-bold text-[#141210] dark:text-[#F4F2ED]">
                          {note.title}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteNote(note.id)}
                        className="p-1.5 text-stone-400 hover:text-[#B91C1C]"
                        aria-label="Delete note"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-stone-700 dark:text-stone-300 whitespace-pre-wrap leading-relaxed">
                      {note.body}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500">
                      <span className="font-mono tabular-nums">
                        {new Date(note.updatedAt).toLocaleString('vi-VN')}
                      </span>
                      {note.sourceUrl && (
                        <a
                          href={note.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#B91C1C] hover:underline"
                        >
                          {note.sourceName || 'Source'}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
