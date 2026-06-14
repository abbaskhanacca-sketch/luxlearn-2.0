import { forwardRef } from 'react';

/**
 * ScreenHeader — the frosted, sticky, safe-area-aware page header that was
 * copy-pasted across ~5 pages. Renders a translucent blurred bar pinned to the
 * top, padded for the device notch via env(safe-area-inset-top).
 *
 * Props:
 *   title     — string | node (page title, rendered text-title font-extrabold).
 *   subtitle  — optional string | node under the title (text-footnote, muted).
 *   left      — optional node in the leading slot (e.g. back / close button).
 *   right     — optional node in the trailing slot (e.g. StatPills + settings).
 *   center    — if true, center the title block (default false, left-aligned).
 *   border    — show bottom hairline border (default true).
 *   children  — optional extra row below the title row (e.g. a progress bar).
 *
 * The inner content is constrained to `max-w-2xl mx-auto` to match page frames.
 * className passes through to the <header> element; ref forwards to it.
 */
export const ScreenHeader = forwardRef(function ScreenHeader(
  {
    title,
    subtitle,
    left = null,
    right = null,
    center = false,
    border = true,
    className = '',
    children,
    ...props
  },
  ref
) {
  const classes = [
    'sticky top-0 z-20',
    border ? 'frosted' : 'bg-surface/80 backdrop-blur-lg',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <header
      ref={ref}
      className={classes}
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      {...props}
    >
      <div className="max-w-2xl mx-auto px-4 py-3">
        <div className="flex items-center gap-3 min-h-header">
          {left != null && <div className="flex items-center shrink-0">{left}</div>}

          <div
            className={[
              'flex-1 min-w-0',
              center ? 'text-center' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {title != null &&
              (typeof title === 'string' ? (
                <h1 className="text-title font-extrabold text-content truncate">{title}</h1>
              ) : (
                title
              ))}
            {subtitle != null &&
              (typeof subtitle === 'string' ? (
                <p className="text-footnote text-content-subtle truncate">{subtitle}</p>
              ) : (
                subtitle
              ))}
          </div>

          {right != null && (
            <div className="flex items-center gap-2 shrink-0">{right}</div>
          )}
        </div>
        {children}
      </div>
    </header>
  );
});
