"use client";

import {
  animate,
  AnimatePresence,
  motion,
  useReducedMotion,
} from "framer-motion";
import { Eye, EyeOff } from "lucide-react";
import * as React from "react";

type Phase = "idle" | "checking" | "denied" | "done";

const FIELD = 56;
const RADIUS = 10;
const DOT = 8;
const PITCH = 13;
const PAD = 16;

const SUCCESS = "var(--success, #10b981)";
const mix = (color: string, percent: number) =>
  `color-mix(in oklab, ${color} ${percent}%, transparent)`;
const RIM = mix("var(--color-foreground)", 34);
const EASE = [0.22, 1, 0.36, 1] as const;
const FADE_LEFT = "linear-gradient(90deg, transparent 4px, black 26px)";

const KEYFRAMES = `
@keyframes split-login-caret { 0%, 55% { opacity: 1 } 56%, 100% { opacity: 0 } }
@keyframes split-login-spin { to { transform: rotate(360deg) } }
`;

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function Spinner() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="size-4"
      fill="none"
      aria-hidden="true"
      style={{ animation: "split-login-spin 0.7s linear infinite" }}
    >
      <circle
        cx="8"
        cy="8"
        r="6"
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="1.75"
      />
      <path
        d="M14 8a6 6 0 0 0-6-6"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

function Swap({
  id,
  className,
  children,
}: {
  id: string;
  className?: string;
  children: React.ReactNode;
}) {
  const reduced = useReducedMotion() ?? false;
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={id}
        className={className}
        initial={{ opacity: 0, y: reduced ? 0 : 5 }}
        animate={{
          opacity: 1,
          y: 0,
          transition: { duration: reduced ? 0 : 0.2, ease: EASE },
        }}
        exit={{
          opacity: 0,
          y: reduced ? 0 : -4,
          transition: { duration: reduced ? 0 : 0.09, ease: "easeIn" },
        }}
      >
        {children}
      </motion.span>
    </AnimatePresence>
  );
}

export interface SplitLoginResult {
  ok: boolean;
  error?: string;
  redirectTo?: string;
}

export interface SplitLoginCardProps {
  logo?: React.ReactNode;
  title?: string;
  description?: string;
  acceptedDescription?: string;
  usernameLabel?: string;
  passwordLabel?: string;
  submitLabel?: string;
  checkingLabel?: string;
  verifiedLabel?: string;
  openingLabel?: string;
  username: string;
  password: string;
  onUsernameChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSubmitLogin: (creds: {
    username: string;
    password: string;
  }) => Promise<SplitLoginResult>;
  onSuccess?: (result: SplitLoginResult) => void;
  demoAccounts?: readonly {
    label: string;
    username: string;
    password: string;
  }[];
  footer?: React.ReactNode;
  glass?: boolean;
  className?: string;
}

