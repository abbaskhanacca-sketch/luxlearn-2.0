import { forwardRef } from 'react';

/**
 * IconButton — round, soft-surface button for a single icon (header actions,
 * close buttons, etc). Presentational; forwards ref + native props.
 * `label` is REQUIRED and maps to aria-label for accessibility.
 *
 * Sizes (all touch-friendly): sm 36px, md 40px, lg 44px.
 * Variants: soft (default neutral surface) | ghost (transparent) | primary.
 */
const SIZE_CLASS = {
  sm: 'w-9 h-9',
  md: 'w-10 h-10',
  lg: 'w-11 h-11',
};

const VARIANT_CLASS = {
  soft: 'btn-icon',
  ghost: 'btn-icon !bg-transparent hover:!bg-surface-sunken',
  primary: 'btn-icon !bg-primary !text-on-primary',
};

export const IconButton = forwardRef(function IconButton(
  {
    label,
    size = 'md',
    variant = 'soft',
    disabled = false,
    type = 'button',
    className = '',
    children,
    ...props
  },
  ref
) {
  const classes = [
    VARIANT_CLASS[variant] || VARIANT_CLASS.soft,
    SIZE_CLASS[size] || SIZE_CLASS.md,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      disabled={disabled}
      aria-disabled={disabled}
      className={classes}
      {...props}
    >
      {children}
    </button>
  );
});
