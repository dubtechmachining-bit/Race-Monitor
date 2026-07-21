import { useEffect, useState, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { getProfile } from "../lib/queries";

export function useAuth() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (userId) => {
    try {
      const p = await getProfile(userId);
      setProfile(p);
    } catch (e) {
      console.error("Failed to load profile", e);
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session) loadProfile(data.session.user.id);
      setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      if (newSession) loadProfile(newSession.user.id);
      else setProfile(null);
    });

    return () => sub.subscription.unsubscribe();
  }, [loadProfile]);

  async function signOut() {
    await supabase.auth.signOut();
  }

  return { session, profile, loading, signOut, reloadProfile: () => session && loadProfile(session.user.id) };
}
