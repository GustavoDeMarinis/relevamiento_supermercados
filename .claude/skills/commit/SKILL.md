---
name: commit
description: Creates a git commit by delegating to the "do-commit" subagent (Haiku), which reads the diff, status and relevant issue, and writes and runs the commit. Use when the user asks to "commit", invokes "/commit", or asks to save the current work in git — without the user having to dictate the message.
---

# /commit — delegate the commit to do-commit

The point is not to spend the main session's context reading big diffs: the `do-commit`
subagent (`.claude/agents/do-commit.md`, Haiku) does all the reading and writes the
commit. The main session only triggers it and reports.

Only for persisting finished work. If the user didn't ask for a commit, don't make one.

## Procedure

### 1. Light check (main session)

Run `git status --short` only:

- Nothing to commit → say so and stop.
- Any `*.xlsx` or other file with client data showing up → stop and tell the user
  (it should be git-ignored).
- One coherent block of work → step 2.
- Two obviously unrelated blocks → ask the user whether to make one commit per block or
  one together. Don't decide silently.

### 2. Launch the subagent

`Agent` with `subagent_type: "do-commit"`. If the conversation made clear which issue the
change belongs to, say so in the prompt; otherwise "Commit the current changes" is
enough.

### 3. Report

Give the user the hash and a short summary. If the agent left something unstaged or
stopped (suspicious file, unrelated blocks, hook failure), say so explicitly.

Never push. Pushing to GitHub needs the user's explicit request.
