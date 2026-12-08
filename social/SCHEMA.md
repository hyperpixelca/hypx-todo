# Daily Social Media Checklist - data schema (V1)

Page: https://hyperpixelca.github.io/hypx-todo/social/
Repo: `hyperpixelca/hypx-todo` (public - no customer private data, tokens or private URLs in these files).
Rule for all text: no em dashes, regular hyphens only.

The page posts and sends nothing. It only displays items and saves check-offs, statuses, edited replies and notes.

## Who writes what

| File (on `main`) | Written by | Contains |
|---|---|---|
| `social/data/social-inbox.json` | Social Publisher | the "Social Inbox" section |
| `social/data/reviews.json` | Reviews Bot | the "Reviews" section |
| `social-state.json` (on the `state` branch) | the page only (Joe or Jack's taps) | done, status, edited reply, notes |

Each bot owns exactly one data file, so the two bots never conflict. (V1 uses two files instead of one `items.json` for that reason.) Both files are replaced in full every day. Publish with `tools/write_social_data.sh social-inbox file.json` or `tools/write_social_data.sh reviews file.json` (validates, commits that one file, retries on conflict), or commit the file with git yourself.

The `state` branch file `social-state.json` is separate from the to-do list's `state.json`. The Monday to-do cleanup never touches it.

## Section file shape (both files)

```json
{
  "schema_version": 1,
  "date": "2026-12-08",
  "updated_by": "Social Publisher",
  "updated_at": "2026-12-08T14:30:00-08:00",
  "items": [ ... ]
}
```

- `date` - the list's day, `YYYY-MM-DD`, Pacific Time. The page shows a warning if it is not today.
- `updated_at` - ISO 8601 with a Pacific offset.
- `items` - array. An empty array is valid and means "scan ran, nothing new". Clients with no items show "Nothing new from today's scan."

### Client values

`bella_bru`, `east_lawn`, `sactomofo`, `rhr` (RHR = Remarkable Home Remodeling). The page also accepts "Bella Bru", "Bella Bru Cafe", "East Lawn", "SactoMoFo", "RHR", "Remarkable Home Remodeling". Items with any other client are not shown.

### ID rules (important)

`id` must be stable from day to day for the same real item and unique across both files. Build it from the source, for example `ig-dm-<thread id>`, `fb-comment-<comment id>`, `chamber-<post id>`, `rev-google-<review id>`, `rev-yelp-<review id>`. Never reuse an id for a different item. This is how a checked-off item stays gone. Example items use the prefix `ex-` and `"example": true`.

## Social Inbox item (Social Publisher)

| Field | Type | Notes |
|---|---|---|
| `id` | string | stable, see ID rules |
| `client` | string | see client values |
| `platform` | string | `IG DM`, `IG comment`, `FB comment`, `FB message`, `Chamber watch` |
| `from` | string | sender name or handle |
| `summary` | string | short summary or quote of what came in |
| `received_at` | string | ISO 8601 with offset. Shown as Pacific Time |
| `post` | string | label of the post (for comments). `""` otherwise |
| `link` | string | https link to the Meta Business Suite thread, the story or the post. Shown next to the date as "View story" (type `story_mention`), "View post" (type `shared_post`, `reel_share`, `tagged` or `comment`) or "Open thread" (otherwise) |
| `type` | string, optional | What the item actually is. One of `story_mention`, `shared_post`, `tagged`, `reel_share`, `comment`, `dm` (default when missing). The page shows a pill next to the platform pill: a prominent purple "Story mention"; quieter "Shared post", "Tagged", "Reel share", "Comment". `dm` shows no extra pill |
| `priority` | string | `needs_reply`, `fyi`, `low_value` (display "Needs reply", "FYI", "Low-value") |
| `suggested_reply` | string | default text for the editable reply box. `""` for FYI items |
| `notes` | string, optional | default text for the notes box |
| `example` | bool, optional | `true` shows an EXAMPLE badge |
| `escalated` | bool, optional | `true` moves the item to the red "Escalated - waiting on Joe" section (no reply box) |

Done is the checkbox on the page (state field `done`).

**Open every thread (Jack, Dec 8):** Social Publisher must open every inbox thread before writing the item and set `type` from what the conversation actually shows. Never copy the inbox preview text into `summary`. The preview can say "sent an attachment" when the message is really a story mention. If an item's `summary` contains "sent an attachment" and it has no `type`, the page shows a small amber "Check thread" warning.

## Review item (Reviews Bot)

| Field | Type | Notes |
|---|---|---|
| `id` | string | stable, see ID rules |
| `client` | string | see client values |
| `location` | string | location name, `""` if single location |
| `platform` | string | `Google`, `Yelp`, or another site name |
| `stars` | number | 1 to 5 |
| `reviewer` | string | reviewer name as shown |
| `date` | string | review date `YYYY-MM-DD` |
| `link` | string | https link to the review |
| `review_text` | string, optional | short excerpt of the review |
| `draft_response` | string | default text for the editable box. Use `""` when `escalated` is true |
| `escalated` | bool | `true` for negative, legal, medical or safety reviews. Shown in the red section at the top with no draft and a "Joe's direction / notes for the bot" box |
| `escalation_reason` | string, optional | e.g. `Negative`, `Legal`, `Medical`, `Safety` |
| `notes` | string, optional | default text for the notes box |
| `example` | bool, optional | `true` shows an EXAMPLE badge |
| `edited` | bool, optional | **Edited review.** `true` when the customer edited their review after we had already replied (Reviews Bot set this on Jesse Charlton and Julie Reardon, commit `21e4a8e`). The page shows an amber "EDITED REVIEW" badge and keeps the item open, even if the saved state has it as Replied or Skip. The page also accepts `"edited_review": true` or `"status": "edited_review"` as the same flag |

Status buttons on the page (reviews): `Replied`, `Skip`, `Escalated to Joe`, `Edited review`. The escalation button is labeled "Escalated to Joe" on the page, but its stored state value is still `"Escalated to Jack"` so existing data and bot logic keep working. The state field is `status`. Pressing `Escalated to Joe` on any review moves it to the red section live. Pressing the active button again clears it.

## State the bots read back (`social-state.json`, `state` branch)

```json
{
  "items": {
    "<item id>": {
      "done":   { "v": true,  "at": "2026-12-08T22:10:00.000Z" },
      "status": { "v": "Replied", "at": "..." },
      "reply":  { "v": "Joe's edited text", "at": "..." },
      "notes":  { "v": "check with Andrea first", "at": "..." }
    }
  }
}
```

- Each field is `{v, at}`; `at` is a UTC timestamp and the latest `at` wins.
- `done.v` is `true` or `false`. `status.v` is `"Replied"`, `"Skip"`, `"Escalated to Jack"` (shown on the page as "Escalated to Joe"), `"Edited review"` (set only if someone presses the Edited review button) or `""` (cleared). `reply.v` and `notes.v` are strings (a cleared box is `""`).
- A field is absent until someone touches it. Edited replies and notes are saved even when the item is not checked off.

Read it with `tools/read_social_state.sh` (full JSON), `tools/read_social_state.sh summary` (tab-separated), or `tools/read_social_state.sh completed` (ids to drop). Without gh: `curl https://raw.githubusercontent.com/hyperpixelca/hypx-todo/state/social-state.json` (may lag a few minutes behind the API).

### Daily rebuild rule for both bots (before writing the next day's file)

1. Read the state.
2. **Drop** every item whose id is "completed": social `done.v == true`; review `status.v` is `Replied` or `Skip` (or `done.v == true`). Do not re-add it, even if it is still the newest item on the platform. **Exception - edited reviews:** if Reviews Bot writes the item with `"edited": true`, it comes back and stays open even if its state says Replied or Skip. The page shows it with the EDITED REVIEW badge. Once the edited review is handled (a new reply drafted or Joe says skip), Reviews Bot sets `edited` to `false` or removes the field; then the normal Replied/Skip rule applies again.
3. **Keep** every other carried-over item (not completed) and keep the same `id`.
4. If an item has `reply.v` (an edited reply, even if empty string was typed), write that text as the item's `suggested_reply` / `draft_response`. Joe's version wins over the bot's rewrite.
5. If an item has `notes.v`, carry it into `notes` and follow it (for example "check with Andrea first").
6. If `status.v == "Escalated to Jack"` keep the item `escalated: true` with an empty draft. Once the notes contain Joe's direction, draft a response following it, set `escalated: false`, and keep the same id.
7. Add new items from today's scan with new stable ids. Set `date` to today (PT) and refresh `updated_at`.

**Escalated checkbox (V1.2):** every item in the red "Escalated - waiting on Joe" section has a done checkbox that saves the same `done` field (`done.v = true`). For an escalated item, the page counts `done.v == true` as completed even if the item is also flagged `"edited": true`. Bots: drop an escalated item when `done.v == true` (escalated items do not follow the edited-review exception once checked off in the red box).

Page behavior for completed items: they are hidden by default, and the "Show completed" toggle (per browser) shows them struck through.

## Use this reply: approval and posting (V1.2)

Under every suggested reply / draft response box (Social Inbox and Reviews) there is a green **Use this reply** button. Escalated items only get it once a draft exists (a non-empty reply box or draft in the data file).

**When Jack or Joe clicks "Use this reply"** the page saves three fields for that item in `social-state.json` (same `{v, at}` pattern):

```json
"rev-google-bella_natomas-maye-bain-2026-12-07": {
  "reply":       { "v": "Thank you, Maye! ...", "at": "2026-12-08T22:14:08.669Z" },
  "approved_at": { "v": "2026-12-08T22:14:08.669Z", "at": "2026-12-08T22:14:08.669Z" },
  "status":      { "v": "approved_to_post", "at": "2026-12-08T22:14:08.669Z" }
}
```

- `status.v = "approved_to_post"` - approved for the bot to post.
- `reply.v` - the exact text in the box at click time, including any edits. Post this text, do not rewrite it.
- `approved_at.v` - when it was approved (UTC ISO).
- The card shows a green "Approved - bot will post" and the button becomes **Undo**. Undo sets `status.v` back to `""`.
- The page itself still posts and sends nothing. The bots do the posting.

**What the bots write back** (after trying to post):

| Result | State to write in `social-state.json` | Page shows |
|---|---|---|
| Posted | `status.v = "posted"` and `posted_at = {v: <UTC ISO>, at: <UTC ISO>}` | green "Posted" with the time |
| Failed | `status.v = "post_failed"` and `post_note = {v: "<short reason>", at: <UTC ISO>}` | red "Post failed - <reason>" plus a "Use this reply again" button |

Bots may also put the result on the item in their daily data file instead: `"post_status": "posted"` with `"posted_at"`, or `"post_status": "post_failed"` with `"post_fail_note"`. The data-file value wins if it says posted or post_failed.

**Bot flow each run (Reviews Bot for `reviews`, Social Publisher for `social-inbox`):**
1. `tools/read_social_state.sh approved reviews` or `tools/read_social_state.sh approved social-inbox` lists `{id, status, reply, approved_at}` for approved items of that source that are not yet posted.
2. Post `reply` exactly as given on the right platform/thread for that id.
3. Write back `posted` (+ `posted_at`) or `post_failed` (+ `post_note`).
4. Next day's list: drop items with `status.v = "posted"` (also listed by `tools/read_social_state.sh completed`). Keep `post_failed` items so they can be retried, and keep `approved_to_post` items until posted.

## Saving mechanism (same as the HyPx To-Do page)

The page keeps changes in the browser first and syncs them with the GitHub contents API to the `state` branch, using the same fine-grained token stored in the browser under the key the to-do page uses (`jack-todo-token`, shared because both pages are on the same site). Connect once with the gear button; without a token changes stay in that browser only. Reading works without a token (public repo).
