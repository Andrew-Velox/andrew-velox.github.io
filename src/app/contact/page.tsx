'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, CheckCircle2, Copy, Loader2 } from 'lucide-react';
import SketchAvatar, { SKETCH_LOOK, type SketchLook } from '../../components/SketchAvatar';
import { FooterLink } from '../../components/FooterLink';
import { socialLinks } from '../../components/socialLinks';

const TO_EMAIL = 'mohabbat.bd2020@gmail.com';
// FormSubmit forwards the form to the address above — no backend needed on a static site.
// The very first submission asks for a one-time activation click in your inbox.
const ENDPOINT = `https://formsubmit.co/ajax/${TO_EMAIL}`;
const MESSAGE_MAX = 5000;

type Status = 'idle' | 'sending' | 'sent' | 'error';

const look = (detail: SketchLook) => window.dispatchEvent(new CustomEvent(SKETCH_LOOK, { detail }));

/** Where the caret is on screen, measured with a hidden copy of the field laid out the same way */
function caretPoint(field: HTMLInputElement | HTMLTextAreaElement) {
  const style = window.getComputedStyle(field);
  const mirror = document.createElement('div');
  for (const prop of [
    'boxSizing',
    'width',
    'paddingTop',
    'paddingRight',
    'paddingBottom',
    'paddingLeft',
    'borderTopWidth',
    'borderRightWidth',
    'borderBottomWidth',
    'borderLeftWidth',
    'fontFamily',
    'fontSize',
    'fontWeight',
    'lineHeight',
    'letterSpacing',
  ] as const) {
    mirror.style[prop] = style[prop];
  }
  const multiline = field instanceof HTMLTextAreaElement;
  Object.assign(mirror.style, {
    position: 'fixed',
    visibility: 'hidden',
    top: '0',
    left: '-9999px',
    whiteSpace: multiline ? 'pre-wrap' : 'pre',
    overflowWrap: multiline ? 'break-word' : 'normal',
  });
  mirror.textContent = field.value.slice(0, field.selectionStart ?? field.value.length);
  const marker = document.createElement('span');
  marker.textContent = '\u200b';
  mirror.appendChild(marker);
  document.body.appendChild(mirror);
  const left = marker.offsetLeft;
  const top = marker.offsetTop + marker.offsetHeight / 2;
  mirror.remove();

  const box = field.getBoundingClientRect();
  return {
    x: Math.min(box.right, box.left + left - field.scrollLeft),
    y: Math.min(box.bottom, Math.max(box.top, box.top + top - field.scrollTop)),
  };
}

const field =
  'w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white outline-none transition-colors placeholder:text-white/30 hover:border-white/20 focus:border-white/35 focus:bg-white/[0.06] sm:text-base';

const watchCaret = {
  onFocus: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => look(caretPoint(e.currentTarget)),
  onSelect: (e: React.SyntheticEvent<HTMLInputElement | HTMLTextAreaElement>) => look(caretPoint(e.currentTarget)),
  onBlur: () => look(null),
};

