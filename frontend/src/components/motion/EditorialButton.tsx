'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

interface EditorialButtonProps {
  href?: string;
  onClick?: () => void;
  children: React.ReactNode;
  variant?: 'dark' | 'light' | 'vermilion';
  withArrowCircle?: boolean;
  className?: string;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
}

export function EditorialButton({
  href,
  onClick,
  children,
  variant = 'dark',
  withArrowCircle = false,
  className = '',
  type = 'button',
  disabled = false,
}: EditorialButtonProps) {
  const variantStyles = {
    dark: 'border-[#F5F7FA]/35 text-[#F5F7FA] hover:border-[#E64B33] hover:bg-[#E64B33] hover:text-white',
    light:
      'border-[#141414]/35 text-[#141414] hover:border-[#141414] hover:bg-[#141414] hover:text-[#ECECE8]',
    vermilion:
      'border-white/55 text-white hover:bg-white hover:text-[#E64B33]',
  }[variant];

  const circleBorder =
    variant === 'light'
      ? 'border-current'
      : 'border-current';

  const content = (
    <span className="inline-flex items-center justify-between gap-4 w-full">
      <span className="font-mono text-xs uppercase tracking-[0.2em]">{children}</span>
      {withArrowCircle && (
        <span
          className={`inline-flex items-center justify-center w-8 h-8 rounded-full border ${circleBorder} transition-transform duration-300 group-hover:translate-x-1`}
        >
          <ArrowRight className="w-3.5 h-3.5" />
        </span>
      )}
    </span>
  );

  const baseClass = `group inline-flex items-center border px-5 py-3 transition-colors duration-300 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${variantStyles} ${className}`;

  if (href) {
    return (
      <Link href={href} className={baseClass}>
        {content}
      </Link>
    );
  }

  return (
    <button type={type} onClick={onClick} disabled={disabled} className={baseClass}>
      {content}
    </button>
  );
}
