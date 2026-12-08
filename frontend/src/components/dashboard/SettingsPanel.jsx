import { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  KeyRound,
  LogOut,
  Mail,
  Pencil,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import {
  changeUserPassword,
  deleteUserAccount,
  saveUserProfileAsync,
  signOutAllDevices,
} from '../../services/authApi';

function ToggleSwitch({ id, checked, onChange, label }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-200 ${
        checked
          ? 'border-[#087A55] bg-[#087A55]'
          : 'border-[#C8E4D3] bg-[#DCEFE5]'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-[#FFFFFF] shadow-xs transition-transform duration-200 ${
          checked ? 'translate-x-5' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

function ConfirmPopup({
  open,
  title,
  message,
  confirmLabel,
  loading,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#173C30]/35 p-4 backdrop-blur-[1px]"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#C8E4D3] bg-[#FFFFFF] p-5 shadow-lg">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DC2626]/25 bg-[#DC2626]/8">
            <AlertTriangle className="h-4 w-4 text-[#DC2626]" />
          </div>
          <div className="min-w-0 flex-1">
            <h3
              id="confirm-dialog-title"
              className="text-sm font-semibold text-[#173C30]"
            >
              {title}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#668276]">
              {message}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="cursor-pointer rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3.5 py-2 text-xs font-medium text-[#173C30] transition-colors hover:bg-[#DCEFE5] disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="cursor-pointer rounded-lg bg-[#DC2626] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function SettingsPanel({
  user,
  notifications,
  onUpdateNotifications,
  onUpdateUser,
  onClearReviewHistory,
  onLogout,
}) {
  const displayName = user?.full_name || user?.email?.split('@')[0] || 'Developer';
  const displayEmail = user?.email || 'developer@coderefine.ai';

  // Account Settings inline states
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(displayName);

  const [editingEmail, setEditingEmail] = useState(false);
  const [emailInput, setEmailInput] = useState(displayEmail);

  const [editingPassword, setEditingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Privacy & confirmation modals
  const [showPrivacyInfo, setShowPrivacyInfo] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null); // 'delete-account' | 'clear-history' | null
  const [actionLoading, setActionLoading] = useState(false);

  // Feedback banners
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const showStatus = (msg) => {
    setErrorMessage('');
    setStatusMessage(msg);
  };

  const showError = (msg) => {
    setStatusMessage('');
    setErrorMessage(msg);
  };

  const handleSaveName = async (e) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) {
      showError('Name cannot be empty.');
      return;
    }
    const updated = await saveUserProfileAsync({
      currentEmail: user?.email,
      full_name: trimmed,
    });
    if (onUpdateUser) onUpdateUser(updated);
    setEditingName(false);
    showStatus('Name updated successfully.');
  };

  const handleSaveEmail = async (e) => {
    e.preventDefault();
    const trimmed = emailInput.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      showError('Please enter a valid email address.');
      return;
    }
    const updated = await saveUserProfileAsync({
      currentEmail: user?.email,
      email: trimmed,
    });
    if (onUpdateUser) onUpdateUser(updated);
    setEditingEmail(false);
    showStatus('Email updated successfully.');
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 6) {
      showError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      showError('New password and confirmation do not match.');
      return;
    }
    try {
      await changeUserPassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setEditingPassword(false);
      showStatus('Password changed successfully.');
    } catch (err) {
      showError(err?.message || 'Unable to update password.');
    }
  };

  const handleConfirmPopup = async () => {
    if (!confirmAction || actionLoading) return;
    setActionLoading(true);
    try {
      if (confirmAction === 'clear-history') {
        if (onClearReviewHistory) {
          await onClearReviewHistory();
        }
        setConfirmAction(null);
        showStatus('All review history has been cleared.');
      } else if (confirmAction === 'delete-account') {
        deleteUserAccount(user?.email);
        setConfirmAction(null);
        if (onLogout) onLogout();
      }
    } catch (err) {
      setConfirmAction(null);
      showError(err?.message || 'Action could not be completed.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSignOutAll = () => {
    signOutAllDevices();
    if (onLogout) onLogout();
  };

  const notificationRows = [
    {
      key: 'reviewCompletion',
      label: 'Review Completion Notifications',
      description: 'Notify when an AI code review finishes analyzing your code.',
      checked: Boolean(notifications?.reviewCompletion),
    },
    {
      key: 'optimizationCompletion',
      label: 'Optimization Completion Notifications',
      description: 'Notify when optimized code and complexity results are ready.',
      checked: Boolean(notifications?.optimizationCompletion),
    },
    {
      key: 'importantUpdates',
      label: 'Important Updates',
      description: 'Receive critical workspace, security, and rate-limit notices.',
      checked: Boolean(notifications?.importantUpdates),
    },
  ];

  return (
    <div className="space-y-6">
      {statusMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-xl border border-[#087A55]/30 bg-[#FFFFFF] px-4 py-3 text-xs font-medium text-[#176B50] shadow-xs"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#087A55]" />
            <span>{statusMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage('')}
            className="cursor-pointer text-[11px] underline hover:opacity-80"
          >
            Dismiss
          </button>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-xl border border-[#DC2626]/30 bg-[#FFFFFF] px-4 py-3 text-xs font-medium text-[#DC2626] shadow-xs"
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage('')}
            className="cursor-pointer text-[11px] underline hover:opacity-80"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 1. Account Settings */}
      <section className="dash-surface rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-3 border-b border-[#C8E4D3] pb-3.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#C8E4D3] bg-[#DCEFE5]">
            <User className="h-4 w-4 text-[#087A55]" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#173C30]">Account Settings</h2>
            <p className="text-xs text-[#668276]">
              Manage your name, email address, password, and account status
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {/* Edit Name */}
          <div className="rounded-xl border border-[#C8E4D3] bg-[#EAF5EF] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#173C30]">Edit Name</p>
                <p className="mt-0.5 text-xs text-[#668276]">{displayName}</p>
              </div>
              {!editingName && (
                <button
                  type="button"
                  onClick={() => {
                    setNameInput(displayName);
                    setEditingName(true);
                    setErrorMessage('');
                  }}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#C8E4D3] bg-[#FFFFFF] px-3 text-xs font-medium text-[#173C30] transition-colors hover:border-[#087A55] hover:bg-[#DCEFE5]"
                >
                  <Pencil className="h-3.5 w-3.5 text-[#087A55]" />
                  <span>Edit Name</span>
                </button>
              )}
            </div>

            {editingName && (
              <form
                onSubmit={handleSaveName}
                className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#C8E4D3] pt-3"
              >
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Enter your name"
                  aria-label="Full Name"
                  className="h-9 min-w-[200px] flex-1 rounded-lg border border-[#C8E4D3] bg-[#FFFFFF] px-3 text-xs text-[#173C30] outline-none focus:border-[#087A55]"
                />
                <button
                  type="submit"
                  className="h-9 cursor-pointer rounded-lg bg-[#087A55] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#065E43]"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditingName(false)}
                  className="h-9 cursor-pointer rounded-lg border border-[#C8E4D3] bg-[#FFFFFF] px-3 text-xs font-medium text-[#173C30] hover:bg-[#DCEFE5]"
                >
                  Cancel
                </button>
              </form>
            )}
          </div>

          {/* Change Email */}
          <div className="rounded-xl border border-[#C8E4D3] bg-[#EAF5EF] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#173C30]">Change Email</p>
                <p className="mt-0.5 font-mono text-xs text-[#668276]">
                  {displayEmail}
                </p>
              </div>
              {!editingEmail && (
                <button
                  type="button"
                  onClick={() => {
                    setEmailInput(displayEmail);
                    setEditingEmail(true);
                    setErrorMessage('');
                  }}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#C8E4D3] bg-[#FFFFFF] px-3 text-xs font-medium text-[#173C30] transition-colors hover:border-[#087A55] hover:bg-[#DCEFE5]"
                >
                  <Mail className="h-3.5 w-3.5 text-[#087A55]" />
                  <span>Change Email</span>
                </button>
              )}
            </div>

            {editingEmail && (
              <form
                onSubmit={handleSaveEmail}
                className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#C8E4D3] pt-3"
              >
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="Enter new email"
                  aria-label="Email Address"
                  className="h-9 min-w-[200px] flex-1 rounded-lg border border-[#C8E4D3] bg-[#FFFFFF] px-3 text-xs text-[#173C30] outline-none focus:border-[#087A55]"
                />
                <button
                  type="submit"
                  className="h-9 cursor-pointer rounded-lg bg-[#087A55] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#065E43]"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditingEmail(false)}
                  className="h-9 cursor-pointer rounded-lg border border-[#C8E4D3] bg-[#FFFFFF] px-3 text-xs font-medium text-[#173C30] hover:bg-[#DCEFE5]"
                >
                  Cancel
                </button>
              </form>
            )}
          </div>

          {/* Change Password */}
          <div className="rounded-xl border border-[#C8E4D3] bg-[#EAF5EF] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#173C30]">Change Password</p>
                <p className="mt-0.5 text-xs text-[#668276]">
                  Update your account password to keep your workspace secure
                </p>
              </div>
              {!editingPassword && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingPassword(true);
                    setErrorMessage('');
                  }}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#C8E4D3] bg-[#FFFFFF] px-3 text-xs font-medium text-[#173C30] transition-colors hover:border-[#087A55] hover:bg-[#DCEFE5]"
                >
                  <KeyRound className="h-3.5 w-3.5 text-[#087A55]" />
                  <span>Change Password</span>
                </button>
              )}
            </div>

            {editingPassword && (
              <form
                onSubmit={handleSavePassword}
                className="mt-3 space-y-2.5 border-t border-[#C8E4D3] pt-3"
              >
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Current password"
                    aria-label="Current password"
                    className="h-9 rounded-lg border border-[#C8E4D3] bg-[#FFFFFF] px-3 text-xs text-[#173C30] outline-none focus:border-[#087A55]"
                  />
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password (min 6 chars)"
                    aria-label="New password"
                    className="h-9 rounded-lg border border-[#C8E4D3] bg-[#FFFFFF] px-3 text-xs text-[#173C30] outline-none focus:border-[#087A55]"
                  />
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    aria-label="Confirm new password"
                    className="h-9 rounded-lg border border-[#C8E4D3] bg-[#FFFFFF] px-3 text-xs text-[#173C30] outline-none focus:border-[#087A55]"
                  />
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPassword(false);
                      setCurrentPassword('');
                      setNewPassword('');
                      setConfirmPassword('');
                    }}
                    className="h-8 cursor-pointer rounded-lg border border-[#C8E4D3] bg-[#FFFFFF] px-3 text-xs font-medium text-[#173C30] hover:bg-[#DCEFE5]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-8 cursor-pointer rounded-lg bg-[#087A55] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#065E43]"
                  >
                    Update Password
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Delete Account */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DC2626]/25 bg-[#DC2626]/5 p-4">
            <div>
              <p className="text-xs font-semibold text-[#173C30]">Delete Account</p>
              <p className="mt-0.5 text-xs text-[#668276]">
                Permanently remove your local profile data and sign out
              </p>
            </div>
            <button
              type="button"
              onClick={() => setConfirmAction('delete-account')}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#DC2626]/35 bg-[#FFFFFF] px-3 text-xs font-semibold text-[#DC2626] transition-colors hover:bg-[#DC2626]/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete Account</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. Notifications */}
      <section className="dash-surface rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-3 border-b border-[#C8E4D3] pb-3.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#C8E4D3] bg-[#DCEFE5]">
            <Bell className="h-4 w-4 text-[#087A55]" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#173C30]">Notifications</h2>
            <p className="text-xs text-[#668276]">
              Choose which completion and workspace alerts you want to see
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {notificationRows.map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between gap-4 rounded-xl border border-[#C8E4D3] bg-[#EAF5EF] px-4 py-3.5"
            >
              <div className="min-w-0">
                <label
                  htmlFor={`notif-${item.key}`}
                  className="block cursor-pointer text-xs font-semibold text-[#173C30]"
                >
                  {item.label}
                </label>
                <p className="mt-0.5 text-xs text-[#668276]">{item.description}</p>
              </div>
              <ToggleSwitch
                id={`notif-${item.key}`}
                checked={item.checked}
                label={item.label}
                onChange={(nextValue) => {
                  if (onUpdateNotifications) {
                    onUpdateNotifications({ [item.key]: nextValue });
                  }
                  showStatus(
                    `${item.label} ${nextValue ? 'enabled' : 'disabled'}.`
                  );
                }}
              />
            </div>
          ))}
        </div>
      </section>

      {/* 3. Privacy & Security */}
      <section className="dash-surface rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-3 border-b border-[#C8E4D3] pb-3.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#C8E4D3] bg-[#DCEFE5]">
            <ShieldCheck className="h-4 w-4 text-[#087A55]" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#173C30]">
              Privacy &amp; Security
            </h2>
            <p className="text-xs text-[#668276]">
              Control your stored review records, privacy details, and active sessions
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {/* Clear Review History */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C8E4D3] bg-[#EAF5EF] p-4">
            <div>
              <p className="text-xs font-semibold text-[#173C30]">
                Clear Review History
              </p>
              <p className="mt-0.5 text-xs text-[#668276]">
                Permanently remove all saved Code Review records from SQLite
              </p>
            </div>
            <button
              type="button"
              onClick={() => setConfirmAction('clear-history')}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#DC2626]/35 bg-[#FFFFFF] px-3 text-xs font-semibold text-[#DC2626] transition-colors hover:bg-[#DC2626]/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear Review History</span>
            </button>
          </div>

          {/* Privacy Information */}
          <div className="rounded-xl border border-[#C8E4D3] bg-[#EAF5EF] p-4">
            <button
              type="button"
              onClick={() => setShowPrivacyInfo((prev) => !prev)}
              aria-expanded={showPrivacyInfo}
              className="flex w-full cursor-pointer items-center justify-between gap-3 text-left"
            >
              <div className="flex items-center gap-2.5">
                <Info className="h-4 w-4 shrink-0 text-[#087A55]" />
                <div>
                  <p className="text-xs font-semibold text-[#173C30]">
                    Privacy Information
                  </p>
                  <p className="mt-0.5 text-xs text-[#668276]">
                    How CodeRefine processes your source code and stores review data
                  </p>
                </div>
              </div>
              {showPrivacyInfo ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-[#668276]" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-[#668276]" />
              )}
            </button>

            {showPrivacyInfo && (
              <div className="mt-3 space-y-1.5 border-t border-[#C8E4D3] pt-3 text-xs leading-relaxed text-[#668276]">
                <p>
                  • Code submitted for review or optimization is processed via the local
                  FastAPI backend and Groq AI exclusively to return your requested analysis.
                </p>
                <p>
                  • API credentials remain on the backend environment and are never exposed
                  in browser code.
                </p>
                <p>
                  • Saved review records are stored locally in SQLite and can be deleted
                  individually or cleared at any time.
                </p>
              </div>
            )}
          </div>

          {/* Sign Out from All Devices */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C8E4D3] bg-[#EAF5EF] p-4">
            <div>
              <p className="text-xs font-semibold text-[#173C30]">
                Sign Out from All Devices
              </p>
              <p className="mt-0.5 text-xs text-[#668276]">
                Invalidate current workspace tokens and log out immediately
              </p>
            </div>
            <button
              type="button"
              onClick={handleSignOutAll}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#087A55] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#065E43]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out Everywhere</span>
            </button>
          </div>
        </div>
      </section>

      <ConfirmPopup
        open={confirmAction === 'clear-history'}
        title="Clear Review History"
        message="Are you sure you want to clear all review history? This permanently removes all saved Code Review records from the database."
        confirmLabel="Clear History"
        loading={actionLoading}
        onConfirm={handleConfirmPopup}
        onCancel={() => setConfirmAction(null)}
      />

      <ConfirmPopup
        open={confirmAction === 'delete-account'}
        title="Delete Account"
        message="Are you sure you want to delete your account? This will remove your saved profile settings and sign you out of CodeRefine."
        confirmLabel="Delete Account"
        loading={actionLoading}
        onConfirm={handleConfirmPopup}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
