import React, { useState } from "react";
import { Calendar, Wrench, Users, Mail, Lock, CheckCircle2 } from "lucide-react";
import { Field, TextInput, Btn } from "./ui";
import { supabase } from "../lib/supabase";

export default function Login() {
  const [mode, setMode] = useState("signin"); // "signin" | "signup"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);

  async function handleSignIn(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setSubmitting(false);
    if (error) setError(error.message);
    // on success, useAuth's onAuthStateChange picks up the new session automatically
  }

  async function handleSignUp(e) {
    e.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("Passwords don't match.");
      return;
    }
    if (password.length < 6) {
      setError("Password needs to be at least 6 characters.");
      return;
    }
    setSubmitting(true);
    const { data, error } = await supabase.auth.signUp({ email, password });
    setSubmitting(false);
    if (error) {
      setError(error.message);
      return;
    }
    // If email confirmation is required (default), there's no session yet —
    // show a "check your email" message. If it's disabled, signUp already
    // returns a session and useAuth logs them straight in.
    if (!data.session) setCheckEmail(true);
  }

  if (checkEmail) {
    return (
      <div className="min-h-screen bg-[#0B0E11] text-[#E8E9EA] flex items-center justify-center px-4" style={{ fontFamily: "Inter, sans-serif" }}>
        <div className="max-w-sm w-full bg-[#15181C] border border-[#00D26A] rounded-lg p-6 text-center flex flex-col items-center gap-3">
          <CheckCircle2 className="text-[#00D26A]" size={28} />
          <div className="text-sm">
            Account created — check your email to confirm it, then come back and sign in with your password.
          </div>
          <Btn variant="ghost" onClick={() => { setCheckEmail(false); setMode("signin"); }}>Back to sign in</Btn>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0E11] text-[#E8E9EA] flex items-center justify-center px-4" style={{ fontFamily: "Inter, sans-serif" }}>
      <div className="max-w-sm w-full flex flex-col gap-5">
        <div className="text-center">
          <div className="text-xs uppercase tracking-[0.2em] text-[#565C66] mb-1">Setup Sheet</div>
          <h1 className="text-2xl font-semibold" style={{ fontFamily: "Oswald, sans-serif" }}>
            {mode === "signin" ? "Sign in" : "Create account"}
          </h1>
        </div>

        <form onSubmit={mode === "signin" ? handleSignIn : handleSignUp} className="flex flex-col gap-3">
          <Field label="Email">
            <TextInput type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@team.com" />
          </Field>
          <Field label="Password">
            <TextInput type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
          </Field>
          {mode === "signup" && (
            <Field label="Confirm password">
              <TextInput type="password" required minLength={6} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="••••••••" />
            </Field>
          )}
          {error && <div className="text-xs text-[#E10600]">{error}</div>}
          <Btn type="submit" variant="primary" disabled={submitting}>
            {mode === "signin" ? <Lock size={15} /> : <Mail size={15} />}
            {submitting ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
          </Btn>
        </form>

        <button
          onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setError(""); }}
          className="text-xs text-[#8B929C] hover:text-[#E8E9EA] text-center"
        >
          {mode === "signin" ? "New here? Create an account" : "Already have an account? Sign in"}
        </button>

        <p className="text-[11px] text-[#565C66] text-center leading-relaxed">
          An admin needs to have added your account's role in Supabase before you'll see anything
          beyond an "awaiting role" screen (see the README).
        </p>

        <div className="flex justify-center gap-4 text-[10px] text-[#565C66] uppercase tracking-wider pt-2">
          <span className="flex items-center gap-1"><Calendar size={12} /> Admin</span>
          <span className="flex items-center gap-1"><Wrench size={12} /> Engineering</span>
          <span className="flex items-center gap-1"><Users size={12} /> Car</span>
        </div>
      </div>
    </div>
  );
}
