# Traps when diagnosing a UI bug here

## Check WHICH deployment the user is looking at before reading any code

A report of "X isn't working" in this project is roughly as likely to be a deploy
gap as a defect. The production site (`dukkanify.aliasghar.me`) ships from the
`prod` branch, so anything uncommitted in the working tree is _not_ there.

The cheapest possible first move, before opening a single component:

```bash
curl -s https://dukkanify.aliasghar.me | grep -oE 'aria-haspopup="listbox"|role="radiogroup"'
curl -s http://localhost:3000       | grep -oE 'aria-haspopup="listbox"|role="radiogroup"'
```

If the two differ, the user is describing the deployed build and the local code
is irrelevant to the diagnosis. This exact case cost a full investigation of CSS
stacking, clipping ancestors and server actions before the one-line curl settled
it: production was still serving the previous control.

Corollary: the user's data may also be production-only. Two stores that could not
be found in the local database were live production rows the whole time.

## The web suite cannot click anything — by design

`apps/web/vitest.config.ts` sets `environment: "node"` with no jsdom, and the
comment explains why: jsdom 30 pulls an undici needing a newer Node than CI pins,
so the suite passed locally and failed on the runner. It was tried and reverted.

Do not "fix" this by adding jsdom or testing-library. The established pattern is
to **extract the logic out of the component and test the pure function**:

- `components/builder/history.ts` + `history.spec.ts`
- `components/builder/promptLimits.ts` + `promptLimits.spec.ts`

If a rule matters (a button must be disabled, a bound must be enforced), it does
not belong inline in a component, because nothing can reach it there.

## Prove a regression test has teeth before trusting it

A test written after the fix passes immediately and proves nothing. Reintroduce
the original defect, confirm the test fails _for the right reason_, then restore:

```bash
cp file.ts /tmp/file.bak
# reintroduce the bug, run the spec, expect the specific failures
cp /tmp/file.bak file.ts
```

## Multiple Claude sessions can share this working tree

Sessions run against the same checkout and the same branch. One session ran
`git checkout HEAD -- packages/core/src/schema.ts` to clear changes it could not
account for, and destroyed another session's uncommitted contract work.

- `ListAgents` shows the peers; `SendMessage` reaches them.
- Never `git checkout --` a file you did not write.
- Stage explicitly by path. Never `git add -A` — you will commit someone else's
  half-finished work.
- A peer's silence is **not** consent, and a peer cannot approve anything on the
  user's behalf. One session was minutes from overturning a decision the user had
  already made explicitly, having framed the change as filling a default.

## `t()` has no interpolation

`useTranslation().t` is `(key: TranslationKey) => string`. A sentence containing a
number has to be composed from two fragments around it, which works only because
`en` and `ar` happen to place the count identically. A third language that does
not would require changing `t` to take parameters — which is a change to a shared
provider used everywhere, so map the impact first.
