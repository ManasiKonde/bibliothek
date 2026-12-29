import type { User as SupaUser } from "@supabase/supabase-js";
import * as react from "react";
import { AppState } from "react-native";
import {
  registerForPushNotificationsAsync,
  unregisterPushNotificationsAsync,
} from "../services/notificationService";
import { supabase } from "../lib/supabaseClient";

export type User = {
  id: string;
  name: string | null;
  email: string | null;
  location: string | null;
  address_line?: string | null;
  address_city?: string | null;
  address_pincode?: string | null;
};

type AuthContextType = {
  user: User | null;
  initializing: boolean;
  login: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  signup: (
    name: string,
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string; needsConfirmation?: boolean; alreadyRegistered?: boolean }>;
  resendConfirmation: (email: string) => Promise<{ ok: boolean; error?: string }>;
  sendPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
  resetPassword: (
    email: string,
    code: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<{ ok: boolean; error?: string }>;
  updateProfile: (profile: {
    name: string;
    location: string;
    address_line: string;
    address_city: string;
    address_pincode: string;
  }) => Promise<{ ok: boolean; error?: string }>;
};

const AuthContext = react.createContext<AuthContextType | undefined>(undefined);

function mapUser(u: SupaUser): User {
  const meta = u.user_metadata as Record<string, unknown> | undefined;
  return {
    id: u.id,
    email: u.email ?? null,
    name: (meta?.name as string) ?? null,
    location: (meta?.location as string) ?? null,
    address_line: meta?.address_line != null ? String(meta.address_line) : null,
    address_city: meta?.address_city != null ? String(meta.address_city) : null,
    address_pincode: meta?.address_pincode != null ? String(meta.address_pincode) : null,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = react.useState<User | null>(null);
  const [initializing, setInitializing] = react.useState(true);

  react.useEffect(() => {
    let mounted = true;

    const init = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!mounted) return;
        const u = data.session?.user;
        setUser(u ? mapUser(u) : null);
      } catch (e) {
        console.warn("Session load failed:", e);
      } finally {
        if (mounted) setInitializing(false);
      }
    };

    init();

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!mounted) return;
        const u = session?.user;
        setUser(u ? mapUser(u) : null);
      }
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // Refresh the login only while the app is open, as Supabase recommends for mobile.
  react.useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") supabase.auth.startAutoRefresh();
      else supabase.auth.stopAutoRefresh();
    });
    return () => sub.remove();
  }, []);

  react.useEffect(() => {
    if (user?.id) {
      registerForPushNotificationsAsync(user.id).catch(() => {});
    }
  }, [user?.id]);

  const signup = async (name: string, email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          name,
          location: "India",
        },
      },
    });

    if (error) return { ok: false, error: error.message };
    // For an email that already has a confirmed account, Supabase reports success with no
    // identities and sends nothing, so do not tell the user to wait for an email.
    if (!data.session && data.user?.identities?.length === 0) {
      return { ok: false, alreadyRegistered: true };
    }
    // Without a session the email is still unconfirmed, so the user is not logged in yet.
    if (!data.session) return { ok: true, needsConfirmation: true };
    setUser(mapUser(data.session.user));
    return { ok: true };
  };

  const resendConfirmation = async (email: string) => {
    const { error } = await supabase.auth.resend({ type: "signup", email });
    return error ? { ok: false, error: error.message } : { ok: true };
  };

  const sendPasswordReset = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    return error ? { ok: false, error: error.message } : { ok: true };
  };

  const resetPassword = async (email: string, code: string, password: string) => {
    const { error } = await supabase.auth.verifyOtp({ email, token: code, type: "recovery" });
    if (error) return { ok: false, error: "That code is wrong or has expired." };
    const { error: updateError } = await supabase.auth.updateUser({ password });
    return updateError ? { ok: false, error: updateError.message } : { ok: true };
  };

  const login = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error?.code === "email_not_confirmed") {
      return {
        ok: false,
        error: "Please confirm your email first. Open the link we sent you, then log in.",
      };
    }
    if (error) return { ok: false, error: error.message };
    if (data.session?.user) setUser(mapUser(data.session.user));
    return { ok: true };
  };

  const logout = async () => {
    await unregisterPushNotificationsAsync().catch(() => {});
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) return { ok: false, error: error.message };
    setUser(null);
    return { ok: true };
  };

  const updateProfile: AuthContextType["updateProfile"] = async (profile) => {
    const { data, error } = await supabase.auth.updateUser({ data: profile });
    if (error) return { ok: false, error: error.message };
    setUser(mapUser(data.user));
    return { ok: true };
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        initializing,
        login,
        signup,
        resendConfirmation,
        sendPasswordReset,
        resetPassword,
        logout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = react.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
