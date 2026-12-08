
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

import type { Profile, Role } from '@/types';
import { API_URL } from '@/services/api';

type AuthSession = {
  access_token: string;
  user: {
    id: string;
    email: string;
  };
};

type AuthState = {
  session: AuthSession | null;
  profile: Profile | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  signIn: (
    email: string,
    password: string
  ) => Promise<{ error: string | null }>;
  signUp: (
    values: RegisterValues
  ) => Promise<{
    error: string | null;
    needsEmailCheck: boolean;
    verificationStatus?: 'pending' | 'verified' | 'rejected';
  }>;
  signOut: () => Promise<void>;
};

export type RegisterValues = {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
  role: Role;
  village: string;
  panchayat: string;
  district: string;
  state: string;
  designation?: string;
  organisationName?: string;
  organisationType?: string;
};

type BackendUser = {
  id: string;
  name?: string;
  fullName?: string;
  email: string;
  phone?: string;
  role: Role;
  village?: string;
  ward?: string;
  panchayat?: string;
  district?: string;
  state?: string;
  designation?: string;
  organisationName?: string;
  organisationType?: string;
  createdAt?: string;
  created_at?: string;
  verification_status?: 'pending' | 'verified' | 'rejected';
};

const AuthContext = createContext<AuthState | null>(null);

// Convert MongoDB user data into the frontend Profile format
function createProfile(user: BackendUser): Profile {
  return {
    id: user.id,
    full_name: user.name || user.fullName || '',
    email: user.email,
    phone: user.phone || null,
    role: user.role,
    village: user.village || null,
    ward: user.ward || null,
    panchayat: user.panchayat || null,
    district: user.district || null,
    state: user.state || null,
    organisation_name: user.organisationName || null,
    organisation_type: user.organisationType || null,
    designation: user.designation || null,
    verification_status:
      user.verification_status ||
      (user.role === 'citizen' ? 'verified' : 'pending'),
    created_at:
      user.created_at ||
      user.createdAt ||
      new Date().toISOString(),
  };
}

function getErrorMessage(
  data: { message?: string },
  fallback: string
) {
  return data.message || fallback;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  // Save token and user information
  function saveAuth(token: string, user: BackendUser) {
    const newSession: AuthSession = {
      access_token: token,
      user: {
        id: user.id,
        email: user.email,
      },
    };

    const newProfile = createProfile(user);

    localStorage.setItem('civicnexus_token', token);
    localStorage.setItem('civicnexus_user', JSON.stringify(user));

    setSession(newSession);
    setProfile(newProfile);
  }

  // Restore session using the latest MongoDB profile
  useEffect(() => {
    async function restoreSession() {
      const token = localStorage.getItem('civicnexus_token');

      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(`${API_URL}/auth/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          throw new Error('Session expired. Please login again.');
        }

        const data = await response.json();

        if (!data.user || !data.user.id) {
          throw new Error('Invalid user information from server.');
        }

        // Always trust the latest profile returned by MongoDB
        const user: BackendUser = data.user;

        const restoredSession: AuthSession = {
          access_token: token,
          user: {
            id: user.id,
            email: user.email,
          },
        };

        localStorage.setItem(
          'civicnexus_user',
          JSON.stringify(user)
        );

        setSession(restoredSession);
        setProfile(createProfile(user));

      } catch (error) {
        console.error('Session restoration failed:', error);

        localStorage.removeItem('civicnexus_token');
        localStorage.removeItem('civicnexus_user');

        setSession(null);
        setProfile(null);

      } finally {
        setLoading(false);
      }
    }

    restoreSession();
  }, []);

  // LOGIN
  async function signIn(email: string, password: string) {
    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        return {
          error: getErrorMessage(
            data,
            'Login failed. Please try again.'
          ),
        };
      }

      if (!data.token || !data.user) {
        return {
          error: 'Invalid response received from the server.',
        };
      }

      saveAuth(data.token, data.user);

      return { error: null };

    } catch (error) {
      console.error('Login error:', error);

      return {
        error: 'Cannot connect to the server. Please check your backend.',
      };
    }
  }

  // REGISTER
  async function signUp(values: RegisterValues) {
    try {
      const response = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: values.fullName,
          email: values.email.trim(),
          phone: values.phone || '',
          password: values.password,
          role: values.role,
          village: values.village,
          panchayat: values.panchayat,
          district: values.district,
          state: values.state,
          designation: values.designation || '',
          organisationName: values.organisationName || '',
          organisationType: values.organisationType || '',
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        return {
          error: getErrorMessage(
            data,
            'Registration failed. Please try again.'
          ),
          needsEmailCheck: false,
        };
      }

      // Automatically login after successful registration
      const loginResult = await signIn(
        values.email,
        values.password
      );

      if (loginResult.error) {
        return {
          error: 'Account created successfully. Please log in.',
          needsEmailCheck: false,
        };
      }

      return {
        error: null,
        needsEmailCheck: false,
        verificationStatus: data.verification_status,
      };

    } catch (error) {
      console.error('Registration error:', error);

      return {
        error: 'Cannot connect to the server. Please check your backend.',
        needsEmailCheck: false,
      };
    }
  }

  // LOGOUT
  async function signOut() {
    localStorage.removeItem('civicnexus_token');
    localStorage.removeItem('civicnexus_user');

    setSession(null);
    setProfile(null);
  }

  // REFRESH PROFILE FROM MONGODB
  async function refreshProfile() {
    const token = localStorage.getItem('civicnexus_token');

    if (!token) {
      await signOut();
      return;
    }

    try {
      const response = await fetch(`${API_URL}/auth/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        await signOut();
        return;
      }

      const data = await response.json();

      if (!data.user || !data.user.id) {
        await signOut();
        return;
      }

      const user: BackendUser = data.user;

      const updatedSession: AuthSession = {
        access_token: token,
        user: {
          id: user.id,
          email: user.email,
        },
      };

      localStorage.setItem(
        'civicnexus_user',
        JSON.stringify(user)
      );

      setSession(updatedSession);
      setProfile(createProfile(user));

    } catch (error) {
      console.error('Profile refresh failed:', error);
    }
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        loading,
        refreshProfile,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }

  return context;
}
