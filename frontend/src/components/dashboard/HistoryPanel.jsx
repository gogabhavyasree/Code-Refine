import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Code2,
  Eye,
  History,
  Loader2,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { SUPPORTED_LANGUAGES } from './CodeEditorPanel';

function formatTimestamp(value) {
  if (!value) return 'Unknown time';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString();
}

export default function HistoryPanel({
  items,
  loading,
  error,
  onRefresh,
  onSelectHistoryItem,
  onDeleteHistoryItem,
  compact = false,
}) {
  const [languageFilter, setLanguageFilter] = useState('All');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [deleteSuccess, setDeleteSuccess] = useState('');
  const [deleteError, setDeleteError] = useState('');

  const handleConfirmDelete = async (entry) => {
    if (!onDeleteHistoryItem || deletingId !== null) return;
    setDeleteError('');
    setDeleteSuccess('');
    setDeletingId(entry.id);
    try {
      await onDeleteHistoryItem(entry);
      setConfirmDeleteId(null);
      setDeleteSuccess('Review history record deleted successfully.');
    } catch (err) {
      setDeleteError(err?.message || 'Failed to delete review history record.');
    } finally {
      setDeletingId(null);
    }
  };

  // Ensure Review History strictly displays only Code Review records
  const reviewOnlyItems = items.filter(
    (entry) => String(entry?.type || 'Review').trim().toLowerCase() === 'review'
  );

  const filteredItems =
    languageFilter === 'All'
      ? reviewOnlyItems
      : reviewOnlyItems.filter((entry) =>
          (entry.language || '')
            .split('->')
            .some(
              (part) => part.trim().toLowerCase() === languageFilter.toLowerCase()
            )
        );

  const visibleItems = compact ? filteredItems.slice(0, 5) : filteredItems;

  return (
    <section className="dash-surface flex flex-col rounded-xl overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C8E4D3] bg-[#FFFFFF] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-md border border-[#C8E4D3] bg-[#DCEFE5]">
            <History className="h-3.5 w-3.5 text-[#087A55]" />
          </div>
          <div>
            <h2 className="text-[13px] font-semibold text-[#173C30]">Review History</h2>
            <p className="text-[11px] text-[#668276]">
              Previously completed Code Review records from{' '}
              <code className="font-mono text-[#173C30]">GET /api/history</code>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!compact && (
            <select
              value={languageFilter}
              onChange={(e) => setLanguageFilter(e.target.value)}
              aria-label="Filter history by language"
              className="h-8 cursor-pointer rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-2.5 text-xs font-medium text-[#173C30] outline-none focus:border-[#087A55]"
            >
              <option value="All">All Languages</option>
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-2.5 text-xs font-medium text-[#173C30] transition-colors hover:bg-[#DCEFE5] disabled:cursor-not-allowed disabled:opacity-55"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#668276] ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="space-y-3 p-4">
        {deleteSuccess && (
          <div
            role="status"
            className="flex items-center justify-between gap-2 rounded-lg border border-[#087A55]/30 bg-[#087A55]/10 px-3.5 py-2.5 text-xs font-medium text-[#176B50]"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#087A55]" />
              <span>{deleteSuccess}</span>
            </div>
            <button
              type="button"
              onClick={() => setDeleteSuccess('')}
              className="cursor-pointer text-[11px] underline hover:opacity-80"
            >
              Dismiss
            </button>
          </div>
        )}

        {deleteError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/8 px-3.5 py-2.5 text-xs font-medium text-[#991B1B]"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
              <span>{deleteError}</span>
            </div>
            <button
              type="button"
              onClick={() => setDeleteError('')}
              className="cursor-pointer text-[11px] underline hover:opacity-80"
            >
              Dismiss
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex min-h-[140px] flex-col items-center justify-center gap-2 text-center">
            <Loader2 className="h-5 w-5 animate-spin text-[#087A55]" />
            <p className="text-xs text-[#668276]">Loading review history...</p>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="flex flex-col items-center justify-center gap-2.5 rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/8 p-5 text-center"
          >
            <AlertCircle className="h-5 w-5 text-[#DC2626]" />
            <div className="space-y-1 max-w-md">
              <p className="text-xs font-semibold text-[#173C30]">
                Unable to Load History
              </p>
              <p className="text-xs text-[#991B1B]">{error}</p>
            </div>
            <button
              type="button"
              onClick={onRefresh}
              className="cursor-pointer rounded-lg bg-[#087A55] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#065E43]"
            >
              Try Again
            </button>
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="flex min-h-[140px] flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[#C8E4D3] bg-[#EAF5EF] p-6 text-center">
            <Clock className="h-4 w-4 text-[#668276]" />
            <p className="text-xs font-semibold text-[#173C30]">
              No review history found
            </p>
            <p className="text-[11px] text-[#668276]">
              Completed Code Reviews saved in SQLite will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {visibleItems.map((entry, idx) => {
              const id = entry.id ?? idx;
              const language = entry.language || 'Unknown';
              const actionType = entry.type || entry.action || 'Review';
              const createdAt = formatTimestamp(entry.created_at || entry.timestamp);
              const snippet =
                typeof entry.code === 'string'
                  ? entry.code.trim().split('\n')[0].slice(0, 90)
                  : entry.summary || '';

              return (
                <div
                  key={id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3.5 py-3 transition-colors hover:border-[#087A55]/60"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded border border-[#C8E4D3] bg-[#FFFFFF] px-2 py-0.5 text-[11px] font-medium text-[#173C30]">
                        <Code2 className="h-3 w-3 text-[#087A55]" />
                        {language}
                      </span>
                      <span className="rounded border border-[#C8E4D3] bg-[#DCEFE5] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#173C30]">
                        {actionType}
                      </span>
                      <span className="text-[11px] text-[#668276]">{createdAt}</span>
                    </div>
                    {snippet && (
                      <p className="truncate font-mono text-xs text-[#668276]">
                        {snippet}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {onSelectHistoryItem && (
                      <button
                        type="button"
                        onClick={() => onSelectHistoryItem(entry)}
                        disabled={deletingId === entry.id}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#087A55] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#065E43] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Open</span>
                      </button>
                    )}

                    {onDeleteHistoryItem && entry.id !== undefined && entry.id !== null && (
                      confirmDeleteId === entry.id ? (
                        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#DC2626]/30 bg-[#FFFFFF] px-2.5 py-1.5">
                          <span className="text-[11px] font-medium text-[#173C30]">
                            Are you sure you want to delete this record?
                          </span>
                          <button
                            type="button"
                            onClick={() => handleConfirmDelete(entry)}
                            disabled={deletingId === entry.id}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-[#DC2626] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {deletingId === entry.id ? (
                              <>
                                <Loader2 className="h-3 w-3 animate-spin" />
                                <span>Deleting...</span>
                              </>
                            ) : (
                              <span>Yes, Delete</span>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            disabled={deletingId === entry.id}
                            className="cursor-pointer rounded-md border border-[#C8E4D3] bg-[#EAF5EF] px-2.5 py-1 text-[11px] font-medium text-[#173C30] transition-colors hover:bg-[#DCEFE5] disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError('');
                            setDeleteSuccess('');
                            setConfirmDeleteId(entry.id);
                          }}
                          disabled={deletingId !== null}
                          aria-label={`Delete history record ${entry.id}`}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#C8E4D3] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#DC2626] transition-colors hover:border-[#DC2626]/40 hover:bg-[#DC2626]/8 disabled:cursor-not-allowed disabled:opacity-55"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
