import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, LogOut, Menu } from 'lucide-react';
import { fetchUserProfileFromBackend } from '../../services/authApi';
import { DEFAULT_FALLBACK_AVATAR } from '../../utils/avatarUtils';
import {
  clearReviewHistory,
  DEFAULT_ANALYSIS_OPTIONS,
  deleteReviewHistoryItem,
  fetchOptimizationHistory,
  fetchReviewHistory,
  normalizeAnalysisResult,
  optimizeCode,
  reviewCode,
} from '../../services/codeRefineApi';
import CodeConverterPanel from './CodeConverterPanel';
import CodeEditorPanel from './CodeEditorPanel';
import DashboardOverview from './DashboardOverview';
import HistoryPanel from './HistoryPanel';
import OptimizationPanel from './OptimizationPanel';
import ProfilePanel from './ProfilePanel';
import ResultsPanel from './ResultsPanel';
import SettingsPanel from './SettingsPanel';
import Sidebar from './Sidebar';

const NOTIFICATION_STORAGE_KEY = 'coderefine_notification_prefs';

function loadNotificationPrefs() {
  const defaults = {
    reviewCompletion: true,
    optimizationCompletion: true,
    importantUpdates: true,
  };
  try {
    const raw = window.localStorage.getItem(NOTIFICATION_STORAGE_KEY);
    if (!raw) return defaults;
    return { ...defaults, ...JSON.parse(raw) };
  } catch {
    return defaults;
  }
}

