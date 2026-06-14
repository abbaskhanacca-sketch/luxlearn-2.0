import { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';

/**
 * Button — chunky, tactile, Duolingo-style button with a pressed bottom-border
 * "ledge" that compresses on tap. Presentational; forwards ref + native props.
 *
 * Variants:
 *   primary   — brand green, ledge (default)
 *   secondary — owl blue, ledge
 *   danger    — red, ledge
 *   ghost     — quiet outline, no ledge (scale-on-press instead)
 *
 * Sizes: sm | md | lg  (md default). All sizes are >= 44px tall for touch.
 */
const VARIANT_CLASS = {
  primary: 'btn-primary btn-pressable',
  secondary: 'btn-secondary btn-pressable',
  danger: 'btn-danger btn-pressable',
  ghost: 'btn-ghost',
};

const SIZE_CLASS = {
  sm: 'h-11 px-4 text-footnote',
  md: 'h-12 px-5 text-callout',
  lg: 'h-14 px-7 text-callout',
};

const SPINNER_SIZE = { sm: 16, md: 18, lg: 20 };

export const Button = forwardRef(function Button(
  {
    variant = 'primary',
    size = 'md',
    fullWidth = false,
    loading = false,
    disabled = false,
    leftIcon = null,
    rightIcon = null,
    type = 'button',
    className = '',
    children,
    ...props
  },
  ref
) {
  const isDisabled = disabled || loading;
  const classes = [
    'btn',
    VARIANT_CLASS[variant] || VARIANT_CLASS.primary,
    SIZE_CLASS[size] || SIZE_CLASS.md,
    fullWidth ? 'w-full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      ref={ref}
      type={type}
      className={classes}
      disabled={isDisabled}
      aria-disabled={isDisabled}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <>
          <Loader2 size={SPINNER_SIZE[size]} className="animate-spin" aria-hidden="true" />
          <span>{children}</span>
        </>
      ) : (
        <>
          {leftIcon}
          {children}
          {rightIcon}
        </>
      )}
    </button>
  );
});
