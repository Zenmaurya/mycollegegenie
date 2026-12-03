import { fetchWithAuth, safeJsonParse, getFreshToken } from '../lib/apiClient';
import { config } from '../lib/config';

/** Uploads a cropped profile photo; the server stores it and sets photo_url. Returns the new URL. */
export const uploadAvatar = async (photo: Blob): Promise<string> => {
  const token = await getFreshToken();
  const body = new FormData();
  body.append('photo', photo, photo.type === 'image/webp' ? 'avatar.webp' : 'avatar.jpg');
  const res = await fetch(`${config.apiUrl}/api/users/me/avatar`, { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'Photo upload failed');
  return (await res.json()).url;
};
/**
 * userService.ts — Backend API version (MySQL/Express + Supabase Auth)
 * Replaces Firebase Firestore with Express REST API.
 */
import { supabase } from '../supabase';



// Adds camelCase onboarding fields to the raw /me row (interests may be a JSON string or array).
const withOnboardingFields = (raw: any) =>
  raw && {
    ...raw,
    displayName: raw.display_name ?? null,
    collegeId: raw.college_id ?? null,
    collegeOther: raw.college_other ?? null,
    collegeName: raw.college_name ?? null,
    onboardedAt: raw.onboarded_at ?? null,
    batchYear: raw.batch_year ?? null,
    bannedUntil: raw.banned_until ?? null,
    usernameAuto: !!raw.username_auto,
    banReason: raw.ban_reason ?? null,
    warnCount: raw.warn_count ?? 0,
    interests: Array.isArray(raw.interests) ? raw.interests : safeJsonParse<string[]>(raw.interests, []),
  };

// ── GET /api/users/me OR /api/users/public/:id ───────────────────────────────────────
export const getUserProfile = async (uid?: string) => {
  try {
    if (uid) {
      return await fetchWithAuth(`/api/users/public/${uid}`);
    } else {
      // FIX: Use getUser() instead of getSession() — getUser() verifies the token
      // is still valid with Supabase server and auto-refreshes if needed.
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      return withOnboardingFields(await fetchWithAuth('/api/users/me'));
    }
  } catch (error) {
    console.error('[userService] getUserProfile error:', error);
    return null;
  }
};

// ── PATCH /api/users/me ─────────────────────────────────────
export const updateUserProfile = async (data: {
  displayName?: string;
  college?: string;
  course?: string;
  batchYear?: number;
  photoUrl?: string;
  bio?: string;
  profile_visibility?: string;
}) => {
  try {
    // FIX: getUser() auto-refreshes expired token; getSession() does not
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    return await fetchWithAuth('/api/users/me', {
      method: 'PATCH',
      body: JSON.stringify({
        displayName: data.displayName,
        college: data.college,
        course: data.course,
        batchYear: data.batchYear,
        photoUrl: data.photoUrl,
        bio: data.bio,
        profile_visibility: data.profile_visibility,
      }),
    });
  } catch (error) {
    console.error('[userService] updateUserProfile error:', error);
    throw error;
  }
};

/**
 * createUserProfile — called after signup.
 * The backend auto-creates the user via Supabase webhook (users.js POST /sync).
 * This function just updates the profile with extra data (college, course).
 */
export const createUserProfile = async (
  _authProviderUser: any,
  additionalData?: { college?: string; course?: string }
) => {
  try {
    // FIX: getUser() auto-refreshes expired token; getSession() does not
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    if (additionalData && Object.keys(additionalData).length > 0) {
      return withOnboardingFields(await fetchWithAuth('/api/users/me', {
        method: 'PATCH',
        body: JSON.stringify({
          college: additionalData.college,
          course: additionalData.course,
        }),
      }));
    }
    return withOnboardingFields(await fetchWithAuth('/api/users/me'));
  } catch (error) {
    console.error('[userService] createUserProfile error:', error);
    throw error;
  }
};

// ── GET /api/users ── (Admin Only)
export const getUsers = async (limit: number = 100, offset: number = 0) => {
  return await fetchWithAuth(`/api/users?limit=${limit}&offset=${offset}`);
};

// ── PATCH /api/users/:id/role ── (Admin Only)
export const updateUserRole = async (userId: string, role: 'user' | 'moderator' | 'admin') => {
  return await fetchWithAuth(`/api/users/${userId}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role })
  });
};
