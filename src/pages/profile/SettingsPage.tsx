import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
// FIX Perf #5: Replaced 'framer-motion' with 'motion' — same library, avoids duplicate bundle code.
import { motion, AnimatePresence } from 'motion/react';
import { 
  User, Mail, Save, Loader2, LogOut, 
  ShieldCheck, Check, Package, HelpCircle, 
  ChevronRight, ExternalLink, Folder, Ban, Camera, ImagePlus, Smile, Trash2
} from '../../components/icons';
import { supabase, logout } from '../../supabase';
import { getUserProfile, updateUserProfile, uploadAvatar } from '../../services/userService';
import { isSupportedImageType } from '../../lib/compressImage';
import { AvatarCropper } from '../../components/profile/AvatarCropper';
import { ProfileService } from '../../services/profileService';
import { useAuth } from '../../context/AuthContext';
import { Segmented } from '../../components/ui/Segmented';
import { BIO_MAX, VISIBILITY_OPTIONS, usernameChangeOn, validateUsername, type Visibility } from '../../lib/profiles';
import { toast } from 'sonner';
import { User as AppUser } from '../../types';
import { AVATARS, resolveAvatar, avatarToDbValue, getInitials, type Avatar } from '../../constants/avatars';
import { ExchangeTab } from '../../components/profile/ExchangeTab';
import { MyUploadsTab } from '../../components/profile/MyUploadsTab';
import { BlockedTab } from '../../components/profile/BlockedTab';
import { VerifiedBadge } from '../../components/VerifiedBadge';

// Avatar category tabs for the picker
const AVATAR_CATEGORIES = [
  { label: '🐾 Animals',  ids: ['owl','fox','panda','lion','penguin','koala','tiger','bear','cat','dog','frog','bunny'] },
  { label: '🎓 Academic', ids: ['student','bookworm','nerd','artist','coder','scientist','musician','chef'] },
  { label: '✨ Fantasy',  ids: ['astronaut','robot','wizard','ninja','alien','genie'] },
  { label: '🦸 Fun',      ids: ['superhero','detective','pirate','viking'] },
];

// One field style for the whole page: plain weight text, 44px tall, visible focus
const labelCls = 'block text-sm font-medium text-ink';
const inputCls = 'min-h-11 w-full rounded-xl border border-line bg-surface px-4 text-base text-ink outline-none transition-colors placeholder:text-ink-muted focus:border-brand focus:ring-4 focus:ring-brand/10 disabled:bg-canvas disabled:text-ink-muted sm:text-[15px]';

const photoBtn = 'inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-[13px] font-semibold text-ink transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-brand';

const MENU_ITEMS = [
  { id: 'profile', label: 'Profile Settings', icon: User },
  { id: 'exchange', label: 'Campus Exchange', icon: Package },
  { id: 'uploads', label: 'My Uploads', icon: Folder },
  { id: 'blocked', label: 'Blocked people', icon: Ban },
  { id: 'help', label: 'Help & Support', icon: HelpCircle },
];