export function SplitLoginCard({
  logo,
  title,
  description,
  acceptedDescription = "Mengalihkan ke halaman utama…",
  usernameLabel = "Username",
  passwordLabel = "Password",
  submitLabel = "Masuk",
  checkingLabel = "Memeriksa",
  verifiedLabel = "Terverifikasi",
  openingLabel = "Membuka",
  username,
  password,
  onUsernameChange,
  onPasswordChange,
  onSubmitLogin,
  onSuccess,
  demoAccounts,
  footer,
  glass = true,
  className = "",
}: SplitLoginCardProps) {
  const reduced = useReducedMotion() ?? false;
  const id = React.useId();

  const [phase, setPhaseState] = React.useState<Phase>("idle");
  const phaseRef = React.useRef<Phase>("idle");
  const now = (): Phase => phaseRef.current;
  const setPhase = React.useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhaseState(next);
  }, []);

  const [showPassword, setShowPassword] = React.useState(false);
  const [peek, setPeek] = React.useState(-1);
  const [message, setMessage] = React.useState("");
  const [focused, setFocused] = React.useState<"username" | "password" | null>(
    null
  );
  const [width, setWidth] = React.useState(328);

  const trackRef = React.useRef<HTMLDivElement>(null);
  const usernameRef = React.useRef<HTMLInputElement>(null);
  const passwordRef = React.useRef<HTMLInputElement>(null);
  const timersRef = React.useRef<ReturnType<typeof setTimeout>[]>([]);
  const peekTimerRef = React.useRef<ReturnType<typeof setTimeout>>(undefined);

  const shake = React.useCallback(() => {
    if (!reduced && trackRef.current) {
      animate(
        trackRef.current,
        { x: [0, -7, 6, -4, 3, 0] },
        { duration: 0.34, ease: "easeOut" }
      );
    }
  }, [reduced]);

  const later = React.useCallback(
    (ms: number, run: () => void, stay = false) => {
      const t = setTimeout(run, reduced && !stay ? 0 : ms);
      timersRef.current.push(t);
      return t;
    },
    [reduced]
  );

  React.useEffect(() => {
    const resetToIdle = () => {
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
      clearTimeout(peekTimerRef.current);
      phaseRef.current = "idle";
      setPhaseState("idle");
      setMessage("");
      setPeek(-1);
      onPasswordChange("");
    };
    const handlePageShow = (e: PageTransitionEvent) => {
      if (e.persisted) resetToIdle();
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => {
      window.removeEventListener("pageshow", handlePageShow);
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
      clearTimeout(peekTimerRef.current);
    };
  }, [onPasswordChange]);

  React.useLayoutEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const measure = () => setWidth(el.offsetWidth);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const accepted = phase === "done";
  const error = phase === "denied";
  const busy = phase === "checking" || accepted;

  const submitForm = async (override?: {
    username: string;
    password: string;
  }) => {
    if (now() !== "idle" && now() !== "denied") return;

    const cleanUser = (override?.username ?? username).trim();
    const cleanPass = override?.password ?? password;
    if (!cleanUser) {
      setMessage("Masukkan username Anda.");
      usernameRef.current?.focus();
      return;
    }
    if (!cleanPass) {
      setMessage("Masukkan Password Anda.");
      passwordRef.current?.focus();
      return;
    }

    if (override) {
      onUsernameChange(cleanUser);
      onPasswordChange(cleanPass);
    }

    setMessage("");
    setPeek(-1);
    setPhase("checking");

    const res = await onSubmitLogin({ username: cleanUser, password: cleanPass });
    if (now() !== "checking") return;

    if (!res.ok) {
      setPhase("denied");
      shake();
      setMessage(res.error ?? "Username atau kata sandi tidak sesuai.");
      return;
    }

    setPhase("done");
    later(650, () => onSuccess?.(res), true);
  };

  const chars = Array.from(password);
  const count = chars.length;

  const handlePasswordChange = (value: string) => {
    let before = count;
    if (phaseRef.current === "denied") {
      if (value.length > password.length && value.startsWith(password)) {
        value = value.slice(password.length);
        before = 0;
      }
      setPhase("idle");
    }
    if (phaseRef.current !== "idle") return;
    setMessage("");
    clearTimeout(peekTimerRef.current);
    const nextLen = Array.from(value).length;
    if (!showPassword && nextLen === before + 1) {
      setPeek(nextLen - 1);
      peekTimerRef.current = setTimeout(() => setPeek(-1), 650);
    } else {
      setPeek(-1);
    }
    onPasswordChange(value);
  };

  const keepCaretAtEnd = (e: React.SyntheticEvent<HTMLInputElement>) => {
    if (showPassword) return;
    const el = e.currentTarget;
    const all = el.selectionStart === 0 && el.selectionEnd === el.value.length;
    if (!all && el.selectionStart !== el.value.length) {
      el.setSelectionRange(el.value.length, el.value.length);
    }
  };

  // Sisakan ruang di kanan untuk ikon mata (44px)
  const rightReserve = 48;
  const overflow = Math.min(0, width - rightReserve - (PAD + count * PITCH + 6));
  const rim = accepted
    ? SUCCESS
    : error
      ? "var(--color-destructive)"
      : focused === "password"
        ? "var(--color-ring)"
        : RIM;
  const well = accepted ? mix(SUCCESS, 18) : mix("var(--color-foreground)", 8);
  const soft = glass ? "text-foreground/80" : "text-muted-foreground";

  const buttonLabel =
    phase === "checking"
      ? checkingLabel
      : accepted
        ? openingLabel
        : submitLabel;
  const spinning = phase === "checking" || accepted;

  return (
    <form
      noValidate
      data-phase={phase}
      onSubmit={(e) => {
        e.preventDefault();
        void submitForm();
      }}
      style={
        glass
          ? {
              backgroundColor: mix("var(--color-card)", 64),
              backgroundImage: `linear-gradient(140deg, ${mix("var(--color-foreground)", 10)} 0%, transparent 34%, transparent 72%, ${mix("var(--color-foreground)", 4)} 100%)`,
              backdropFilter: "blur(28px) saturate(1.55)",
              WebkitBackdropFilter: "blur(28px) saturate(1.55)",
              borderColor: mix("var(--color-foreground)", 18),
            }
          : undefined
      }
      className={`w-full max-w-sm rounded-3xl border border-border bg-card p-7 text-card-foreground shadow-[inset_0_1px_0_0_color-mix(in_oklab,var(--color-foreground)_20%,transparent),0_2px_6px_0_rgb(0_0_0/0.16),0_32px_72px_-26px_rgb(0_0_0/0.5)] transition-[opacity,transform,filter] duration-300 ease-out selection:bg-primary selection:text-primary-foreground max-[380px]:p-5 ${className}`}
    >
      <style>{KEYFRAMES}</style>
      <p role="status" className="sr-only">
        {phase === "checking"
          ? checkingLabel
          : accepted
            ? verifiedLabel
            : ""}
      </p>

      {logo && <div className={title || description ? "mb-5" : "mb-2"}>{logo}</div>}

      {title && (
        <h1 className="text-2xl leading-8 font-semibold tracking-[-0.02em]">
          {title}
        </h1>
      )}
      {(description || (accepted && acceptedDescription)) && (title || description) && (
        <p className={`mt-1.5 text-[14.5px] leading-5 text-pretty ${soft}`}>
          <Swap id={String(accepted)} className="block">
            {accepted ? acceptedDescription : description}
          </Swap>
        </p>
      )}

      <label
        htmlFor={`${id}-username`}
        className="mt-5 block text-sm font-medium"
      >
        {usernameLabel}
      </label>
      <input
        ref={usernameRef}
        id={`${id}-username`}
        type="text"
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        placeholder="Masukkan username"
        value={username}
        disabled={busy}
        onFocus={() => setFocused("username")}
        onBlur={() => setFocused((f) => (f === "username" ? null : f))}
        onChange={(e) => {
          onUsernameChange(e.target.value);
          if (phaseRef.current === "denied") setPhase("idle");
          setMessage("");
        }}
        style={{
          height: FIELD,
          borderRadius: RADIUS,
          borderColor:
            focused === "username" ? "var(--color-ring)" : RIM,
          backgroundColor: mix("var(--color-foreground)", 8),
        }}
        className="mt-2 block w-full border-[1.5px] px-4 text-[15px] text-foreground transition-[border-color,background-color,box-shadow,color] duration-250 outline-none placeholder:text-muted-foreground/80 enabled:hover:bg-foreground/10 focus-visible:shadow-[0_0_0_4px_color-mix(in_oklab,var(--color-ring)_26%,transparent)] disabled:opacity-75"
      />

      <label
        htmlFor={`${id}-password`}
        className="mt-4 block text-sm font-medium"
      >
        {passwordLabel}
      </label>

      <div
        ref={trackRef}
        className="relative mt-2"
        style={{ height: FIELD }}
      >
        {/* Wadah field dengan efek glow hijau saat berhasil */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-[background-color,border-color,box-shadow] duration-250"
          style={{
            borderRadius: RADIUS,
            backgroundColor: well,
            border: `1.5px solid ${rim}`,
            boxShadow: accepted
              ? `0 0 22px ${mix(SUCCESS, 36)}, 0 0 0 4px ${mix(SUCCESS, 20)}`
              : focused === "password" || error
                ? `0 0 0 4px ${mix(error ? "var(--color-destructive)" : "var(--color-ring)", 24)}`
                : "none",
          }}
        />

        {/* Kilatan cahaya saat login diterima */}
        {accepted && !reduced && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
            style={{ borderRadius: RADIUS }}
          >
            <motion.span
              className="absolute inset-y-0 left-0 w-2/5 mix-blend-plus-lighter"
              style={{
                background: `linear-gradient(90deg, transparent, ${mix(SUCCESS, 35)}, transparent)`,
              }}
              initial={{ x: -width * 0.4 }}
              animate={{ x: width }}
              transition={{ duration: 0.72, delay: 0.08, ease: [0.4, 0, 0.2, 1] }}
            />
          </div>
        )}

        {/* Animasi titik password dengan peek karakter terakhir */}
        {!accepted && !showPassword && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 overflow-hidden"
            style={{
              right: rightReserve,
              borderRadius: RADIUS,
              maskImage: overflow < 0 ? FADE_LEFT : undefined,
              WebkitMaskImage: overflow < 0 ? FADE_LEFT : undefined,
            }}
          >
            <div
              className="absolute inset-y-0 left-0 transition-transform duration-200"
              style={{ transform: `translateX(${overflow}px)` }}
            >
              <AnimatePresence initial={false}>
                {chars.map((letter, i) => {
                  const home = PAD + i * PITCH;
                  return (
                    <motion.span
                      key={i}
                      className="absolute top-1/2 left-0"
                      style={{
                        width: DOT,
                        height: DOT,
                        marginTop: -DOT / 2,
                      }}
                      initial={{ x: home, opacity: 0, scale: 0.6 }}
                      animate={{ x: home, opacity: 1, scale: 1 }}
                      exit={{
                        opacity: 0,
                        scale: 0.4,
                        transition: { duration: reduced ? 0 : 0.14 },
                      }}
                      transition={{ duration: reduced ? 0 : 0.12 }}
                    >
                      <span
                        className={`absolute inset-0 rounded-full transition-[transform,background-color] duration-150 ${error ? "bg-destructive" : "bg-foreground"}`}
                        style={{
                          transform: peek === i ? "scale(0)" : "scale(1)",
                        }}
                      />
                      <span
                        className="absolute top-1/2 left-1/2 -translate-1/2 text-[15px] leading-none font-medium text-foreground transition-opacity duration-150"
                        style={{ opacity: peek === i ? 1 : 0 }}
                      >
                        {peek === i ? letter : ""}
                      </span>
                    </motion.span>
                  );
                })}
              </AnimatePresence>

              {count === 0 && focused !== "password" && (
                <span className="absolute top-1/2 left-4 -translate-y-1/2 whitespace-nowrap text-[15px] text-muted-foreground/80">
                  Masukan Password
                </span>
              )}

              {focused === "password" && (phase === "idle" || phase === "denied") && (
                <span
                  className="absolute top-1/2 left-0 -mt-2.5 h-5 w-px bg-foreground"
                  style={{
                    transform: `translateX(${PAD + count * PITCH - 1}px)`,
                    animation: reduced
                      ? undefined
                      : "split-login-caret 1.1s step-end infinite",
                  }}
                />
              )}
            </div>
          </div>
        )}

        {/* Centang hijau saat terverifikasi */}
        {accepted && (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 text-base font-semibold"
            style={{ color: SUCCESS }}
            initial={{ opacity: 0, scale: reduced ? 1 : 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{
              duration: reduced ? 0 : 0.24,
              delay: 0.08,
              ease: EASE,
            }}
          >
            <svg viewBox="0 0 16 16" className="size-5.5" fill="none">
              <motion.path
                d="M3.2 8.4l3.1 3.1 6.5-7"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: reduced ? 1 : 0 }}
                animate={{ pathLength: 1 }}
                transition={{
                  duration: reduced ? 0 : 0.34,
                  delay: reduced ? 0 : 0.14,
                  ease: [0.3, 0, 0.1, 1],
                }}
              />
            </svg>
            {verifiedLabel}
          </motion.div>
        )}

        {/* Input password asli */}
        <input
          ref={passwordRef}
          id={`${id}-password`}
          type={showPassword ? "text" : "password"}
          name="password"
          autoComplete="current-password"
          placeholder={showPassword ? "Masukan Password" : undefined}
          value={password}
          disabled={busy}
          aria-invalid={error}
          aria-describedby={message ? `${id}-message` : undefined}
          onChange={(e) => handlePasswordChange(e.target.value)}
          onSelect={keepCaretAtEnd}
          onFocus={() => setFocused("password")}
          onBlur={() => setFocused((f) => (f === "password" ? null : f))}
          style={{ borderRadius: RADIUS }}
          className={`absolute inset-0 size-full cursor-text bg-transparent pl-4 pr-12 text-[15px] focus-visible:outline-none disabled:cursor-not-allowed ${
            accepted
              ? "pointer-events-none text-transparent caret-transparent"
              : showPassword
                ? "text-foreground placeholder:text-muted-foreground/80"
                : "text-transparent caret-transparent selection:bg-transparent selection:text-transparent"
          }`}
        />

        {/* Tombol tampilkan / sembunyikan kata sandi */}
        {!accepted && (
          <button
            type="button"
            tabIndex={0}
            disabled={busy}
            onClick={() => {
              setPeek(-1);
              setShowPassword((v) => !v);
            }}
            aria-label={
              showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
            }
            className={`absolute top-1/2 right-2.5 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground disabled:pointer-events-none disabled:opacity-50 ${focusRing}`}
          >
            {showPassword ? (
              <EyeOff className="size-4" />
            ) : (
              <Eye className="size-4" />
            )}
          </button>
        )}
      </div>

      {/* Baris pesan error tetap punya tinggi minimum agar card tidak melompat */}
      <div id={`${id}-message`} role="alert" className="min-h-7">
        <AnimatePresence initial={false}>
          {message && (
            <motion.p
              key={message}
              className="pt-1.5 text-[13px] leading-5 text-destructive"
              initial={{ opacity: 0, y: reduced ? 0 : -3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{
                opacity: 0,
                transition: { duration: reduced ? 0 : 0.12 },
              }}
              transition={{ duration: reduced ? 0 : 0.2, ease: "easeOut" }}
            >
              {message}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <button
        type="submit"
        disabled={busy}
        style={{ height: FIELD }}
        className={`flex w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-xl text-[15px] font-semibold transition-[background-color,color,box-shadow,filter] duration-300 disabled:pointer-events-none ${focusRing} ${
          accepted
            ? "bg-emerald-500/15 text-emerald-700 shadow-[inset_0_0_0_1px_color-mix(in_oklab,#10b981_35%,transparent)] dark:text-emerald-300"
            : "bg-primary text-primary-foreground shadow-[inset_0_1px_0_0_rgb(255_255_255/0.45),0_8px_24px_-8px_color-mix(in_oklab,var(--color-primary)_60%,transparent)] hover:brightness-95 active:brightness-90"
        }`}
      >
        <Swap id={buttonLabel} className="flex items-center gap-2">
          {spinning && <Spinner />}
          {buttonLabel}
        </Swap>
      </button>

      {demoAccounts && demoAccounts.length > 0 && (
        <div className={`mt-5 space-y-2.5 border-t border-foreground/12 pt-4 ${soft}`}>
          <p className="text-center text-[11px] font-medium tracking-wide text-foreground/70">
            Akun uji awal (development)
          </p>
          <div className="grid grid-cols-3 gap-2">
            {demoAccounts.map((acc) => (
              <button
                key={acc.username}
                type="button"
                disabled={busy}
                onClick={() =>
                  void submitForm({
                    username: acc.username,
                    password: acc.password,
                  })
                }
                className={`h-9 cursor-pointer rounded-xl border border-foreground/15 bg-foreground/6 text-xs font-medium text-foreground transition-colors hover:bg-foreground/12 active:bg-foreground/18 disabled:pointer-events-none disabled:opacity-50 ${focusRing}`}
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {footer && (
        <div className={`mt-5 border-t border-foreground/12 pt-4 ${soft}`}>
          {footer}
        </div>
      )}
    </form>
  );
}
