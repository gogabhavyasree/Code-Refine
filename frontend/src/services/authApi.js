/**
 * FastAPI + SQLite Authentication Client
 *
 * Expected backend endpoints (relative to VITE_API_BASE_URL or Vite '/api' proxy):
 * - POST /auth/login           -> { email, password, remember_me } => { access_token, token_type, user }
 * - POST /auth/register        -> { full_name, email, password }   => { access_token, token_type, user }
 * - POST /auth/forgot-password -> { email }                        => { message }
 */

import { API_BASE_URL, resolveAvatarUrl } from '../config/api';

const TOKEN_STORAGE_KEY = 'coderefine_auth_token';
const USER_STORAGE_KEY = 'coderefine_auth_user';
const PROFILE_MAP_STORAGE_KEY = 'coderefine_user_profiles';

function readProfileMap() {
  try {
    const raw = window.localStorage.getItem(PROFILE_MAP_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeProfileForEmail(email, profile) {
  if (!email) return;
  try {
    const map = readProfileMap();
    map[email.toLowerCase()] = profile;
    window.localStorage.setItem(PROFILE_MAP_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Storage unavailable
  }
}

function mergeSavedProfile(user) {
  if (!user || !user.email) return user;
  const saved = readProfileMap()[user.email.toLowerCase()];
  const merged =
    saved && typeof saved === 'object'
      ? {
          ...user,
          ...saved,
        }
      : user;
  return {
    ...merged,
    avatar_url: resolveAvatarUrl(merged.avatar_url),
  };
}

/**
 * Persist or clear auth session across localStorage (Remember Me) or sessionStorage.
 */
export function saveAuthSession({ accessToken, user, rememberMe = true }) {
  clearAuthSession();
  try {
    const storage = rememberMe ? window.localStorage : window.sessionStorage;
    if (accessToken) {
      storage.setItem(TOKEN_STORAGE_KEY, accessToken);
    }
    if (user) {
      storage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    }
  } catch {
    // Storage unavailable in restricted browser context
  }
}

export function clearAuthSession() {
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(USER_STORAGE_KEY);
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    window.sessionStorage.removeItem(USER_STORAGE_KEY);
  } catch {
    // Storage unavailable
  }
}

export function getAuthSession() {
  try {
    const token =
      window.localStorage.getItem(TOKEN_STORAGE_KEY) ||
      window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
    const rawUser =
      window.localStorage.getItem(USER_STORAGE_KEY) ||
      window.sessionStorage.getItem(USER_STORAGE_KEY);

    if (!token) return null;

    const parsedUser = rawUser ? mergeSavedProfile(JSON.parse(rawUser)) : null;

    return {
      accessToken: token,
      user: parsedUser,
    };
  } catch {
    return null;
  }
}

export function updateUserProfile({
  currentEmail,
  full_name,
  email,
  roll_number,
  phone_number,
  avatar_url,
}) {
  const session = getAuthSession();
  const baseUser = session?.user || {};
  const nextName =
    full_name !== undefined
      ? String(full_name).trim()
      : baseUser.full_name || '';
  const nextEmail =
    email !== undefined ? String(email).trim() : baseUser.email || '';
  const nextRoll =
    roll_number !== undefined
      ? String(roll_number).trim()
      : baseUser.roll_number || '';
  const nextPhone =
    phone_number !== undefined
      ? String(phone_number).trim()
      : baseUser.phone_number || '';
  const nextAvatar =
    avatar_url !== undefined
      ? resolveAvatarUrl(avatar_url)
      : resolveAvatarUrl(baseUser.avatar_url || '');

  const updatedUser = {
    ...baseUser,
    full_name: nextName,
    email: nextEmail,
    roll_number: nextRoll,
    phone_number: nextPhone,
    avatar_url: nextAvatar,
  };

  try {
    const inLocal = Boolean(window.localStorage.getItem(TOKEN_STORAGE_KEY));
    const inSession = Boolean(window.sessionStorage.getItem(TOKEN_STORAGE_KEY));
    const storage = inSession && !inLocal ? window.sessionStorage : window.localStorage;
    storage.setItem(USER_STORAGE_KEY, JSON.stringify(updatedUser));

    const persistedProfile = {
      full_name: updatedUser.full_name,
      email: updatedUser.email,
      roll_number: updatedUser.roll_number,
      phone_number: updatedUser.phone_number,
      avatar_url: updatedUser.avatar_url,
    };
    writeProfileForEmail(updatedUser.email, persistedProfile);
    if (currentEmail && currentEmail.toLowerCase() !== updatedUser.email.toLowerCase()) {
      writeProfileForEmail(currentEmail, persistedProfile);
    }
  } catch {
    // Storage unavailable
  }

  return updatedUser;
}

const PASSWORD_MAP_STORAGE_KEY = 'coderefine_user_passwords';

export async function changeUserPassword({ currentPassword, newPassword }) {
  const session = getAuthSession();
  const email = session?.user?.email;

  if (!newPassword || newPassword.length < 6) {
    throw new Error('New password must be at least 6 characters long.');
  }

  try {
    const raw = window.localStorage.getItem(PASSWORD_MAP_STORAGE_KEY);
    const map = raw ? JSON.parse(raw) : {};
    const key = (email || '').toLowerCase();
    if (key && map[key] && currentPassword !== map[key]) {
      throw new Error('Current password is incorrect.');
    }
    if (key) {
      map[key] = newPassword;
      window.localStorage.setItem(PASSWORD_MAP_STORAGE_KEY, JSON.stringify(map));
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('Current password')) {
      throw err;
    }
  }

  return { message: 'Password updated successfully.' };
}

export function deleteUserAccount(email) {
  try {
    if (email) {
      const map = readProfileMap();
      delete map[email.toLowerCase()];
      window.localStorage.setItem(PROFILE_MAP_STORAGE_KEY, JSON.stringify(map));

      const rawPw = window.localStorage.getItem(PASSWORD_MAP_STORAGE_KEY);
      if (rawPw) {
        const pwMap = JSON.parse(rawPw);
        delete pwMap[email.toLowerCase()];
        window.localStorage.setItem(PASSWORD_MAP_STORAGE_KEY, JSON.stringify(pwMap));
      }
    }
    window.localStorage.removeItem('coderefine_notification_prefs');
  } catch {
    // Storage unavailable
  }
  clearAuthSession();
}

export function signOutAllDevices() {
  try {
    window.localStorage.setItem('coderefine_signout_epoch', String(Date.now()));
  } catch {
    // Storage unavailable
  }
  clearAuthSession();
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Unable to read image data.'));
    reader.readAsDataURL(blob);
  });
}

export async function fetchUserProfileFromBackend(email) {
  if (!email) return null;
  try {
    const res = await fetch(
      `${API_BASE_URL}/profile?email=${encodeURIComponent(email)}`
    );
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    const profile = data?.profile;
    if (!profile) return null;
    return updateUserProfile({
      currentEmail: email,
      full_name: profile.full_name || undefined,
      email: profile.email || email,
      roll_number: profile.roll_number,
      phone_number: profile.phone_number,
      avatar_url: profile.avatar_url,
    });
  } catch {
    return null;
  }
}

export async function saveUserProfileAsync({
  currentEmail,
  full_name,
  email,
  roll_number,
  phone_number,
  avatar_url,
}) {
  const updatedUser = updateUserProfile({
    currentEmail,
    full_name,
    email,
    roll_number,
    phone_number,
    avatar_url,
  });

  try {
    const res = await fetch(`${API_BASE_URL}/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: updatedUser.email,
        full_name: updatedUser.full_name,
        roll_number: updatedUser.roll_number,
        phone_number: updatedUser.phone_number,
        avatar_url: updatedUser.avatar_url,
      }),
    });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      if (data?.profile) {
        return updateUserProfile({
          currentEmail: updatedUser.email,
          ...data.profile,
        });
      }
    }
  } catch {
    // Offline fallback already persisted locally
  }
  return updatedUser;
}

export async function uploadUserAvatarBlob({ email, blob, mimeType }) {
  if (!email) {
    throw new Error('User email is required to upload profile picture.');
  }

  try {
    const res = await fetch(
      `${API_BASE_URL}/profile/avatar?email=${encodeURIComponent(email)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': mimeType || blob.type || 'image/jpeg',
        },
        body: blob,
      }
    );

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.detail || `Failed to upload profile picture (${res.status}).`);
    }

    const avatarUrl = resolveAvatarUrl(data?.avatar_url);
    if (!avatarUrl) {
      throw new Error('Server did not return uploaded avatar URL.');
    }

    return updateUserProfile({
      currentEmail: email,
      avatar_url: avatarUrl,
    });
  } catch (err) {
    if (err instanceof TypeError) {
      // Only fall back to local storage Data URL when backend is unreachable
      const dataUrl = await blobToDataUrl(blob);
      return updateUserProfile({
        currentEmail: email,
        avatar_url: dataUrl,
      });
    }
    throw err;
  }
}

