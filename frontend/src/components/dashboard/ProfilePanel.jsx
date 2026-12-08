import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Hash,
  Mail,
  Pencil,
  Phone,
  Save,
  User,
  X,
} from 'lucide-react';
import { saveUserProfileAsync } from '../../services/authApi';
import { DEFAULT_FALLBACK_AVATAR } from '../../utils/avatarUtils';
import AvatarModal from './AvatarModal';

function buildFormState(user) {
  return {
    full_name: user?.full_name || user?.email?.split('@')[0] || '',
    email: user?.email || '',
    roll_number: user?.roll_number || '',
    phone_number: user?.phone_number || '',
  };
}

export default function ProfilePanel({ user, onUpdateUser, onBackToDashboard }) {
  const [isEditing, setIsEditing] = useState(false);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(() => buildFormState(user));
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    setForm(buildFormState(user));
  }, [user]);

  const displayName =
    user?.full_name?.trim() || user?.email?.split('@')[0] || 'Developer';
  const displayEmail = user?.email || 'Not set';
  const displayRollNumber = user?.roll_number?.trim() || '';
  const displayPhone = user?.phone_number?.trim() || '';

  const handleStartEdit = () => {
    setForm(buildFormState(user));
    setError('');
    setSavedNotice('');
    setIsEditing(true);
  };

  const handleCancel = () => {
    setForm(buildFormState(user));
    setError('');
    setIsEditing(false);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedName = form.full_name.trim();
    const trimmedEmail = form.email.trim();
    const trimmedRoll = form.roll_number.trim();
    const trimmedPhone = form.phone_number.trim();

    if (!trimmedName) {
      setError('Name cannot be empty.');
      return;
    }

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setSaving(true);
    try {
      const updatedUser = await saveUserProfileAsync({
        currentEmail: user?.email,
        full_name: trimmedName,
        email: trimmedEmail,
        roll_number: trimmedRoll,
        phone_number: trimmedPhone,
      });

      if (onUpdateUser) {
        onUpdateUser(updatedUser);
      }

      setIsEditing(false);
      setSavedNotice('Profile details saved successfully.');
    } catch (err) {
      setError(err?.message || 'Unable to save profile details.');
    } finally {
      setSaving(false);
    }
  };

  const profileFields = [
    {
      label: 'Name',
      value: displayName,
      icon: User,
      placeholder: 'Not added yet',
    },
    {
      label: 'Email',
      value: displayEmail,
      icon: Mail,
      placeholder: 'Not added yet',
    },
    {
      label: 'Roll Number',
      value: displayRollNumber,
      icon: Hash,
      placeholder: 'Not added yet',
    },
    {
      label: 'Phone Number',
      value: displayPhone,
      icon: Phone,
      placeholder: 'Not added yet',
    },
  ];

  return (
    <section className="dash-surface flex min-w-0 flex-col overflow-hidden rounded-xl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C8E4D3] bg-[#FFFFFF] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#C8E4D3] bg-[#DCEFE5]">
            <User className="h-4 w-4 text-[#087A55]" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#173C30]">User Profile</h2>
            <p className="text-[11px] text-[#668276]">
              View and manage your CodeRefine account information
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onBackToDashboard && (
            <button
              type="button"
              onClick={onBackToDashboard}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3 text-xs font-medium text-[#173C30] transition-colors hover:bg-[#DCEFE5]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Dashboard</span>
            </button>
          )}

          {!isEditing && (
            <button
              type="button"
              onClick={handleStartEdit}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#087A55] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#065E43]"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Edit Profile</span>
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="p-5 sm:p-6 space-y-5">
        {/* Identity Summary Banner (WhatsApp-style circular DP + Camera Icon) */}
        <div className="flex flex-wrap items-center gap-5 rounded-xl border border-[#C8E4D3] bg-[#DCEFE5]/65 p-4 sm:p-5">
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setAvatarModalOpen(true)}
              aria-label="Change profile picture"
              className="group relative block h-20 w-20 cursor-pointer overflow-hidden rounded-full border-2 border-[#C8E4D3] bg-[#FFFFFF] shadow-sm transition-transform hover:scale-[1.02]"
            >
              <img
                src={user?.avatar_url || DEFAULT_FALLBACK_AVATAR}
                alt={displayName}
                className="h-full w-full object-cover"
              />
            </button>
            <button
              type="button"
              onClick={() => setAvatarModalOpen(true)}
              aria-label="Edit profile picture"
              title="Change Profile Picture"
              className="absolute -bottom-0.5 -right-0.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 border-[#FFFFFF] bg-[#087A55] text-white shadow-sm transition-colors hover:bg-[#065E43]"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-base font-bold text-[#173C30]">
              {displayName}
            </h3>
            <p className="mt-0.5 truncate text-xs text-[#668276]">{displayEmail}</p>
            {displayRollNumber && (
              <span className="mt-2 inline-flex items-center gap-1 rounded-md border border-[#C8E4D3] bg-[#FFFFFF] px-2 py-0.5 font-mono text-[11px] font-medium text-[#173C30]">
                Roll No: {displayRollNumber}
              </span>
            )}
          </div>
        </div>

        {savedNotice && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-lg border border-[#087A55]/30 bg-[#087A55]/10 px-3.5 py-2.5 text-xs font-medium text-[#176B50]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#087A55]" />
            <span>{savedNotice}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/8 px-3.5 py-2.5 text-xs font-medium text-[#DC2626]"
          >
            {error}
          </div>
        )}

        {isEditing ? (
          <form onSubmit={handleSave} className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="profile-name"
                  className="block text-xs font-semibold text-[#173C30]"
                >
                  Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#087A55]" />
                  <input
                    id="profile-name"
                    type="text"
                    value={form.full_name}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, full_name: e.target.value }))
                    }
                    placeholder="Enter your full name"
                    className="h-10 w-full rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] pl-9 pr-3 text-xs text-[#173C30] placeholder-[#668276]/60 outline-none transition-colors focus:border-[#087A55] focus:bg-[#FFFFFF]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="profile-email"
                  className="block text-xs font-semibold text-[#173C30]"
                >
                  Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#087A55]" />
                  <input
                    id="profile-email"
                    type="email"
                    value={form.email}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, email: e.target.value }))
                    }
                    placeholder="Enter your email address"
                    className="h-10 w-full rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] pl-9 pr-3 text-xs text-[#173C30] placeholder-[#668276]/60 outline-none transition-colors focus:border-[#087A55] focus:bg-[#FFFFFF]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="profile-roll"
                  className="block text-xs font-semibold text-[#173C30]"
                >
                  Roll Number
                </label>
                <div className="relative">
                  <Hash className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#087A55]" />
                  <input
                    id="profile-roll"
                    type="text"
                    value={form.roll_number}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, roll_number: e.target.value }))
                    }
                    placeholder="e.g. 24501A0558"
                    className="h-10 w-full rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] pl-9 pr-3 text-xs text-[#173C30] placeholder-[#668276]/60 outline-none transition-colors focus:border-[#087A55] focus:bg-[#FFFFFF]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="profile-phone"
                  className="block text-xs font-semibold text-[#173C30]"
                >
                  Phone Number
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#087A55]" />
                  <input
                    id="profile-phone"
                    type="tel"
                    value={form.phone_number}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, phone_number: e.target.value }))
                    }
                    placeholder="e.g. +91 98765 43210"
                    className="h-10 w-full rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] pl-9 pr-3 text-xs text-[#173C30] placeholder-[#668276]/60 outline-none transition-colors focus:border-[#087A55] focus:bg-[#FFFFFF]"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#C8E4D3] pt-4">
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#C8E4D3] bg-[#FFFFFF] px-4 text-xs font-medium text-[#173C30] transition-colors hover:bg-[#DCEFE5]"
              >
                <X className="h-3.5 w-3.5" />
                <span>Cancel</span>
              </button>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#087A55] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#065E43] disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{saving ? 'Saving...' : 'Save Changes'}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {profileFields.map(({ label, value, icon: Icon, placeholder }) => (
              <div
                key={label}
                className="flex items-start gap-3 rounded-xl border border-[#C8E4D3] bg-[#EAF5EF] p-4"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#C8E4D3] bg-[#FFFFFF]">
                  <Icon className="h-4 w-4 text-[#087A55]" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#668276]">
                    {label}
                  </p>
                  <p
                    className={`mt-1 break-words text-sm font-semibold ${
                      value ? 'text-[#173C30]' : 'font-normal italic text-[#668276]'
                    }`}
                  >
                    {value || placeholder}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <AvatarModal
        open={avatarModalOpen}
        user={user}
        onClose={() => setAvatarModalOpen(false)}
        onSaved={(updatedUser) => {
          if (onUpdateUser) onUpdateUser(updatedUser);
          setSavedNotice('Profile picture updated successfully.');
        }}
      />
    </section>
  );
}