export const SettingsPage: React.FC = () => {
  const { refreshAppUser } = useAuth();
  const [profile, setProfile] = useState<AppUser | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [college, setCollege] = useState('');
  const [course, setCourse] = useState('');
  const [bio, setBio] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('logged_in');
  const [selectedAvatar, setSelectedAvatar] = useState(''); // stores 'avatar:id' or Cloudinary URL
  const [avatarTab, setAvatarTab] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  // real photo: pick -> crop -> upload (saved at once by the server, so it doesn't wait for Save)
  const photoInput = React.useRef<HTMLInputElement>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const pickPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!isSupportedImageType(f.type)) { toast.error('Choose a JPG, PNG or WebP photo'); return; }
    if (f.size > 20 * 1024 * 1024) { toast.error('That photo is over 20 MB'); return; }
    setCropFile(f);
  };
  const savePhoto = async (blob: Blob) => {
    setUploadingPhoto(true);
    try {
      const url = await uploadAvatar(blob);
      setSelectedAvatar(url);
      setProfile((p) => (p ? { ...p, photo_url: url } : p));
      setCropFile(null); setPickerOpen(false);
      void refreshAppUser();
      toast.success('Profile photo updated');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Photo upload failed');
    } finally {
      setUploadingPhoto(false);
    }
  };
  const hasPhoto = !!selectedAvatar && !resolveAvatar(selectedAvatar);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [params] = useSearchParams();
  const [activeTab, setActiveTab] = useState(() => MENU_ITEMS.find((i) => i.id === params.get('tab'))?.id ?? 'profile');

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    setIsLoading(true);
    try {
      const data = await getUserProfile();
      if (data) {
        setProfile(data);
        loadForm(data);
      }
    } catch (error) {
      toast.error('Failed to load profile');
    } finally {
      setIsLoading(false);
    }
  };

  const loadForm = (data: NonNullable<Awaited<ReturnType<typeof getUserProfile>>>) => {
    setDisplayName(data.display_name || '');
    setCollege(data.college || '');
    setCourse(data.course || '');
    setBio(data.bio || '');
    setVisibility(data.profile_visibility || 'logged_in');
    setSelectedAvatar(data.photo_url || 'avatar:student'); // default when no photo set
  };
  const resetForm = () => { if (profile) loadForm(profile); setPickerOpen(false); };
  const dirty = !!profile && (
    displayName !== (profile.display_name || '') || college !== (profile.college || '') || course !== (profile.course || '')
    || bio !== (profile.bio || '') || visibility !== (profile.profile_visibility || 'logged_in') || selectedAvatar !== (profile.photo_url || 'avatar:student'));

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdating(true);
    try {
      await updateUserProfile({
        displayName,
        college,
        course,
        photoUrl: selectedAvatar,
        bio,
        profile_visibility: visibility,
      });
      void refreshAppUser();
      toast.success('Profile updated');
      setPickerOpen(false);
      fetchProfile();
    } catch (error: any) {
      toast.error(error.message || 'Update failed');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleLogout = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await logout(); // scope:'local' — clears instantly, no network wait
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      window.location.href = '/login';
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas">
        <Loader2 className="w-8 h-8 text-brand animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-4 sm:pt-6 pb-28 md:pb-12 px-4 sm:px-6 lg:px-8 bg-canvas">
            <Helmet>
        <title>Settings | MyCollegeGenie</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col lg:flex-row gap-5 sm:gap-8">
          
          {/* Left Sidebar */}
          <div className="w-full lg:w-80 flex-shrink-0 space-y-4 sm:space-y-6">
            
            {/* User Mini Card */}
            <div className="bg-surface rounded-card p-4 sm:p-6 border border-line flex items-center gap-3.5 sm:gap-4">
              {/* Avatar Display — emoji or real photo */}
              {(() => {
                const av = resolveAvatar(selectedAvatar);
                return av ? (
                  <div className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center text-2xl sm:text-3xl shrink-0 ${av.bg}`}>
                    {av.emoji}
                  </div>
                ) : selectedAvatar ? (
                  <img src={selectedAvatar} alt="Profile" className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover shrink-0" />
                ) : (
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-purple-100 flex items-center justify-center shrink-0">
                    <span className="text-lg sm:text-xl font-bold text-purple-700">{getInitials(displayName || 'S')}</span>
                  </div>
                );
              })()}
              <div className="overflow-hidden">
                <h2 className="font-bold text-ink text-base sm:text-lg truncate flex items-center gap-1.5">
                  {displayName || 'Student'}
                  {profile?.is_verified && <VerifiedBadge size="sm" showLabel={false} />}
                </h2>
                <p className="text-xs sm:text-sm font-medium text-ink-muted truncate">{college || 'University'}</p>
              </div>
            </div>

            {/* Navigation Menu (Horizontal pills on mobile, vertical menu on desktop) */}
            <div className="bg-surface rounded-card p-2 sm:p-4 border border-line flex flex-row lg:flex-col gap-1.5 sm:gap-1 overflow-x-auto scrollbar-hide">
              {MENU_ITEMS.map(item => (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`lg:w-full flex items-center justify-between px-3.5 sm:px-4 py-2.5 sm:py-3.5 rounded-xl sm:rounded-2xl transition-all whitespace-nowrap shrink-0 text-xs sm:text-sm ${
                    activeTab === item.id 
                      ? 'bg-brand-soft text-brand font-bold shadow-xs lg:shadow-none' 
                      : 'text-gray-600 hover:bg-gray-50 font-medium'
                  }`}
                >
                  <div className="flex items-center gap-2 sm:gap-3">
                    <item.icon className={`w-4 h-4 sm:w-5 sm:h-5 ${activeTab === item.id ? 'text-brand' : 'text-ink-muted'}`} />
                    {item.label}
                  </div>
                  {activeTab === item.id && <ChevronRight className="w-4 h-4 text-brand hidden lg:block" />}
                </button>
              ))}
            </div>

            {/* Sign Out (Desktop Sidebar) */}
            <button 
              onClick={handleLogout}
              disabled={isSigningOut}
              className="hidden lg:flex w-full items-center justify-center gap-2 p-4 bg-surface text-rose-600 rounded-card font-semibold hover:bg-rose-50 transition-colors border border-line disabled:opacity-70"
            >
              {isSigningOut ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <LogOut className="w-5 h-5" />
              )}
              {isSigningOut ? 'Signing Out...' : 'Sign Out'}
            </button>
          </div>

          {/* Right Main Area */}
          <div className="flex-1 min-w-0">
            <AnimatePresence mode="wait">
              
              {/* PROFILE SETTINGS TAB */}
              {activeTab === 'profile' && (
                <motion.div 
                  key="profile"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="rounded-card border border-line bg-surface p-5 sm:p-8"
                >
                  <div className="mb-6 flex items-center justify-between gap-3">
                    <div>
                      <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">Edit profile</h1>
                      <p className="mt-1 text-sm text-ink-muted">This is how classmates see you on MyCollegeGenie</p>
                    </div>
                    {profile?.role === 'admin' && (
                      <span className="flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-brand-hover">
                        <ShieldCheck className="h-3.5 w-3.5" /> Admin
                      </span>
                    )}
                  </div>

                  {/* 1. Avatar: its choice is saved with the Save button below */}
                  <div>
                    <div className="rounded-2xl bg-canvas p-4">
                    <div className="flex items-center gap-4">
                      <button type="button" onClick={() => photoInput.current?.click()} aria-label="Upload a new profile photo"
                        className="relative shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
                      {(() => {
                        const av = resolveAvatar(selectedAvatar);
                        return av
                          ? <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-3xl ${av.bg}`}>{av.emoji}</span>
                          : selectedAvatar
                            ? <img src={selectedAvatar} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover" />
                            : <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xl font-bold text-brand-hover">{getInitials(displayName || 'S')}</span>;
                      })()}
                        <span className="absolute -bottom-0.5 -right-0.5 grid h-6 w-6 place-items-center rounded-full border-2 border-canvas bg-ink text-surface" aria-hidden><Camera className="h-3 w-3" /></span>
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-ink">{displayName || 'Your name'}</p>
                        {profile?.username
                          ? <Link to={`/u/${profile.username}`} className="text-sm text-brand hover:underline">@{profile.username} · View profile</Link>
                          : <p className="text-sm text-ink-muted">Pick a username below</p>}
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" onClick={() => photoInput.current?.click()} className={photoBtn}><ImagePlus className="h-4 w-4" aria-hidden />Upload photo</button>
                      <button type="button" onClick={() => setPickerOpen((o) => !o)} aria-expanded={pickerOpen} aria-controls="avatar-picker" className={photoBtn}>
                        <Smile className="h-4 w-4" aria-hidden />{pickerOpen ? 'Hide avatars' : 'Choose avatar'}
                      </button>
                      {hasPhoto && <button type="button" onClick={() => setSelectedAvatar('avatar:student')} className={`${photoBtn} text-ink-muted`}><Trash2 className="h-4 w-4" aria-hidden />Remove photo</button>}
                    </div>
                    <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={pickPhoto} />
                    </div>
                    <AvatarCropper file={cropFile} busy={uploadingPhoto} onCancel={() => setCropFile(null)} onSave={(b) => void savePhoto(b)} />
                    {pickerOpen && (
                      <div id="avatar-picker" className="mt-4">
                        <div role="tablist" aria-label="Avatar style" className="mb-3 flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                          {AVATAR_CATEGORIES.map((cat, i) => (
                            <button key={cat.label} type="button" role="tab" aria-selected={avatarTab === i} onClick={() => setAvatarTab(i)}
                              className={`min-h-9 whitespace-nowrap rounded-full px-3 text-[13px] font-semibold transition-colors ${avatarTab === i ? 'bg-ink text-surface' : 'bg-canvas text-ink-muted hover:text-ink'}`}>
                              {cat.label}
                            </button>
                          ))}
                        </div>
                        <div className="grid grid-cols-5 gap-2 sm:grid-cols-8">
                          {AVATAR_CATEGORIES[avatarTab].ids.map((id) => {
                            const av = AVATARS.find((a) => a.id === id)!;
                            const dbVal = avatarToDbValue(id);
                            const isSelected = selectedAvatar === dbVal;
                            return (
                              <button key={id} type="button" title={av.label} aria-label={av.label} aria-pressed={isSelected} onClick={() => setSelectedAvatar(dbVal)}
                                className={`relative flex aspect-square w-full items-center justify-center rounded-xl text-2xl transition-shadow ${av.bg} ${isSelected ? 'ring-2 ring-brand ring-offset-2 ring-offset-surface' : 'hover:ring-2 hover:ring-line'}`}>
                                {av.emoji}
                                {isSelected && (
                                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-brand">
                                    <Check className="h-2.5 w-2.5 text-white" strokeWidth={3} aria-hidden />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 2. Username has its own endpoint and 30-day rule, so it saves on its own */}
                  <UsernameForm username={profile?.username ?? ''} changedAt={profile?.username_changed_at ?? null} onChanged={() => { void fetchProfile(); void refreshAppUser(); }} />

                  {/* 3. Everything else saves together */}
                  <form onSubmit={handleUpdate} className="mt-8 space-y-6 border-t border-line pt-8">
                    <div className="space-y-1.5">
                      <label htmlFor="display-name" className={labelCls}>Full name</label>
                      <input id="display-name" type="text" required autoComplete="name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Enter your name" className={inputCls} />
                    </div>

                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                      <div className="space-y-1.5">
                        <label htmlFor="college" className={labelCls}>College</label>
                        <input id="college" type="text" value={college} onChange={(e) => setCollege(e.target.value)} placeholder="e.g. Hansraj College" className={inputCls} />
                      </div>
                      <div className="space-y-1.5">
                        <label htmlFor="course" className={labelCls}>Course</label>
                        <input id="course" type="text" value={course} onChange={(e) => setCourse(e.target.value)} placeholder="e.g. B.Com (Hons)" className={inputCls} />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between">
                        <label htmlFor="bio" className={labelCls}>Bio</label>
                        <span className="text-xs text-ink-muted">{bio.length}/{BIO_MAX}</span>
                      </div>
                      <textarea id="bio" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={BIO_MAX} rows={3} placeholder="A line about you" className={`${inputCls} resize-none py-3`} />
                    </div>

                    <div className="space-y-1.5">
                      <p className={labelCls}>Who can see your profile</p>
                      <Segmented label="Profile visibility" options={VISIBILITY_OPTIONS} value={visibility} onChange={(v) => setVisibility(v as Visibility)} />
                      <p className="text-xs text-ink-muted">{VISIBILITY_OPTIONS.find((o) => o.value === visibility)?.hint}</p>
                    </div>

                    {/* floats only while there is something to save */}
                    <div className={`-mx-2 flex items-center justify-end gap-3 rounded-2xl border p-2 ${dirty ? 'sticky bottom-20 z-10 border-line bg-surface/95 shadow-float backdrop-blur md:bottom-4' : 'border-transparent'}`}>
                      {dirty && <span className="mr-auto pl-2 text-sm text-ink-muted">Unsaved changes</span>}
                      {dirty && <button type="button" onClick={resetForm} className="min-h-11 rounded-xl px-4 text-sm font-semibold text-ink-muted hover:bg-canvas">Discard</button>}
                      <button type="submit" disabled={isUpdating || !dirty || !displayName.trim()}
                        className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand px-8 text-sm font-semibold text-white transition-colors hover:bg-brand-hover disabled:opacity-50">
                        {isUpdating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                        {dirty ? 'Save changes' : 'Saved'}
                      </button>
                    </div>
                  </form>

                  {/* 4. Account details that can't be edited here */}
                  <div className="mt-8 border-t border-line pt-8">
                    <h2 className="mb-3 text-[15px] font-semibold text-ink">Account</h2>
                    <div className="flex items-start gap-3 rounded-2xl bg-canvas p-4">
                      <Mail className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
                      <div className="min-w-0">
                        <p className="text-xs text-ink-muted">Email</p>
                        <p className="truncate text-[15px] text-ink">{profile?.email}</p>
                        <p className="mt-1 text-xs text-ink-muted">Used to sign in. To change it, write to <a href="mailto:support@mycollegegenie.in" className="text-brand hover:underline">support@mycollegegenie.in</a>.</p>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* CAMPUS EXCHANGE TAB */}
              {activeTab === 'exchange' && (
                <ExchangeTab />
              )}

              {/* MY UPLOADS TAB */}
              {activeTab === 'uploads' && (
                <MyUploadsTab />
              )}

              {activeTab === 'blocked' && <BlockedTab />}

              {/* HELP & SUPPORT TAB */}
              {activeTab === 'help' && (
                <motion.div 
                  key="help"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="bg-surface rounded-2xl sm:rounded-[2.5rem] p-5 sm:p-10 shadow-sm border border-line"
                >
                  <div className="flex items-center gap-3.5 sm:gap-4 mb-6 sm:mb-8">
                    <div className="w-11 h-11 sm:w-12 sm:h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center shrink-0">
                      <HelpCircle className="w-5 h-5 sm:w-6 sm:h-6" />
                    </div>
                    <div>
                      <h2 className="text-xl sm:text-2xl font-bold text-ink">Help & Support</h2>
                      <p className="text-ink-muted font-medium text-xs sm:text-sm">Find answers or contact our team</p>
                    </div>
                  </div>

                  <div className="space-y-3 sm:space-y-4">
                    {[
                      { q: 'How do I upload notes?', a: 'You can upload notes by going to the Browse section and clicking on the Upload Resource button at the top right.' },
                      { q: 'Is Campus Exchange safe?', a: 'Yes, but always meet in public spaces on campus and verify the item before making any payment. We verify student emails.' },
                      { q: 'How can I change my college?', a: 'You can update your college and course in the Profile Settings tab. Changes reflect immediately.' }
                    ].map((faq, i) => (
                      <div key={i} className="p-4 sm:p-5 rounded-2xl border border-line bg-gray-50 hover:bg-gray-100 transition-colors">
                        <h4 className="font-bold text-ink mb-1 text-sm sm:text-base">{faq.q}</h4>
                        <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">{faq.a}</p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-6 sm:mt-8 pt-6 sm:pt-8 border-t border-gray-100 text-center bg-gray-50 rounded-2xl sm:rounded-3xl p-5 sm:p-8">
                    <p className="text-xs sm:text-sm text-ink-muted font-medium mb-4">Still need help? Our team is always here for you.</p>
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
                      <a href="mailto:support@mycollegegenie.in" className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-gray-900 text-white rounded-xl font-bold text-sm hover:bg-gray-800 transition-colors shadow-md w-full sm:w-auto">
                        Contact Support <ExternalLink className="w-4 h-4" />
                      </a>
                      <a href="https://www.reddit.com/r/AskMyCollegeGenie" target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-[#FF4500] text-white rounded-xl font-bold text-sm hover:bg-[#E03D00] transition-colors shadow-md w-full sm:w-auto">
                        Ask on Reddit <ExternalLink className="w-4 h-4" />
                      </a>
                    </div>
                  </div>
                </motion.div>
              )}

            </AnimatePresence>

            {/* Sign Out (Mobile Bottom Card) */}
            <button 
              onClick={handleLogout}
              disabled={isSigningOut}
              className="lg:hidden mt-5 w-full flex items-center justify-center gap-2 p-4 bg-white text-rose-600 rounded-2xl font-bold hover:bg-rose-50 transition-all border border-line shadow-sm disabled:opacity-70"
            >
              {isSigningOut ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <LogOut className="w-5 h-5" />
              )}
              {isSigningOut ? 'Signing Out...' : 'Sign Out'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};


// Username has its own endpoint and rules (once per 30 days), so it saves separately from the profile form.
const UsernameForm: React.FC<{ username: string; changedAt: string | null; onChanged: () => void }> = ({ username, changedAt, onChanged }) => {
  const [value, setValue] = useState(username);
  const [busy, setBusy] = useState(false);
  const [suggestion, setSuggestion] = useState('');
  useEffect(() => { setValue(username); }, [username]);
  const check = validateUsername(value);
  const lockedUntil = usernameChangeOn(changedAt, new Date());
  const unchanged = check.ok && check.value === username;
  const problem = 'error' in check && value !== '' ? check.error : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!check.ok || unchanged || lockedUntil || busy) return;
    setBusy(true); setSuggestion('');
    try {
      await ProfileService.changeUsername(check.value);
      toast.success('Username updated');
      onChanged();
    } catch (err: any) {
      if (err?.status === 409 && err?.data?.suggestion) setSuggestion(err.data.suggestion);
      toast.error(err?.status === 409 ? 'That username is taken' : err?.status === 429 ? 'You can change your username once every 30 days' : err?.message || 'Could not change username');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-6 space-y-1.5">
      <label htmlFor="username" className={labelCls}>Username</label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="username"
          type="text"
          value={value}
          onChange={(e) => { setValue(e.target.value); setSuggestion(''); }}
          maxLength={20}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          disabled={!!lockedUntil}
          aria-invalid={!!problem}
          aria-describedby="username-note"
          className={`${inputCls} sm:flex-1`}
        />
        {value.trim() !== username && !unchanged && !lockedUntil && (
          <button
            type="submit"
            disabled={!check.ok || busy}
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-5 text-sm font-semibold text-ink transition-colors hover:bg-canvas disabled:opacity-50"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Save username
          </button>
        )}
      </div>
      <p id="username-note" role={problem ? 'alert' : undefined} className={`text-xs ${problem ? 'text-rose-600' : 'text-ink-muted'}`}>
        {lockedUntil
          ? `You can change your username again on ${lockedUntil.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}.`
          : problem ?? 'You can change your username once every 30 days. Your old name redirects to the new one for 30 days.'}
      </p>
      {suggestion && <button type="button" onClick={() => { setValue(suggestion); setSuggestion(''); }} className="min-h-11 text-sm font-semibold text-brand underline">Try @{suggestion}</button>}
    </form>
  );
};
