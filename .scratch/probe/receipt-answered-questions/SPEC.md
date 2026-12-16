# Answered questions in the chat: "Receipt"

Build spec for the Gots app (repo `gotsfather/hermesgots`, app in `app-next/`). Written 2026-12-16 against main at `0ee9917`. The images are in `images/`.

## The problem

When Hermes asks a question (its `clarify` tool) and you answer it, the chat keeps one green line: "You picked Synced to the host". It shows what you picked, but not the question, and not what you picked it against. The line is also held only in the page's memory, so it disappears after a reload or on another device.

## What to build

When a `clarify` call is answered, the chat shows a small card in its place: "Hermes asked", the question, and every choice it offered as a chip. Your pick is filled; the rest are outlined. Hermes's recommended choice has a small star.

- `images/00-today-vs-receipt.png`: today vs Receipt, phone.
- `images/01-phone.png`, `02-tablet.png`, `03-desktop.png`: the card in context.
- `images/04-states-light.png`, `05-states-dark.png`: every state below.
- `images/06-desktop-dark.png`: desktop, dark.

The frames around the card (header, composer, places row, sidebar) are context only. Don't change them as part of this work.

## Scope

In scope:
- Answered, skipped and timed-out `clarify` calls, in every chat that draws a thread (Chat and Threads).

Out of scope:
- Approval answers ("You allowed it once", "You didn't allow it"). They keep `AnswerLine` as it is.
- The docked question card you answer in (`QuestionCard` in `docked-cards.tsx`). It doesn't change.
- Plugin or Hermes changes. None are needed.

Tag: **app-only**. Everything comes from data the app already has.

## Where the data comes from

Read everything from the `clarify` tool call itself, never from `snap.answers` or `AnswerMark`.

1. **The answers: `call.result`.** It is JSON: `{ responses: [{ question, choices_offered, status, user_response }], outcome }`.
   - `status` is `answered`, `skipped` or `unanswered`.
   - `user_response` is a string, or a list for multi-select.
   - Parse it with `clarifyRead` or a sibling of it in `src/lib/clarify.ts`. Keep the skip-word rule in `skipped()`: a `user_response` of `skip` that isn't an offered choice counts as skipped.
   - Live, `state.ts` already writes the answer onto `call.result` (`clarifyAnswered`, and the fill around `state.ts:700`) before the host's own result arrives. So one reader covers live and reload.
2. **The questions and their order: the call's arguments.** `questions: [{ id?, question, choices?, multi_select? }]`. Read them with `questionsIn` / `questionsOf` (`src/lib/clarify-questions.ts`).
   - Match each response to its question with `questionAt`. It handles Hermes's skip hint on the line after the question.
   - Show the question's words without that hint: strip it the way `run-prompt.ts` does (its `unhinted` and `SKIP_HINT` are not exported yet; export and share them).
3. **The recommended star: see "Unverified" below.**

What the plugin stores, checked in code:
- `plugin/clarify.py:216` writes `choices_offered` with the "(Recommended)" mark stripped.
- The app writes `choicesOffered` stripped too (`driver.ts:702`, from `waiting.choices`).

So **the saved result does not say which choice was recommended.**

## Where the card goes

- Put the card right after the work block that holds the `clarify` call, before the turn's next text. Don't split the work block.
- If one block holds two `clarify` calls, draw two cards, in order.
- In `chat-next/rows.ts`, add a row kind such as `{ k: "asked", id, call }`, pushed where `flush()` closes the block that holds the call. Drop the `{ k: "answer" }` rows and the `said` "me" bubble for `clarify` answers; keep them for approvals.
- A `clarify` call with no result yet (still waiting) gets no card. The docked card is showing.

## States

The rules for each question in a call:

| State | How to tell | What the card shows |
| --- | --- | --- |
| Picked one | `status: answered`, the answer is one of the choices | Chips; the picked one filled with a check |
| Picked several | the answer is a list, every item a choice | Every pick filled |
| Own words, with choices | the answer (or a list item) isn't any offered choice | A quote block with the words, then "Instead of" and every choice as a dimmed chip. Any real picks in a list stay filled. |
| Own words, no choices | the question offered no choices | The quote block only |
| Skipped | `status: skipped`, or the skip word | Every choice outlined; a "Skipped" tag |
| No answer | `status: unanswered`, or a result whose `outcome` isn't `submitted` | Every choice outlined; a "No answer" tag with a clock icon |

For own words, compare trimmed strings exactly. Don't do fuzzy matching.

A call with several questions is one card:
- The header shows "N questions" on the right.
- Each question is numbered "1 of 2" and divided by a 1px border line.
- A skipped or unanswered question inside a set gets its own tag above its number.
- With a single question, the tag sits on the right of the header instead.

### Long choices

