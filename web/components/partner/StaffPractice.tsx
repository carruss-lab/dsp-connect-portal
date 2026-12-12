"use client";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import Practice from "@/components/partner/Practice";

/**
 * Sales call practice for DSP Connect staff: whoever is signed in to the back office in this browser and is on the
 * staff list. Anyone else is sent to the partner sign-in.
 */
export default function StaffPractice({ signIn }: { signIn: string }) {
  const supabase = useMemo(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_KEY;
    return url && key ? createClient(url, key) : null;
  }, []);
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => {
    if (!supabase) { window.location.replace(signIn); return; }
    supabase.auth.getSession().then(async ({ data }) => {
      const s = data.session;
      if (!s) { window.location.replace(signIn); return; }
      const { data: staff } = await supabase.rpc("am_i_staff");
      if (staff === true) setToken(s.access_token); else window.location.replace(signIn);
    });
  }, [supabase, signIn]);
  if (!token) return <p className="small">Checking your sign-in…</p>;
  return <Practice es={false} token={token} />;
}
