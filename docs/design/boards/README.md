# Boards

Boards are copies of approved artifacts (the HTML the user approved for an issue's views).

- Named `NNNN-<screen>.html` (issue number, then screen).
- `pnpm check:ui` compares the app against these copies, never against the live artifact.
- Never edited by hand, except to fix a disagreement the user approved.
