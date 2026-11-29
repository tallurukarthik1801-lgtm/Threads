import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';

import {
  isSupabaseConfigured,
  supabase,
} from '../services/supabase';

import {
  fetchProfileById,
  setOnlineStatus,
  uploadAvatar,
} from '../services/userService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  // THREADLY BASE URL
  const getRedirectUrl = (path = '') => {
    const baseUrl = import.meta.env.BASE_URL;
    return `${window.location.origin}${baseUrl}${path}`;
  };

  // LOAD USER PROFILE
  const loadProfile = useCallback(async (userId) => {
    if (!userId) {
      setProfile(null);
      return null;
    }

    try {
      const data = await fetchProfileById(userId);
      setProfile(data);
      return data;
    } catch (error) {
      console.error('Profile loading error:', error);
      setProfile(null);
      return null;
    }
  }, []);

  // AUTHENTICATION LISTENER
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let mounted = true;

    const initializeAuth = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();

        if (error) throw error;

        if (!mounted) return;

        const currentSession = data.session;

        setSession(currentSession);
        setUser(currentSession?.user ?? null);

        if (currentSession?.user) {
          await loadProfile(currentSession.user.id);

          if (mounted) {
            setOnlineStatus(currentSession.user.id, true)
              .catch((error) => {
                console.warn('Online status update failed:', error);
              });
          }
        }
      } catch (error) {
        console.error('Authentication initialization error:', error);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    initializeAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;

      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      // Run additional async work outside the auth callback.
      setTimeout(async () => {
        if (!mounted) return;

        if (nextSession?.user) {
          await loadProfile(nextSession.user.id);

          if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') {
            setOnlineStatus(nextSession.user.id, true)
              .catch((error) => {
                console.warn('Online status update failed:', error);
              });
          }
        } else {
          setProfile(null);
        }

        if (mounted) {
          setLoading(false);
        }
      }, 0);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  // ONLINE STATUS
  useEffect(() => {
    const userId = session?.user?.id;

    if (!userId || !isSupabaseConfigured) return;

    const handleVisibility = () => {
      setOnlineStatus(
        userId,
        document.visibilityState === 'visible'
      ).catch(() => {});
    };

    const handleUnload = () => {
      setOnlineStatus(userId, false).catch(() => {});
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('beforeunload', handleUnload);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('beforeunload', handleUnload);
    };
  }, [session?.user?.id]);

  // EMAIL AND PASSWORD LOGIN
  const signInWithEmail = async ({ email, password }) => {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase is not configured. Check your .env file.');
    }

    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password) {
      throw new Error('Please enter your email and password.');
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error) {
      console.error('Email login failed:', error.message);
      throw error;
    }

    return data;
  };

  // GOOGLE LOGIN
  const signInWithGoogle = async () => {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase is not configured. Check your .env file.');
    }

    const redirectUrl = getRedirectUrl();

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: redirectUrl,
        queryParams: {
          access_type: 'offline',
          prompt: 'select_account',
        },
      },
    });

    if (error) throw error;

    return data;
  };

  // LINK GOOGLE ACCOUNT
  const linkGoogleAccount = async () => {
    if (!user) {
      throw new Error('Sign in before linking a Google account.');
    }

    const redirectUrl = getRedirectUrl('settings');

    const { data, error } = await supabase.auth.linkIdentity({
      provider: 'google',
      options: {
        redirectTo: redirectUrl,
      },
    });

    if (error) throw error;

    return data;
  };

  // UNLINK GOOGLE ACCOUNT
  const unlinkGoogleAccount = async () => {
    if (!user) {
      throw new Error('You must be signed in.');
    }

    const identities = user.identities || [];

    const googleIdentity = identities.find(
      (identity) => identity.provider === 'google'
    );

    if (!googleIdentity) {
      throw new Error('No linked Google account was found.');
    }

    if (identities.length <= 1) {
      throw new Error(
        'You cannot unlink your only sign-in method. Add another sign-in method first.'
      );
    }

    const { error } = await supabase.auth.unlinkIdentity(
      googleIdentity
    );

    if (error) throw error;

    return true;
  };

  // EMAIL REGISTRATION
  const registerWithEmail = async ({
    email,
    password,
    fullName,
    username,
    avatarFile,
  }) => {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase is not configured.');
    }

    const normalizedUsername = username.trim().toLowerCase();

    const cleanEmail = email.trim().toLowerCase();

    const { data: existing, error: usernameError } = await supabase
      .from('profiles')
      .select('id')
      .eq('username', normalizedUsername)
      .maybeSingle();

    if (usernameError) {
      throw usernameError;
    }

    if (existing) {
      throw new Error(
        'Username is already taken. Please choose another.'
      );
    }

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        emailRedirectTo: getRedirectUrl(),
        data: {
          full_name: fullName.trim(),
          username: normalizedUsername,
        },
      },
    });

    if (error) throw error;

    if (avatarFile && data?.user && data?.session) {
      try {
        const avatarUrl = await uploadAvatar(
          avatarFile,
          data.user.id
        );

        const { error: avatarError } = await supabase
          .from('profiles')
          .update({ avatar_url: avatarUrl })
          .eq('id', data.user.id);

        if (avatarError) throw avatarError;

        await loadProfile(data.user.id);
      } catch (error) {
        console.warn('Avatar upload failed:', error.message);
      }
    }

    return data;
  };

  // PASSWORD RESET REQUEST
  const resetPasswordRequest = async (email) => {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase is not configured.');
    }

    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      {
        redirectTo: getRedirectUrl('reset-password'),
      }
    );

    if (error) throw error;
  };

  // UPDATE PASSWORD
  const updatePassword = async (newPassword) => {
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) throw error;
  };

  // LOGOUT
  const signOut = async () => {
    if (user?.id) {
      await setOnlineStatus(user.id, false).catch(() => {});
    }

    const { error } = await supabase.auth.signOut();

    if (error) throw error;

    setProfile(null);
    setSession(null);
    setUser(null);
  };

  // REFRESH PROFILE
  const refreshProfile = async () => {
    if (!user?.id) return null;

    return loadProfile(user.id);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        loading,

        isAuthenticated: Boolean(session && user),

        signInWithEmail,
        signInWithGoogle,

        linkGoogleAccount,
        unlinkGoogleAccount,

        registerWithEmail,

        resetPasswordRequest,
        updatePassword,

        signOut,
        refreshProfile,
        setProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      'useAuth must be used within AuthProvider'
    );
  }

  return context;
}