export default function DashboardPage({ session, onLogout, onUpdateUser }) {
  const [activeSection, setActiveSection] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [preferences] = useState({
    defaultLanguage: 'Python',
    fontSize: 'sm',
    showLineNumbers: true,
  });

  const [notifications, setNotifications] = useState(loadNotificationPrefs);
  const [completionNotice, setCompletionNotice] = useState('');

  const [code, setCode] = useState('');
  const [language, setLanguage] = useState(preferences.defaultLanguage);
  const [analysisOptions, setAnalysisOptions] = useState(DEFAULT_ANALYSIS_OPTIONS);
  const [validationError, setValidationError] = useState('');

  // Separate states for Code Review vs Code Optimization
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewResult, setReviewResult] = useState(null);
  const [reviewError, setReviewError] = useState('');
  const [reviewIsRateLimit, setReviewIsRateLimit] = useState(false);

  const [optimizationLoading, setOptimizationLoading] = useState(false);
  const [optimizationResult, setOptimizationResult] = useState(null);
  const [optimizationError, setOptimizationError] = useState('');
  const [optimizationIsRateLimit, setOptimizationIsRateLimit] = useState(false);

  // Synchronous locks to prevent duplicate simultaneous API requests
  const reviewInFlightRef = useRef(false);
  const optimizeInFlightRef = useRef(false);

  // Review History & Dashboard analytics stats
  const [historyItems, setHistoryItems] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [optimizationItems, setOptimizationItems] = useState([]);

  const user = session?.user;
  const displayName = user?.full_name || user?.email?.split('@')[0] || 'Developer';

  const loadReviewHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const items = await fetchReviewHistory();
      setHistoryItems(items);
    } catch (err) {
      setHistoryError(err.message || 'Failed to fetch review history.');
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const loadOptimizationStats = useCallback(async () => {
    try {
      const items = await fetchOptimizationHistory();
      setOptimizationItems(items);
    } catch {
      // Non-blocking dashboard stats fetch
    }
  }, []);

  useEffect(() => {
    loadReviewHistory();
    loadOptimizationStats();
  }, [loadReviewHistory, loadOptimizationStats]);

  useEffect(() => {
    if (!user?.email) return;
    let cancelled = false;
    fetchUserProfileFromBackend(user.email).then((syncedUser) => {
      if (!cancelled && syncedUser && onUpdateUser) {
        onUpdateUser(syncedUser);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [user?.email]);

  const handleRunReview = async () => {
    if (reviewInFlightRef.current || optimizeInFlightRef.current) return;

    setValidationError('');
    setReviewError('');
    setReviewIsRateLimit(false);

    if (!code.trim()) {
      setValidationError(
        `Please enter or paste ${language} code before running review.`
      );
      setActiveSection('editor');
      return;
    }

    if (analysisOptions.length === 0) {
      setValidationError(
        'Please select at least one analysis option before running Review Code.'
      );
      setActiveSection('editor');
      return;
    }

    reviewInFlightRef.current = true;
    setActiveSection('review');
    setReviewLoading(true);
    try {
      const result = await reviewCode({ code, language, analysisOptions });
      setReviewResult(result);
      loadReviewHistory();
      if (notifications.reviewCompletion) {
        setCompletionNotice('Code Review completed.');
        setTimeout(() => setCompletionNotice(''), 3500);
      }
    } catch (err) {
      const isRateLimit = Boolean(
        err?.isRateLimit ||
          err?.status === 429 ||
          (err?.message || '').toLowerCase().includes('rate limit')
      );
      setReviewIsRateLimit(isRateLimit);
      setReviewError(
        err.message || 'Unable to complete code review. Please try again.'
      );
    } finally {
      reviewInFlightRef.current = false;
      setReviewLoading(false);
    }
  };

  const handleRunOptimize = async () => {
    if (optimizeInFlightRef.current || reviewInFlightRef.current) return;

    setValidationError('');
    setOptimizationError('');
    setOptimizationIsRateLimit(false);

    if (!code.trim()) {
      setValidationError(
        `Please enter or paste ${language} code before running optimization.`
      );
      setActiveSection('editor');
      return;
    }

    optimizeInFlightRef.current = true;
    setActiveSection('optimize');
    setOptimizationLoading(true);
    try {
      const result = await optimizeCode({ code, language });
      setOptimizationResult({
        ...result,
        originalCode: result.originalCode || code,
      });
      loadOptimizationStats();
      if (notifications.optimizationCompletion) {
        setCompletionNotice('Code Optimization completed.');
        setTimeout(() => setCompletionNotice(''), 3500);
      }
    } catch (err) {
      const isRateLimit = Boolean(
        err?.isRateLimit ||
          err?.status === 429 ||
          (err?.message || '').toLowerCase().includes('rate limit')
      );
      setOptimizationIsRateLimit(isRateLimit);
      setOptimizationError(
        err.message || 'Unable to complete code optimization. Please try again.'
      );
    } finally {
      optimizeInFlightRef.current = false;
      setOptimizationLoading(false);
    }
  };

  const handleSelectReviewHistoryItem = (entry) => {
    if (typeof entry.code === 'string') {
      setCode(entry.code);
    }
    if (entry.language) {
      setLanguage(entry.language);
    }
    setReviewResult(normalizeAnalysisResult(entry, 'review'));
    setReviewError('');
    setValidationError('');
    setActiveSection('review');
  };

  const handleDeleteReviewHistoryItem = async (entry) => {
    await deleteReviewHistoryItem(entry.id);
    setHistoryItems((prev) => prev.filter((item) => item.id !== entry.id));
  };

  const handleClearReviewHistory = async () => {
    await clearReviewHistory();
    setHistoryItems([]);
    setReviewResult(null);
  };

  const handleUpdateNotifications = (patch) => {
    setNotifications((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(NOTIFICATION_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Storage unavailable
      }
      return next;
    });
  };

  const activeLoadingAction = reviewLoading
    ? 'review'
    : optimizationLoading
    ? 'optimize'
    : null;

  return (
    <div className="flex min-h-screen bg-[#EAF5EF] text-[#173C30]">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        user={user}
        onLogout={onLogout}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 border-b border-[#C8E4D3] bg-[#FFFFFF]/95 px-4 py-3.5 backdrop-blur-xs sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="mt-0.5 rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] p-1.5 text-[#173C30] hover:bg-[#DCEFE5] lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>

              <div>
                <h1 className="text-lg font-bold tracking-tight text-[#173C30] sm:text-xl">
                  Welcome to CodeRefine
                </h1>
                <p className="mt-0.5 text-xs text-[#668276]">
                  Analyze, improve, and optimize your code with Generative AI.
                </p>
              </div>
            </div>

            {/* User Profile & Logout */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveSection('profile')}
                aria-label="Open Profile page"
                className={`flex cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-1.5 transition-colors ${
                  activeSection === 'profile'
                    ? 'border-[#087A55] bg-[#DCEFE5] text-[#173C30]'
                    : 'border-[#C8E4D3] bg-[#EAF5EF] text-[#173C30] hover:border-[#087A55] hover:bg-[#DCEFE5]'
                }`}
              >
                <img
                  src={user?.avatar_url || DEFAULT_FALLBACK_AVATAR}
                  alt={displayName}
                  className="h-5 w-5 rounded-full border border-[#C8E4D3] bg-[#FFFFFF] object-cover"
                />
                <span className="max-w-[140px] truncate text-xs font-medium text-[#173C30]">
                  {displayName}
                </span>
              </button>

              <button
                type="button"
                onClick={onLogout}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#C8E4D3] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#173C30] transition-colors hover:border-[#DC2626]/40 hover:bg-[#DC2626]/8 hover:text-[#DC2626]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Workspace Body */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-4 sm:px-5 lg:px-6">
          <div className="space-y-4">
            {completionNotice && (
              <div
                role="status"
                className="flex items-center justify-between gap-2 rounded-xl border border-[#087A55]/30 bg-[#FFFFFF] px-4 py-2.5 text-xs font-medium text-[#176B50] shadow-xs"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#087A55]" />
                  <span>{completionNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setCompletionNotice('')}
                  className="cursor-pointer text-[11px] underline hover:opacity-80"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* 1. Dashboard Overview */}
            {activeSection === 'dashboard' && (
              <DashboardOverview
                displayName={displayName}
                historyItems={historyItems}
                optimizationItems={optimizationItems}
                onStartReviewing={() => setActiveSection('editor')}
                onNavigate={setActiveSection}
              />
            )}

            {/* Code Editor View (opened from Start Reviewing / Quick Actions / Code Editor) */}
            {activeSection === 'editor' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setActiveSection('dashboard')}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-[#C8E4D3] bg-[#FFFFFF] px-3 text-xs font-medium text-[#173C30] transition-colors hover:bg-[#DCEFE5]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Back to Dashboard</span>
                  </button>
                </div>

                <CodeEditorPanel
                  code={code}
                  onChangeCode={(val) => {
                    setCode(val);
                    if (validationError) setValidationError('');
                  }}
                  language={language}
                  onChangeLanguage={setLanguage}
                  analysisOptions={analysisOptions}
                  onChangeAnalysisOptions={(nextOptions) => {
                    setAnalysisOptions(nextOptions);
                    if (validationError) setValidationError('');
                  }}
                  onReview={handleRunReview}
                  onOptimize={handleRunOptimize}
                  loadingAction={activeLoadingAction}
                  validationError={validationError}
                  showLineNumbers={preferences.showLineNumbers}
                  fontSize={preferences.fontSize}
                  primaryMode="both"
                  fullPage
                />
              </div>
            )}

            {/* 2. Code Review: Results, Bugs, Errors, Code Quality Issues & AI Explanations */}
            {activeSection === 'review' && (
              <ResultsPanel
                result={reviewResult}
                loading={reviewLoading}
                error={reviewError}
                isRateLimit={reviewIsRateLimit}
                hasEditorCode={Boolean(code.trim())}
                onRunReview={handleRunReview}
                onOpenEditor={() => setActiveSection('editor')}
              />
            )}

            {/* 3. Code Optimization: Original Code, Optimized Code, Complexity & Suggestions */}
            {activeSection === 'optimize' && (
              <OptimizationPanel
                result={optimizationResult}
                loading={optimizationLoading}
                error={optimizationError}
                isRateLimit={optimizationIsRateLimit}
                hasEditorCode={Boolean(code.trim())}
                onRunOptimize={handleRunOptimize}
                onOpenEditor={() => setActiveSection('editor')}
                onApplyOptimizedCode={(optimized) => {
                  setCode(optimized);
                  setActiveSection('editor');
                }}
              />
            )}

            {/* Code Converter */}
            {activeSection === 'convert' && (
              <CodeConverterPanel
                showLineNumbers={preferences.showLineNumbers}
                fontSize={preferences.fontSize}
              />
            )}

            {/* 4. Review History: Strictly Code Review Records Only */}
            {activeSection === 'history' && (
              <HistoryPanel
                items={historyItems}
                loading={historyLoading}
                error={historyError}
                onRefresh={loadReviewHistory}
                onSelectHistoryItem={handleSelectReviewHistoryItem}
                onDeleteHistoryItem={handleDeleteReviewHistoryItem}
              />
            )}

            {/* Settings */}
            {activeSection === 'settings' && (
              <SettingsPanel
                user={user}
                notifications={notifications}
                onUpdateNotifications={handleUpdateNotifications}
                onUpdateUser={onUpdateUser}
                onClearReviewHistory={handleClearReviewHistory}
                onLogout={onLogout}
              />
            )}

            {/* Profile */}
            {activeSection === 'profile' && (
              <ProfilePanel
                user={user}
                onUpdateUser={onUpdateUser}
                onBackToDashboard={() => setActiveSection('dashboard')}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
