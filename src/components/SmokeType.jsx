import { memo } from 'react';

const DEFAULT_LINES = ['把好奇', '做成看得见的', '形状'];

/**
 * Smoke Type
 * ------------------------------------------------------------------
 * A lightweight, dependency-free take on the “text condenses out of
 * drifting smoke, letter by letter” headline effect.
 *
 * The animation is intentionally CSS-only:
 *   - every character has a sharp layer (`.smoke-type__ink`) and a
 *     blurred smoke clone (the ::before pseudo-element);
 *   - a single CSS custom property per character (`--delay`) controls
 *     the stagger;
 *   - no scroll listener, canvas loop or layout read on the main thread.
 *
 * That keeps the hero smooth while the 20 MB background video decodes.
 * `prefers-reduced-motion` shows the final state immediately.
 */
function SmokeType({ lines = DEFAULT_LINES, className = '', ...rest }) {
  let order = 0;

  const totalChars = lines.reduce((total, line) => total + Array.from(line).length, 0);
  const label = lines.join(' ');
  const dotDelay = `${220 + totalChars * 58}ms`;

  return (
    <h1
      className={`forest-hero__title smoke-type${className ? ` ${className}` : ''}`}
      aria-label={label}
      {...rest}
    >
      {lines.map((line, lineIndex) => (
        <span className="smoke-type__line" key={`${lineIndex}-${line}`} aria-hidden="true">
          {Array.from(line).map((char, charIndex) => {
            const index = order;

            order += 1;

            return (
              <span
                className="smoke-type__char"
                data-char={char}
                style={{
                  '--delay': `${220 + index * 58}ms`,
                  '--smoke-delay': `${110 + index * 58}ms`,
                }}
                key={`${lineIndex}-${charIndex}`}
              >
                <span className="smoke-type__ink">{char}</span>
              </span>
            );
          })}

          {lineIndex === lines.length - 1 ? (
            <span
              className="forest-hero__dot smoke-type__dot"
              style={{ '--dot-delay': dotDelay }}
              aria-hidden="true"
            />
          ) : null}
        </span>
      ))}
    </h1>
  );
}

export default memo(SmokeType);