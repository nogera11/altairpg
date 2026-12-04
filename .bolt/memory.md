# Project memory

## Product intent & audience

- App (Vite + React) targeted at Spanish-speaking users; UI language is Spanish, including error/404 screens.

## Brand personality & voice

- UI copy in Spanish uses a friendly, direct tone with short labels and action-oriented buttons ("Intentar de nuevo", "Ir al inicio").

## Visual design & UX direction

- Error states follow a consistent pattern: clear message plus primary/secondary action buttons (retry + go home).
- 404 page pattern: title ("Página no encontrada") with a single "Ir al inicio" action.

## Decisions, constraints & rationale

- UI language standardized to Spanish across all screens, including error/404/boot-failure screens, to match the audience.
- The externally served pre-load error page was also translated so users see Spanish even before the app loads.

## Open questions & assumptions

- Assumed Spanish is the only supported language (no i18n infrastructure mentioned); may need localization setup if multi-language is desired.
- Possible remaining English strings in rarely visited screens; user was asked to report any.