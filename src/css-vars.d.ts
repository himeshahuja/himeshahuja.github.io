import 'react';

// Lets style props set CSS custom properties, such as style={{ '--i': 2 }}.
declare module 'react' {
  interface CSSProperties {
    [name: `--${string}`]: string | number | undefined;
  }
}