export default function ContactPage() {
  const [status, setStatus] = useState<Status>('idle');
  const [length, setLength] = useState(0);
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<number>(undefined);

  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(TO_EMAIL);
      setCopied(true);
      window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      window.location.href = `mailto:${TO_EMAIL}`;
    }
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    if (data.get('_honey')) return; // bots fill the hidden field
    setStatus('sending');
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          name: data.get('name'),
          email: data.get('email'),
          message: data.get('message'),
          _subject: `Portfolio message from ${data.get('name')}`,
          _replyto: data.get('email'),
          _template: 'table',
          _captcha: 'false',
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === 'false' || json.success === false) throw new Error('send failed');
      form.reset();
      setLength(0);
      setStatus('sent');
      look(null);
      look({ blink: true }); // a happy double blink
    } catch {
      setStatus('error');
    }
  }

  return (
    <main className="relative z-20 mx-auto w-full max-w-5xl self-start px-5 pb-24 pt-24 sm:px-8 sm:pt-32">
      <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16">
        {/* The drawing, and the ways to reach me without the form */}
        <div className="flex flex-col items-center lg:order-none">
          <SketchAvatar
            label="Drawing of Mohabbat, watching you type"
            className="h-44 w-auto text-white/85 [--sketch-weight:1.6] sm:h-64 lg:h-[min(52vh,440px)] lg:[--sketch-weight:1]"
          />

          <div className="mt-8 hidden flex-col items-center gap-4 lg:flex">
            <DirectLinks copied={copied} onCopy={copyEmail} />
          </div>
        </div>

        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-white/55 sm:text-xs">Have a project in mind?</p>
          <h1 className="mt-4 text-[clamp(3rem,9vw,5rem)] font-semibold leading-[0.9] tracking-[-0.06em] text-white">
            Let&apos;s <span className="font-serif font-normal italic">talk</span>
          </h1>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-white/60 sm:text-base">
            Got an idea, a role or just want to say hi? Drop a message and I&apos;ll get back to you.
          </p>

          {status === 'sent' ? (
            <div className="mt-8 flex flex-col items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-6 sm:p-8">
              <CheckCircle2 className="h-7 w-7 text-emerald-400" aria-hidden />
              <p className="text-lg font-medium text-white">Message sent</p>
              <p className="text-sm text-white/60">Thanks for reaching out! I&apos;ll reply to your email soon.</p>
              <button
                type="button"
                onClick={() => setStatus('idle')}
                className="mt-2 text-sm text-white/70 underline underline-offset-4 transition-colors hover:text-white"
              >
                Send another
              </button>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="mt-8 space-y-4">
              {/* Honeypot: hidden from people, tempting to bots */}
              <input type="text" name="_honey" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-sm text-white/60">Name</span>
                  <input
                    name="name"
                    type="text"
                    required
                    maxLength={100}
                    autoComplete="name"
                    placeholder="Your name"
                    className={field}
                    {...watchCaret}
                  />
                </label>
                <label className="block">
                  <span className="mb-2 block text-sm text-white/60">Email</span>
                  <input
                    name="email"
                    type="email"
                    required
                    maxLength={150}
                    autoComplete="email"
                    placeholder="you@example.com"
                    className={field}
                    {...watchCaret}
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-2 flex items-baseline justify-between text-sm text-white/60">
                  Message
                  <span className="font-mono text-xs tabular-nums text-white/35">
                    {length}/{MESSAGE_MAX}
                  </span>
                </span>
                <textarea
                  name="message"
                  required
                  rows={6}
                  maxLength={MESSAGE_MAX}
                  placeholder="What would you like to say?"
                  className={`${field} resize-y`}
                  onInput={(e) => setLength(e.currentTarget.value.length)}
                  {...watchCaret}
                />
              </label>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button type="submit" disabled={status === 'sending'} className="btn-rim btn-rim-blue disabled:opacity-60">
                  {status === 'sending' ? 'Sending…' : 'Send message'}
                  {status === 'sending' ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : (
                    <ArrowRight className="btn-rim-arrow h-4 w-4" aria-hidden />
                  )}
                </button>

                {status === 'error' && (
                  <p role="alert" className="text-sm text-red-300">
                    Couldn&apos;t send that. Try again, or email me directly.
                  </p>
                )}
              </div>
            </form>
          )}

          {/* Below the form on small screens */}
          <div className="mt-12 flex flex-col items-start gap-4 border-t border-white/10 pt-8 lg:hidden">
            <DirectLinks copied={copied} onCopy={copyEmail} />
          </div>
        </div>
      </div>
    </main>
  );
}

function DirectLinks({ copied, onCopy }: { copied: boolean; onCopy: () => void }) {
  return (
    <>
      <button
        type="button"
        onClick={onCopy}
        className="group inline-flex items-center gap-2 rounded-lg px-2 py-1 font-mono max-lg:-ml-2 text-sm text-white/70 transition-colors hover:text-white"
        aria-label={`Copy my email address, ${TO_EMAIL}`}
      >
        {TO_EMAIL}
        {copied ? (
          <Check className="h-4 w-4 text-emerald-400" aria-hidden />
        ) : (
          <Copy className="h-4 w-4 text-white/40 transition-colors group-hover:text-white/70" aria-hidden />
        )}
        <span className="sr-only" aria-live="polite">
          {copied ? 'Copied' : ''}
        </span>
      </button>
      <div className="flex items-center gap-2">
        {socialLinks.map((link) => (
          <FooterLink
            key={link.label}
            {...link}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 hover:bg-white/10 min-[380px]:h-11 min-[380px]:w-11"
          />
        ))}
      </div>
    </>
  );
}
