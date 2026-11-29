import { useId, type ComponentPropsWithoutRef, type ReactNode } from "react";

import type { AutoSimulateInput } from "@/lib/auto-simulate/orchestrator";
import styles from "./launch-controls.module.css";

// From the top, clockwise: 乾、巽、坎、艮、坤、震、离、兑.
const trigrams = [
  [1, 1, 1], [1, 1, 0], [0, 1, 0], [0, 0, 1],
  [0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 1, 1],
] as const;
const radii = [8.2, 10.1, 12];
const solidLine = [[377.4, 382.6]];
const brokenLine = [[377.4, 379.35], [380.65, 382.6]];

function CardFrame() {
  const id = useId();
  const clipId = `${id}-eye`;
  const gradientId = `${id}-platinum`;

  return (
    <div className={styles.frame} aria-hidden="true">
      <svg className={styles.outline} viewBox="0 24 760 416" preserveAspectRatio="none" fill="none">
        <path d="M 326 24 L 18 24 Q 10 24 10 32 L 10 422 Q 10 430 18 430 L 742 430 Q 750 430 750 422 L 750 32 Q 750 24 742 24 L 448 24"
          stroke="rgba(180,205,250,0.42)" strokeWidth="0.75" vectorEffect="non-scaling-stroke" />
        <rect x="19" y="33" width="722" height="388" rx="6"
          stroke="rgba(155,180,232,0.18)" strokeWidth="0.45" vectorEffect="non-scaling-stroke" />
        <g className={styles.filigree} stroke="rgba(205,222,255,0.48)" strokeWidth="0.55">
          <path d="M 19 66 C 19 42, 34 33, 56 33 M 25 54 C 25 40, 35 38, 46 38" />
          <path d="M 741 66 C 741 42, 726 33, 704 33 M 735 54 C 735 40, 725 38, 714 38" />
          <path d="M 19 388 C 19 412, 34 421, 56 421 M 25 400 C 25 414, 35 416, 46 416" />
          <path d="M 741 388 C 741 412, 726 421, 704 421 M 735 400 C 735 414, 725 416, 714 416" />
        </g>
      </svg>
      <svg className={styles.eye} viewBox="306 0 148 48" fill="none">
        <defs>
          <clipPath id={clipId}>
            <path d="M 326 24 C 348 8, 392 8, 420 26.5 C 392 40, 350 40, 326 24 Z" />
          </clipPath>
          <linearGradient id={gradientId}>
            <stop offset="0%" stopColor="#9BB4E8" stopOpacity="0.3" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#9BB4E8" stopOpacity="0.3" />
          </linearGradient>
        </defs>

        <g clipPath={`url(#${clipId})`}>
          <circle cx="380" cy="24" r="14.5" fill="#02050E" stroke="rgba(170,198,255,0.45)" strokeWidth="0.6" />
          <g className={styles.ring} stroke="rgba(218,232,255,0.78)" strokeWidth="0.65">
            {trigrams.map((trigram, sector) => (
              <g key={sector} transform={`rotate(${sector * 45} 380 24)`}>
                {trigram.map((yang, index) => {
                  const y = 24 - radii[index];
                  return (yang ? solidLine : brokenLine).map(([x1, x2]) => (
                    <line key={`${index}-${x1}`} x1={x1} x2={x2} y1={y} y2={y} />
                  ));
                })}
              </g>
            ))}
          </g>
          <path d="M 371 15 A 12 12 0 0 0 369 29 A 10.5 10.5 0 0 1 371 15 Z" fill="#FFFFFF" opacity="0.92" />
          <path className={styles.slit} d="M 380 13.5 C 382.2 19, 382.2 29, 380 34.5 C 377.8 29, 377.8 19, 380 13.5 Z" fill="#FFFFFF" />
        </g>

        <path d="M 314 24 C 344 7, 394 7, 420 26.5"
          stroke={`url(#${gradientId})`} strokeWidth="1.25" strokeLinecap="round" />
        <path d="M 332 27.5 C 358 39, 394 38, 420 26.5 C 430 22, 439 24, 448 24"
          stroke={`url(#${gradientId})`} strokeWidth="0.85" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export function AstralMasterCard({
  children,
  className = "",
  deducing = false,
}: {
  children: ReactNode;
  className?: string;
  deducing?: boolean;
}) {
  return (
    <section className={`${styles.tokens} ${styles.card} ${className}`} data-deducing={deducing || undefined}>
      <CardFrame />
      <div className={styles.body}>{children}</div>
    </section>
  );
}

export function AstralDeductionButton({
  children,
  type = "button",
  className = "",
  deducing = false,
  ...props
}: ComponentPropsWithoutRef<"button"> & { deducing?: boolean }) {
  const gradientId = `${useId()}-blade`;
  const blade = `url(#${gradientId})`;

  return (
    <button {...props} type={type} className={`${styles.tokens} ${styles.trigger} ${className}`}
      data-deducing={deducing || undefined}>
      <svg viewBox="0 0 288 68" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId}>
            <stop offset="0%" stopColor="#9BB4E8" stopOpacity="0.2" />
            <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.98" />
            <stop offset="82%" stopColor="#DCE8FF" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#9BB4E8" stopOpacity="0.15" />
          </linearGradient>
        </defs>
        <path className={styles.companionTop} d="M 14 27 C 66 9, 178 7, 232 34"
          stroke="rgba(155,180,232,0.45)" strokeWidth="0.4" />
        <path className={styles.companionBottom} d="M 52 46 C 102 61, 184 59, 232 34 C 248 26, 266 25, 282 28"
          stroke="rgba(225,236,255,0.38)" strokeWidth="0.45" />
        <path d="M 8 29 C 68 8, 178 6, 232 34 C 178 9.2, 68 11, 8 29 Z" fill={blade} />
        <path d="M 54 44 C 46 41, 44 35, 50 33 C 54 32, 56 36, 53 38"
          stroke="rgba(218,232,255,0.75)" strokeWidth="0.65" strokeLinecap="round" />
        <path d="M 54 44 C 106 58, 184 56, 232 34 C 249 26.5, 267 26, 284 29"
          stroke={blade} strokeWidth="1.15" strokeLinecap="round" />
        <path d="M 136 55 L 144 58.5 L 152 55 L 144 53 Z" fill="rgba(232,240,255,0.65)" />
        <g transform="translate(232 34)">
          <circle r="3.4" fill="#060C1E" stroke="#FFFFFF" strokeWidth="0.7" />
          <path d="M 0 -5 L 0.9 -0.9 L 5 0 L 0.9 0.9 L 0 5 L -0.9 0.9 L -5 0 L -0.9 -0.9 Z"
            fill="#FFFFFF" />
        </g>
        <path className={styles.photon} d="M 8 29 C 68 8, 178 6, 232 34 C 249 26.5, 267 26, 284 29"
          stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
        <path className={styles.photon} d="M 54 44 C 106 58, 184 56, 232 34 C 249 26.5, 267 26, 284 29"
          stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
      <span className={styles.triggerLabel}>{children}</span>
    </button>
  );
}

type TimeWindow = AutoSimulateInput["timeWindow"];
const horizons = [
  { value: "30_days", label: "未来 30 天" },
  { value: "90_days", label: "未来 90 天" },
] as const;

export function AstralHorizon({
  value,
  onChange,
}: {
  value: TimeWindow;
  onChange: (value: TimeWindow) => void;
}) {
  const name = useId();

  return (
    <fieldset className={`${styles.tokens} ${styles.horizons}`}>
      <legend>推演周期</legend>
      <div className={styles.chips}>
        {horizons.map((option) => (
          <label key={option.value} className={styles.chip}>
            <input type="radio" name={name} value={option.value} checked={value === option.value}
              onChange={() => onChange(option.value)} />
            <span className={styles.chipFace}>
              <svg viewBox="0 0 120 34" preserveAspectRatio="none" aria-hidden="true">
                <path d="M 10 1 L 110 1 M 10 33 L 110 33" stroke="rgba(220,235,255,0.65)" strokeWidth="0.65" vectorEffect="non-scaling-stroke" />
                <path d="M 14 4 L 106 4 M 14 30 L 106 30" stroke="rgba(140,172,235,0.35)" strokeWidth="0.35" vectorEffect="non-scaling-stroke" />
                <path d="M 10 1 L 2 17 L 10 33 M 110 1 L 118 17 L 110 33"
                  fill="none" stroke="rgba(220,235,255,0.75)" strokeWidth="0.65" vectorEffect="non-scaling-stroke" />
                <circle cx="8" cy="17" r="1.4" fill="#FFFFFF" />
                <circle cx="112" cy="17" r="1.4" fill="#FFFFFF" />
              </svg>
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function AstralOpticalInput({
  label,
  id,
  ...props
}: Omit<ComponentPropsWithoutRef<"input">, "type" | "placeholder"> & { label: ReactNode }) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div className={`${styles.tokens} ${styles.inputWrap}`}>
      <input {...props} id={inputId} className={styles.input} type="text" placeholder=" " />
      <label className={styles.inputLabel} htmlFor={inputId}>{label}</label>
      <svg className={styles.inputLine} viewBox="0 0 400 14" preserveAspectRatio="none" fill="none" aria-hidden="true">
        <path d="M 10 8 C 4 8, 3 4, 7 3" stroke="rgba(200,220,255,0.55)" strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
        <path d="M 10 8 L 368 8 C 378 8, 386 4, 398 5" stroke="rgba(230,240,255,0.72)" strokeWidth="0.65" vectorEffect="non-scaling-stroke" />
        <path d="M 16 11 L 364 11" stroke="rgba(145,175,232,0.3)" strokeWidth="0.35" vectorEffect="non-scaling-stroke" />
        <circle cx="368" cy="8" r="1.8" fill="#FFFFFF" />
      </svg>
    </div>
  );
}

export function AstralEscapement({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}) {
  return (
    <button className={`${styles.tokens} ${styles.toggle}`} type="button" role="switch"
      aria-checked={checked} onClick={() => onChange(!checked)}>
      <span>{children}</span>
      <svg viewBox="0 0 54 24" width="54" height="24" aria-hidden="true">
        <path d="M 6 1 L 48 1 L 53 6 L 53 18 L 48 23 L 6 23 L 1 18 L 1 6 Z"
          fill="rgba(7,14,34,0.6)" stroke="rgba(190,214,255,0.55)" strokeWidth="0.65" />
        <line x1="12" y1="12" x2="42" y2="12" stroke="rgba(155,180,232,0.35)" strokeWidth="0.5" />
        <g className={styles.knob}>
          <path d="M 14 5 L 21 12 L 14 19 L 7 12 Z" fill="#FFFFFF" />
          <path d="M 14 2.5 L 23.5 12 L 14 21.5 L 4.5 12 Z"
            fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.5" />
        </g>
      </svg>
    </button>
  );
}
