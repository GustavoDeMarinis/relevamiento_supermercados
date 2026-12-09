# Issue 0007 — Mail texts and recipients

**Status:** closed · **Type:** fix
**Views:** https://claude.ai/artifact/GzD12tmDVQKMi98Nb8qBjL (approved by the user, 2026-12-09)

## Goal

The mail that step 3 of the submit wizard opens in Gmail uses the text the user asked
for, in place of "Hola, adjunto el relevamiento.". The step 3 preview shows the same
text. She sends from an Outlook account, so the wizard stops naming Gmail. The mail
always goes to the same 3 addresses: she saves them once on her phone and the mail opens
with them in "Para".

## Decisions

- **With a link** (user, 2026-12-09), exactly:
  ```
  Buenos días. Adjunto la lista de ofertas y el link con las fotos correspondientes a esta semana.
  Link: <link>

  Saludos!
  ```
- **Without a link** (she skipped the album), the link parts are dropped (user, 2026-12-09):
  ```
  Buenos días. Adjunto la lista de ofertas correspondiente a esta semana.

  Saludos!
  ```
- **Mail app:** `mailto:` opens the phone's default mail app (Outlook for her), so nothing
  technical changes. The texts stop saying "Gmail" (user, 2026-12-09):
  - "Abrir Gmail" → "Abrir el mail";
  - "En Gmail elegís a quién mandarlo…" → "En el mail adjuntás el Excel con el clip y lo
    mandás." (the recipients now come from the app);
  - "Volver a Gmail" → "Volver al mail".
- **Recipients:**
  - **Where they live:** saved only on her phone, in IndexedDB under the key
    `recipients`. They are never in the code or the repo, which is public (user,
    2026-12-09). Boards and tests use example addresses only.
  - **Step 3:** a "Para" card lists them, with a "Cambiar" button. With none saved, the
    card says «Cargá una vez a quién se manda y queda guardado en el teléfono.» and has an
    "Agregar destinatarios" button. She can still go on and pick them in the mail app.
  - **Edit:** a sheet "Destinatarios" with a text box, one address per line, and
    "Cancelar" / "Guardar". On save, lines are trimmed, empty ones dropped, and commas or
    spaces also split addresses. There is no format validation, like the price.
  - **Kept across surveys:** loading a new Excel (`createSurvey` → `clear()`) keeps
    `recipients`.
  - **`mailto:`:** the recipients go comma-separated before `?`
    (`mailto:a@x,b@y?subject=…`); with none saved, it stays `mailto:?subject=…`.
- **Its own issue:** 0006 stays closed as tested (user, 2026-12-09).
- **Compare:** the `submit:mail`, `submit:mail-nolink` and `submit:sent` entries move from
  the 0006 board to this issue's board `docs/design/boards/0007-mail.html`, because their
  texts change. `submit:mail-noto` and `submit:recipients` are new. The rest of 0006 is
  unchanged.

## Acceptance criteria

1. `pnpm typecheck`, `pnpm build`, `pnpm test` and `pnpm check:ui` green.
2. Unit tests: `mailBody(link)` returns the first text with the link; `mailBody('')` and
   `mailBody('  ')` return the second.
3. `pnpm check:ui` compares `submit:mail`, `submit:mail-nolink`, `submit:mail-noto`,
   `submit:recipients` and `submit:sent` against the 0007 board with zero mismatches. Every other entry stays green.
4. CLAUDE.md §2 "Submit" shows the new body, the default mail app (not Gmail) and the
   saved recipients.
5. No UI text in `src/app/` says "Gmail". No real address appears in the repo.
6. Unit tests: `parseRecipients` splits by lines, commas and spaces and drops empties;
   `mailtoUrl` puts the recipients before `?`, and has none when the list is empty.
7. Headless check (synthetic fixture):
   - saving 3 addresses shows them in "Para", and they are still there after a reload;
   - they are still there after loading another Excel;
   - the "Abrir el mail" link starts with `mailto:` followed by the 3 addresses.
8. 📱 On her phone: she saves the 3 real addresses. "Abrir el mail" opens Outlook (or
   asks which app) with the 3 addresses in "Para", the subject and the new body with the
   album link. She attaches the Excel and sends the mail.

## Out of scope

- ❌ Greeting by time of day ("Buenas tardes"): the text is fixed.
- ❌ Changing the subject or the rest of the wizard.
- ❌ Writing the real addresses anywhere in the repo or the build (it is public).
- ❌ The spike page (`src/spike/main.tsx`): it is a 0001 test page and stays as it was.

## Steps

### 1. Approval and board
- [x] 👤 User approves the artifact (or asks for changes, which are published and re-approved first).
- [x] Copy the approved artifact HTML to `docs/design/boards/0007-mail.html`.

### 2. Text
- [x] Change `mailBody` in `src/submit/texts.ts` to the two texts in Decisions.
- [x] Update the `mailBody` tests in `src/submit/texts.test.ts` (criterion 2).
- [x] Check that the step 3 preview keeps the line breaks (`white-space: pre-line`).
- [x] In `src/app/Submit.tsx`, change "Abrir Gmail", "En Gmail elegís…" and "Volver a Gmail" to the texts in Decisions. Rename `openGmail` and the `open-gmail` hook only if the board renamed them (it didn't: keep `open-gmail`).

### 3. Recipients
- [x] `src/submit/recipients.ts`: `parseRecipients(text)`, plus load and save of the `recipients` key.
- [x] Keep `recipients` when `createSurvey` clears the database.
- [x] `mailtoUrl(to, subject, body)` puts the recipients before `?`.
- [x] Tests for criterion 6.
- [x] Step 3: the "Para" card (list + "Cambiar") and the empty card ("Agregar destinatarios").
- [x] The "Destinatarios" sheet: text box, "Cancelar" / "Guardar". It is a history layer, so Android back closes it.

### 4. Compare
- [x] In `tools/ui-compare/pages.mjs`, point the `submit:mail`, `submit:mail-nolink` and `submit:sent` entries at `0007-mail.html`.
- [x] Add the `submit:mail-noto` and `submit:recipients` entries (example addresses only; root for the short frame).
- [x] `pnpm check:ui` green.

### 5. Docs
- [x] CLAUDE.md §2 "Submit": replace the body text with the new one, and say that the link part is dropped when there is no link.
- [x] CLAUDE.md §2 "Submit": step (3) opens the phone's default mail app via `mailto:` (Outlook for her), not Gmail.
- [x] CLAUDE.md §2 "Submit": replace "The recipient is chosen by her in Gmail" with the saved recipients (on her phone only, never in the repo).

### 6. Verification
- [x] Criterion 1: typecheck, build, test, check:ui green.
- [x] Criterion 2: `pnpm test`.
- [x] Criterion 3: `pnpm check:ui` with zero mismatches.
- [x] Criterion 4: read CLAUDE.md §2.
- [x] Criterion 5: `grep -rn Gmail src/app` finds no UI text (implementer). The real addresses appear nowhere in the working tree, the build or the git history (main session, 2026-12-09).
- [x] Criterion 6: `pnpm test`.
- [x] Criterion 7: headless Playwright script against the dev server; delete it afterwards.
- [x] 👤 User: commit and push; the deploy is green.
- [x] 📱 Criterion 8 on her phone.
