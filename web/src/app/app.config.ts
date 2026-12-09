import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';
import { providePrimeNG } from 'primeng/config';
import { provideInfrastructure } from '@infrastructure/provide-infrastructure';
import { environment } from '../environments/environment';

/**
 * Aura with a darker primary: Aura's emerald-500 with white text is 2.54:1 and fails WCAG 1.4.3 / 1.4.11.
 * Emerald-700 with white text is about 5.5:1. The focus ring is 2 px so it is visible on every surface.
 */
const BookStorePreset = definePreset(Aura, {
  semantic: {
    focusRing: { width: '2px', style: 'solid', color: '{primary.color}', offset: '2px' },
    colorScheme: {
      light: {
        primary: {
          color: '{primary.700}',
          contrastColor: '#ffffff',
          hoverColor: '{primary.800}',
          activeColor: '{primary.900}',
        },
      },
    },
  },
});

/** Composition root: the only file that wires layers together. */
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideInfrastructure(environment.apiBaseUrl),
    providePrimeNG({
      theme: {
        preset: BookStorePreset,
        options: {
          // Light only: the page layout is styled for light surfaces, so a system dark mode must not flip PrimeNG alone.
          darkModeSelector: false,
          cssLayer: { name: 'primeng', order: 'theme, base, primeng' },
        },
      },
    }),
  ],
};
