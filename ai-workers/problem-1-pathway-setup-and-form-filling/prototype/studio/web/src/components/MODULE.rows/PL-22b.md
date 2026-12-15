Entry points: PL-22b: the shared components in `components/ui/` take colours only from the token file's roles (the AI tone is `bg-ai`, `text-text-ai`, `border-l-ai`: `--color-ai`, `--color-text-ai`) and radii only from the 4/8/12 px tokens (`rounded`/`rounded-sm`, `rounded-lg`, `rounded-xl`, plus `none`/`full`; never `rounded-md`, 6 px on Tailwind 4.3.1).
Tests: tests/check_pl22b_components.ts
