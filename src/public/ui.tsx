// Komponen UI khusus halaman publik. Semua memakai variabel .pub-root,
// jadi tidak menimpa komponen cream/hijau yang dipakai halaman admin.

import { motion, useReducedMotion } from 'framer-motion'
import { Children, cloneElement, isValidElement, type ReactNode } from 'react'

export function PubButton({
  children,
  href,
  onClick,
  variant = 'solid',
  type,
  disabled,
  className = '',
}: {
  children: ReactNode
  href?: string
  onClick?: () => void
  variant?: 'solid' | 'ghost'
  type?: 'button' | 'submit'
  disabled?: boolean
  className?: string
}) {
  const cls = `pub-btn ${variant === 'ghost' ? 'pub-btn-ghost' : ''} ${
    disabled ? 'pointer-events-none opacity-40' : ''
  } ${className}`
  if (href) return <a href={href} className={cls}>{children}</a>
  return (
    <button type={type || 'button'} onClick={onClick} disabled={disabled} className={cls}>
      {children}
    </button>
  )
}

export function PubCard({
  children,
  className = '',
  hover = true,
}: {
  children: ReactNode
  className?: string
  hover?: boolean
}) {
  return (
    <div className={`${hover ? 'pub-card' : 'border border-[var(--pub-line)]'} ${className}`}>
      {children}
    </div>
  )
}

export function PubEyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="pub-label flex items-center gap-3">
      <span className="inline-block h-[1px] w-6 bg-[var(--pub-gold)]" />
      {children}
    </p>
  )
}

export function PubHeading({
  children,
  as: Tag = 'h2',
  size = 'md',
  className = '',
}: {
  children: ReactNode
  as?: 'h1' | 'h2' | 'h3'
  size?: 'lg' | 'md' | 'sm'
  className?: string
}) {
  const sizes = {
    lg: 'text-[clamp(34px,5.4vw,72px)] leading-[1.02]',
    md: 'text-[clamp(28px,4.2vw,52px)] leading-[1.05]',
    sm: 'text-[clamp(20px,2.6vw,30px)] leading-[1.12]',
  }
  return (
    <Tag className={`pub-serif ${sizes[size]} ${className}`} style={{ textWrap: 'balance' }}>
      {children}
    </Tag>
  )
}

export function PubSection({
  children,
  id,
  className = '',
  border = true,
}: {
  children: ReactNode
  id?: string
  className?: string
  border?: boolean
}) {
  return (
    <section
      id={id}
      className={`px-6 lg:px-12 ${border ? 'border-t border-[var(--pub-line)]' : ''} ${className}`}
    >
      <div className="mx-auto max-w-[1400px]">{children}</div>
    </section>
  )
}

export function PubField({
  label,
  children,
  hint,
  error,
  htmlFor,
}: {
  label: string
  children: ReactNode
  hint?: string
  error?: string
  htmlFor?: string
}) {
  const errId = error && htmlFor ? `${htmlFor}-err` : undefined
  const hintId = hint && !error && htmlFor ? `${htmlFor}-hint` : undefined
  const describedBy = [errId, hintId].filter(Boolean).join(' ') || undefined

  // Pesan error dan hint dihubungkan ke input lewat aria-describedby supaya
  // pembaca layar membacakannya saat fokus, bukan hanya terlihat secara visual.
  const field = Children.map(children, (child) =>
    isValidElement(child) && describedBy
      ? cloneElement(child as React.ReactElement<Record<string, unknown>>, {
          'aria-describedby': describedBy,
          'aria-invalid': error ? true : undefined,
        })
      : child
  )

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={htmlFor} className="pub-label">
        {label}
      </label>
      {field}
      {hint && !error && (
        <p id={hintId} className="text-[11px] text-[var(--pub-mute)]">
          {hint}
        </p>
      )}
      {error && (
        <p id={errId} role="alert" className="text-[11px] text-[#e08a7a]">
          {error}
        </p>
      )}
    </div>
  )
}

export const pubInputCls =
  'w-full bg-transparent border border-[var(--pub-line)] px-4 py-3 text-sm text-[var(--pub-cream)] ' +
  'outline-none transition-colors focus:border-[var(--pub-cream)] placeholder:text-[#9a948a]'

export function PubBadge({
  children,
  tone = 'netral',
}: {
  children: ReactNode
  tone?: 'netral' | 'ok' | 'warn' | 'bad'
}) {
  const map = {
    netral: 'border-[var(--pub-line)] text-[var(--pub-mute)]',
    ok: 'border-[#7fae6b]/50 text-[#a8c795]',
    warn: 'border-[var(--pub-gold)]/50 text-[var(--pub-gold)]',
    bad: 'border-[#e08a7a]/50 text-[#e08a7a]',
  }
  return (
    <span
      className={`inline-flex items-center border px-3 py-1 text-[10px] uppercase tracking-[0.18em] ${map[tone]}`}
    >
      {children}
    </span>
  )
}

export function PubReveal({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode
  delay?: number
  className?: string
}) {
  const reduced = useReducedMotion() ?? false
  if (reduced) return <div className={className}>{children}</div>
  return (
    <motion.div
      initial={false}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-10% 0px' }}
      transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1], delay }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function PubPageHead({
  eyebrow,
  title,
  intro,
  children,
}: {
  eyebrow: string
  title: string
  intro?: string
  children?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-6 pb-14 pt-36 lg:pt-44">
      <PubReveal>
        <PubEyebrow>{eyebrow}</PubEyebrow>
      </PubReveal>
      <PubReveal delay={0.06}>
        <PubHeading as="h1" size="lg" className="max-w-3xl">
          {title}
        </PubHeading>
      </PubReveal>
      {intro && (
        <PubReveal delay={0.12}>
          <p className="max-w-lg text-sm leading-relaxed text-[var(--pub-mute)]">{intro}</p>
        </PubReveal>
      )}
      {children}
    </div>
  )
}