- If any choice in a question is longer than 28 characters, that question switches from chips to a list.
- Each row of the list has an empty ring or a filled check-circle, then the text, which wraps.
- The picked row gets the soft tint.
- See "Long choices" in `04-states-light.png`. Real Hermes choices are often whole sentences, so this matters.

### Many choices

With more than 4 choices, show:
- every picked choice;
- the recommended one;
- the first other choices until 3 are shown.

Keep Hermes's order. The rest fold into a "+N more" chip, and tapping it shows them in place, with a "Show fewer" chip. This state stays open only for the session. Don't save it.

## Look (light and dark)

Use tokens, never fixed colours, so light, dark and AMOLED all work. The images use Latte and Mocha.

**Card**
- `self-start w-full max-w-[520px] rounded-[20px] bg-card ring-1 ring-border px-3.5 pt-3 pb-3.5 flex flex-col gap-3`
- Full width of the chat column on phone; at most 520px on tablet and desktop.
- Skipped or unanswered single cards: `opacity-85`.

**Header**
- The bot's coin at 20px, then "Hermes asked" in `text-xs font-semibold text-muted-foreground`, using the bot's own name.
- On the right: the tag or the count.

**Question**
- `text-[15px] leading-[21px] font-semibold`.
- In a set, the number goes above it in `text-xs font-semibold text-muted-foreground`.

**Chip**
- `h-8 rounded-full px-3 text-[13px] whitespace-nowrap`.
- Picked: `bg-(--hub-soft) text-(--hub-fg) font-semibold`, with a lucide `CheckIcon` (`size-3.5`, stroke 2.5) before the text.
- Not picked: `ring-1 ring-border text-muted-foreground font-medium`.
- "Instead of" chips: the same at `h-7 text-xs` with `opacity-70`.
- Chips wrap with `gap-1.5`.

**Recommended star**
- lucide `StarIcon`, `size-3`, `text-warning-ink`, after the chip text.
- `aria-label="Recommended"`.

**Quote block**
- `rounded-[14px] bg-(--hub-soft) px-3 py-2.5`.
- lucide `QuoteIcon` `size-3.5 text-(--hub-fg)`, then the words in `text-sm font-medium text-foreground`.

**Tags**
- `h-6 rounded-full bg-muted px-2 text-xs font-semibold text-muted-foreground`.
- Icon `size-3`: Skipped uses lucide `SkipForwardIcon`, No answer uses `ClockIcon`.

**"+N more" / "Show fewer"**
- `h-8 rounded-full bg-muted px-3 text-[13px] font-semibold`.
- It is a real `<button>` with a 44px hit area (`relative` plus an `after:` inset of -6px, or padding).

Nothing in the card wraps button text. Only the list rows and the question wrap.

## Behaviour

- The card is read-only. You can't re-answer from it.
- It appears as soon as the answer is sent. It reads the live result, so there is no flash of today's green line first.
- After a reload or on another device, it reads the same from the transcript.
- Older threads whose result has no `responses` (older Hermes shapes): fall back to the question from the call's label and the answer(s) `clarifyRead` finds, shown as "Picked one" with no other chips.

## Accessibility

- Render the card as a `<figure>`, or as a `role="group"` with `aria-label="Hermes asked: <question>"`.
- Give each chip a screen-reader word: "picked" for filled ones, "recommended" from the star.
- The tags are text, not colour only.

## Tests

- Unit: a reader in `src/lib/` that turns `(call args, call.result)` into the card's model. Test it with each state in the table, a set, a long-choice question, more than 4 choices and an old-shape result. Add to the existing clarify test files.
- Storybook: a `redesign-answered-question.stories.tsx` story with each state, light and dark.
- `rows.ts`: a `clarify` answer gives one `asked` row after its work block, and approvals still give `answer` rows.

## How to ship (Haseeb's rules)

- One PR on `main`, filled in with the repo's PR template (`.github/pull_request_template.md`), including the Light/Dark × Phone/Tablet screenshot table.
- Branches are merged up, never rebased. Merging is Haseeb's.
- Deploy to candidate-next (https://candidate-next--hermesgots.netlify.app) once it's up.
- Wording stays short. Use these words exactly: "Hermes asked", "N questions", "1 of 2", "Instead of", "Skipped", "No answer", "+N more", "Show fewer".

## Unverified: the recommended star

- The live prompt carries the "(Recommended)" mark (`run-prompt.ts` strips it into `recommended`). The saved result does not (see above).
- The only lasting place it may survive is the call's own arguments (`questions[].choices`, as the agent wrote them), but I haven't seen a real transcript to confirm that.

Before building the star:
1. Open one real thread with an answered question and check whether the `clarify` call's arguments still end a choice with " (Recommended)".
2. If they do, mark that choice and strip the mark from every choice you show.
3. If they don't, ship without the star and say so in the PR. Don't keep it in local storage as a workaround, because it would differ between devices.