async function requestFastApi(path, payload) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : null;

  if (!response.ok) {
    const errorMessage =
      data?.detail || data?.message || `Request failed (${response.status})`;
    const error = new Error(
      typeof errorMessage === 'string'
        ? errorMessage
        : 'Unable to process authentication request.'
    );
    error.status = response.status;
    throw error;
  }

  return data;
}

/**
 * Determine whether an error indicates the backend server isn't attached yet
 * (e.g., ECONNREFUSED via Vite proxy -> 500/502/504, or missing /api route -> 404).
 */
function isBackendOfflineError(err) {
  if (!err) return false;
  if (err.name === 'TypeError') return true;
  return [404, 405, 500, 502, 503, 504].includes(err.status);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function logoutUser(session) {
  const token = session?.accessToken;
  const email = session?.user?.email;
  clearAuthSession();
  if (!token && !email) return;
  try {
    await requestFastApi('/auth/logout', {
      token: token || null,
      email: email || null,
    });
  } catch {
    // Best-effort logout notification; backend timeout will also clean up
  }
}

export async function loginUser({ email, password, rememberMe }) {
  try {
    const data = await requestFastApi('/auth/login', {
      email,
      password,
      remember_me: rememberMe,
    });
    const session = {
      accessToken: data.access_token,
      user: mergeSavedProfile(
        data.user || { email, full_name: email.split('@')[0] }
      ),
      mode: 'fastapi',
    };
    saveAuthSession({ ...session, rememberMe });
    return session;
  } catch (err) {
    if (!isBackendOfflineError(err)) {
      throw err;
    }

    // Graceful preview mode when FastAPI backend is not running yet
    await sleep(650);
    const session = {
      accessToken: `preview_jwt_${btoa(email).slice(0, 16)}`,
      user: mergeSavedProfile({
        email,
        full_name: email.split('@')[0],
      }),
      mode: 'preview',
    };
    saveAuthSession({ ...session, rememberMe });
    return session;
  }
}

export async function signupUser({ fullName, email, password }) {
  try {
    const data = await requestFastApi('/auth/register', {
      full_name: fullName,
      email,
      password,
    });
    const session = {
      accessToken: data.access_token || null,
      user: data.user || { email, full_name: fullName },
      mode: 'fastapi',
    };
    if (session.accessToken) {
      saveAuthSession({ ...session, rememberMe: true });
    }
    return session;
  } catch (err) {
    if (!isBackendOfflineError(err)) {
      throw err;
    }

    await sleep(750);
    const session = {
      accessToken: `preview_jwt_${btoa(email).slice(0, 16)}`,
      user: {
        email,
        full_name: fullName,
      },
      mode: 'preview',
    };
    saveAuthSession({ ...session, rememberMe: true });
    return session;
  }
}

export async function requestPasswordReset({ email }) {
  try {
    const data = await requestFastApi('/auth/forgot-password', { email });
    return {
      message:
        data?.message ||
        'If an account exists for that email, a reset link has been sent.',
      mode: 'fastapi',
    };
  } catch (err) {
    if (!isBackendOfflineError(err)) {
      throw err;
    }

    await sleep(650);
    return {
      message:
        'Password reset instructions have been prepared (preview mode — connect FastAPI /api/auth/forgot-password to send real emails).',
      mode: 'preview',
    };
  }
}
