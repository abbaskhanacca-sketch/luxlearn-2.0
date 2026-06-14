import { forwardRef } from 'react';

/**
 * Card — rounded surface with a soft shadow. Presentational; forwards ref.
 *
 * Props:
 *   elevated   — use the stronger pop shadow.
 *   interactive— hover-lift + press-depress affordance (adds .card-pressable).
 *   as         — element/component to render as ('div' default; pass 'button'
 *                or motion.div for pressable cards with onClick).
 *   padding    — 'none' | 'sm' | 'md' | 'lg'  (md default).
 */
const PADDING_CLASS = {
  none: '',
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-6',
};

export const Card = forwardRef(function Card(
  {
    as: Component = 'div',
    elevated = false,
    interactive = false,
    padding = 'md',
    className = '',
    children,
    ...props
  },
  ref
) {
  const classes = [
    elevated ? 'card-elevated' : 'card',
    interactive ? 'card-pressable' : '',
    PADDING_CLASS[padding] ?? PADDING_CLASS.md,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Component ref={ref} className={classes} {...props}>
      {children}
    </Component>
  );
});
