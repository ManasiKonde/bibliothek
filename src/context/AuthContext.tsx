import type { User as SupaUser } from "@supabase/supabase-js";
import * as react from "react";
import { registerForPushNotificationsAsync } from "../services/notificationService";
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
  ) => Promise<{ ok: boolean; error?: string; needsConfirmation?: boolean }>;
  resendConfirmation: (email: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  updateName: (name: string) => Promise<void>;
  updateLocation: (location: string) => Promise<void>;
  updateAddress: (addressLine: string, city: string, pincode: string) => Promise<void>;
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
      const { data } = await supabase.auth.getSession();

      if (!mounted) return;

      const u = data.session?.user;
      setUser(u ? mapUser(u) : null);
      setInitializing(false);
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
    // Without a session the email is still unconfirmed, so the user is not logged in yet.
    if (!data.session) return { ok: true, needsConfirmation: true };
    setUser(mapUser(data.session.user));
    return { ok: true };
  };

  const resendConfirmation = async (email: string) => {
    const { error } = await supabase.auth.resend({ type: "signup", email });
    return error ? { ok: false, error: error.message } : { ok: true };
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
    await supabase.auth.signOut();
  };

  const updateName = async (name: string) => {
    await supabase.auth.updateUser({
      data: { name },
    });
  };

  const updateLocation = async (location: string) => {
    await supabase.auth.updateUser({
      data: { location },
    });
  };

  const updateAddress = async (addressLine: string, city: string, pincode: string) => {
    await supabase.auth.updateUser({
      data: {
        address_line: addressLine.trim(),
        address_city: city.trim(),
        address_pincode: pincode.trim(),
      },
    });
    const { data } = await supabase.auth.getSession();
    if (data.session?.user) setUser(mapUser(data.session.user));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        initializing,
        login,
        signup,
        resendConfirmation,
        logout,
        updateName,
        updateLocation,
        updateAddress,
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
