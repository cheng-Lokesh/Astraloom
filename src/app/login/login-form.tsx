"use client";

import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/components/language-provider";
import { Button, TextInput } from "@/components/ui-foundation";
import { getCanonicalAuthCallbackUrl } from "@/lib/auth/callback-url";
import { appConfig, isSupabaseConfigured } from "@/lib/env";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

const formCopy = {
  en: {
    email: "Email", placeholder: "you@example.com", submit: "Send sign-in link", sending: "Sending link…",
    help: "No password needed. Open the newest sign-in email in this browser to continue.",
    unavailable: "Sign-in is temporarily unavailable. You can still explore the independent example.",
    failed: "We couldn't confirm whether the email was sent. Check your inbox before retrying. Your email is still here.",
    sent: "Check your inbox", sentBody: "A sign-in email has been requested for", sentHelp: "Use the newest email in this browser. If it hasn't arrived, check spam or send another link after the wait below.",
    rateLimited: "Too many requests. Please wait before trying again, and use only the newest email.",
    callbackFailed: "This sign-in link could not be used. Request a new link below and open it in this browser.",
    changeEmail: "Use another email", resend: "Send another link", wait: (seconds: number) => `Try again in ${seconds}s`,
  },
  zh: {
    email: "邮箱", placeholder: "you@example.com", submit: "发送登录链接", sending: "正在发送链接…",
    help: "无需设置密码。请在当前浏览器打开最新一封邮件中的登录链接。",
    unavailable: "登录暂时不可用，你仍可以体验独立示例。",
    failed: "暂时无法确认登录邮件是否发出。请先检查邮箱，未收到时再重试，已填写的邮箱会保留。",
    sent: "请查看你的邮箱", sentBody: "已向以下邮箱请求发送登录邮件", sentHelp: "请在当前浏览器使用最新一封邮件。未收到时可以检查垃圾邮件，或在等待结束后重新发送。",
    rateLimited: "发送过于频繁，请稍后重试，并只使用最新一封邮件。",
    callbackFailed: "这条登录链接暂时无法使用。请重新发送，并在当前浏览器打开新的链接。",
    changeEmail: "更换邮箱", resend: "重新发送链接", wait: (seconds: number) => `${seconds} 秒后可再次发送`,
  },
};

type LoginStatus = "idle" | "loading" | "sent" | "error";
type LoginNotice = "unavailable" | "failed" | "rateLimited" | "callbackFailed" | null;

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<LoginStatus>("idle");
  const [notice, setNotice] = useState<LoginNotice>(null);
  const [sentEmail, setSentEmail] = useState("");
  const [retryAt, setRetryAt] = useState(0);
  const [now, setNow] = useState(0);
  const inFlight = useRef(false);
  const sentHeading = useRef<HTMLHeadingElement>(null);
  const configured = isSupabaseConfigured();
  const { locale } = useLanguage();
  const copy = formCopy[locale];
  const remaining = Math.max(0, Math.ceil((retryAt - now) / 1000));

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active && new URLSearchParams(window.location.search).has("error")) setNotice("callbackFailed");
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!remaining) return;
    const timer = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(timer);
  }, [remaining]);

  useEffect(() => {
    if (status === "sent") sentHeading.current?.focus();
  }, [status]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || remaining) return;
    if (!configured) { setStatus("error"); setNotice("unavailable"); return; }
    inFlight.current = true;
    setNotice(null); setStatus("loading");
    const submittedEmail = email.trim();
    try {
      const supabase = createBrowserSupabaseClient();
      if (!supabase) { setStatus("error"); setNotice("unavailable"); return; }
      const next = new URLSearchParams(window.location.search).get("next") ?? undefined;
      const { error } = await supabase.auth.signInWithOtp({
        email: submittedEmail,
        options: { emailRedirectTo: getCanonicalAuthCallbackUrl(appConfig.appUrl, next), shouldCreateUser: true },
      });
      if (error) {
        const rateLimited = error.status === 429 || /rate.?limit|email rate/i.test(`${error.code ?? ""} ${error.message}`);
        setStatus("error"); setNotice(rateLimited ? "rateLimited" : "failed");
        if (rateLimited) { const time = Date.now(); setNow(time); setRetryAt(time + 60_000); }
        return;
      }
      const time = Date.now(); setNow(time); setRetryAt(time + 60_000);
      setSentEmail(submittedEmail); setStatus("sent");
    } catch {
      setStatus("error"); setNotice("failed");
    } finally { inFlight.current = false; }
  }

  function changeEmail() {
    if (inFlight.current) return;
    setStatus("idle"); setSentEmail(""); setNotice(null);
    requestAnimationFrame(() => document.getElementById("email")?.focus());
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" aria-busy={status === "loading"}>
      {sentEmail ? <div className="space-y-3">
        <h2 ref={sentHeading} tabIndex={-1} className="text-lg font-semibold text-[var(--text-primary)] outline-none">{copy.sent}</h2>
        <p className="text-sm leading-6 text-[var(--text-secondary)]">{copy.sentBody}</p>
        <p className="break-all text-sm font-semibold text-[var(--signal-cyan)]">{sentEmail}</p>
        <p className="text-sm leading-6 text-[var(--text-secondary)]">{copy.sentHelp}</p>
      </div> : <div>
        <label htmlFor="email" className="block text-sm font-medium text-[var(--text-secondary)]">{copy.email}</label>
        <TextInput id="email" type="email" required autoComplete="email" autoCapitalize="none" spellCheck={false}
          disabled={!configured || status === "loading"} value={email} onChange={event => { setEmail(event.target.value); setNotice(null); }}
          placeholder={copy.placeholder} aria-describedby="login-help" className="mt-2 min-h-11" />
        <p id="login-help" className="mt-3 text-xs leading-6 text-[var(--text-secondary)]">{copy.help}</p>
      </div>}
      {!configured || notice ? <p role="alert" className="rounded border border-[var(--evidence-gold)]/30 bg-[var(--bg-deep-navy)] p-3 text-sm leading-6 text-[var(--evidence-gold)]">{!configured ? copy.unavailable : notice ? copy[notice] : null}</p> : null}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="accent" loading={status === "loading"} loadingLabel={copy.sending}
          disabled={!configured || remaining > 0} className="!w-auto min-h-11 px-5 py-3">
          {remaining ? copy.wait(remaining) : sentEmail ? copy.resend : copy.submit}
        </Button>
        {sentEmail ? <Button type="button" variant="ghost" disabled={status === "loading"} onClick={changeEmail} className="!w-auto min-h-11 px-4 py-3">{copy.changeEmail}</Button> : null}
      </div>
    </form>
  );
}
