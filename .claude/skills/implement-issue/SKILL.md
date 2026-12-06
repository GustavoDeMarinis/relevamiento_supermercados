---
name: implement-issue
description: Implements an already written issue from issues/ by delegating it to the "do-implement-issue" subagent (Sonnet), which writes the code step by step, verifies the acceptance criteria for real and ticks the issue's checkboxes. Use when the user asks "implement issue NNNN", "/implement-issue NNNN", or to execute an issue that is already written.
---

# /implement-issue — delegate implementation to do-implement-issue

Implementing and verifying is noisy (installs, builds, test output, scripts). That work
goes to a subagent (`.claude/agents/do-implement-issue.md`, Sonnet) that returns a
short report.

**This skill doesn't write the issue** — use `/issue` first. **It doesn't commit** — the
work stays in the working tree; committing is `/commit`.

## Procedure

### 1. Identify the issue (main session)

If the user gave a number, use it. Otherwise list `issues/` and look for
`**Status:** open`; if there is more than one, ask which.

Read **only the header** of the chosen issue (title, Status, Views) to confirm it exists
and isn't closed. If it has views, confirm the user already approved the artifact; if
not, ask before launching. If it's closed with every step `[x]`, say so and stop unless
the user explicitly asks to redo it.

### 2. Launch the subagent

`Agent` with `subagent_type: "do-implement-issue"`, in the background. The prompt only
needs: **which issue** (path) and **context the conversation has that the agent can't
derive** (decisions taken after the issue was written, agreed scope changes). Don't
repeat its own instructions.

### 3. Report

When it finishes, tell the user:

- **Failed criteria or blocking questions first.** If the agent stopped on an ambiguity,
  bring the question to the user (CLAUDE.md §0) — don't answer it yourself.
- What was built, in two or three lines.
- The real state of each acceptance criterion and how it was checked. If something was
  checked by code inspection rather than by running it, say so in those words.
- The 📱 (phone) and 👤 (user-only) steps the user has to do.

Then offer `/commit`. Don't commit unless the user asks.

## Anti-patterns

- Reading the whole issue in the main session "to double check".
- Presenting the agent's report as your own verification, or softening a failure.
- Chaining the commit automatically.
- Launching on an issue that isn't written, expecting the agent to invent it.
