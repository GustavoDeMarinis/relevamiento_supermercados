---
name: issue
description: Writes a work issue in issues/ with the project's canonical format (short header + granular sequential checkbox steps grouped by sections), and publishes an artifact with the views when the issue touches UI. Use when the user asks to "write/prepare/create an issue", "issue NNNN", or to plan a piece of work before implementing it.
---

# /issue — write an issue

An issue is a **planning document written before touching code**: the contract of what
goes in, what doesn't, and how we know it's done. Its body is a checklist that tells, at
any moment, exactly which step we are on.

**This skill produces the document (and its artifact, if it has views). It does not
implement.** Implementation is `/implement-issue`. Stop when the `.md` is written and
the user has the artifact link.

> **Expected model: Opus.** This skill runs inline on whatever model drives the
> conversation; writing an issue is the most interactive part of the flow (questions to
> the user), so a subagent can't do it. If you are on a smaller model, say so in your
> first reply so the user can switch with `/model opus`.

## Procedure

### 1. Read the context first

Always:

- `CLAUDE.md` — especially §0 (ask, don't assume), §2 (decisions) and §7 (roadmap).
- The previous issue in `issues/` — current format and what's already done.
- The code the issue will touch. An issue describing files that don't exist, or that
  ignores what's already built, is worse than none.

### 2. Ask

Per CLAUDE.md §0: **every open question goes to the user** before writing — use
`AskUserQuestion`, recommended option first marked "(Recommended)". Don't ask what
CLAUDE.md §2 already decides or what you can verify by reading the repo. Answers go in
the issue's **Decisions** list.

### 3. File name

`issues/NNNN - <Title>.md`

- `NNNN` = 4 digits, zero-padded, next free number in `issues/`.
- `<Title>` in English, short, names the deliverable (`0002 - Load Excel and autosave`).

### 4. Draw the views (if the issue touches UI)

If the issue changes anything visible, **it isn't finished without its artifact**:

- Call the artifacts `guide` tool (topics `pages` and `design`) before the first publish
  of the session, then publish **one new artifact for this issue** with
  `publish_version` (title `NNNN - <Title>`).
- Phone-sized frames (≈ 390×844), UI text in Spanish (Argentina), large touch targets.
- **Every component with several states shows all of them.** Draw each screen once in
  its main state; other states of a component go in a labelled **state strip** next to
  or below it (empty / filled / offer on / with photo / no photo / loading / error…).
- The artifact must be machine-comparable: define the tokens as CSS variables in one
  `:root` block (`--color-*`, `--font-*`, `--text-*`, `--radius-*`, `--space-*`,
  `--size-*`), use only `var(--…)` elsewhere, mark every phone frame and state-strip item
  with `data-ui-screen="<screen>"` / `data-ui-screen="<screen>:<state>"` and every part
  with `data-ui="<part>"`.
- The issue's steps include "copy approved board to `docs/design/boards/NNNN-<screen>.html`"
  and "add the screen to `tools/ui-compare/pages.mjs`", and its verification includes
  `pnpm check:ui` green.
- Put the artifact link in the issue header and tell the user which screens and states
  it shows. The user approves the artifact before implementation.

### 5. Write with the template

Exact sections, in this order:

```markdown
# Issue NNNN — <Title>

**Status:** open · **Type:** feature|chore|fix|spike
**Views:** <artifact link> | none

## Goal

Two to four lines: the observable end state and why now.

## Decisions

- <axis>: <choice> — <why, half a line>. (Only what was decided for this issue; omit the
  section if nothing was.)

## Acceptance criteria

1. Observable, checkable by someone who didn't write the issue.
2. ...

## Out of scope

- ❌ <topic>: what doesn't go in and, if it leaves a gap, how it's covered meanwhile.

## Steps

### 1. <Section>
- [ ] Granular, sequential step: one action, verifiable without ambiguity.
- [ ] ...

### 2. <Section>
- [ ] ...

### N. Verification
- [ ] One step per acceptance criterion, saying how it is checked (command, test, script).
- [ ] 📱 Manual on her phone: <what to do and what should happen> (ticked by the user only).
- [ ] 👤 Manual by the user, off the phone (GitHub settings, push, open a file in Excel).

## Results

(Spikes only: findings written after the tests.)
```

## Content rules

- **Steps**: granular (one action each), sequential (in the order they will be done),
  grouped by section. If a step can't be ticked unambiguously, rewrite it. Done steps are
  ticked `[x]`, never deleted.
- **Verification is part of the steps**, the last section; every acceptance criterion has
  a matching step. Anything that needs the physical phone (camera, share sheet, install,
  airplane mode) is marked 📱; anything else only the user can do (GitHub settings,
  pushing, opening a file in Excel) is marked 👤. Both are ticked by the user, never by
  Claude.
- **Out of scope** is never empty.
- **Acceptance criteria** are behaviours and commands, not adjectives.
- Respect CLAUDE.md §2 and §3: never commit sample Excel data, patch cells instead of
  rewriting the workbook, UI in Spanish, code/docs in English.

### 6. Sync the roadmap

Update the matching line in `CLAUDE.md` §7 with the issue number and title. The roadmap
and the issues must not contradict each other.

## Anti-patterns

- Writing without reading the code it touches.
- Deciding something yourself instead of asking (CLAUDE.md §0).
- Steps that bundle several actions, or a list of files with no expected behaviour.
- A UI issue without an artifact, or an artifact showing a component in only one state.
- Starting to implement instead of delivering the document.
