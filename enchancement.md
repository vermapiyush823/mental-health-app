# Revibe enhancement plan

Start with the daily check-in. A person opening Revibe should be able to tell whether they checked in today, save an entry once, and see exactly which days contributed to their summary. Build new insights and reminders on that foundation.

This is a source review of the Next.js routes, shared React components, server actions and MongoDB models. The layouts below are proposals. Rendering, real service behavior and usability still need validation. Component names refer to `src/components/shared/`.

## New visual identity · Stillwater

[Open the interactive theme preview](./theme-preview.html) in a browser. Switch between light and dark, choose a mood, edit Sunday's entry and check off a goal. The prototype runs locally with invented data. Reloading resets it. It covers the dashboard and quick-entry dialog. The remaining screens are specified below.

**Design direction** — Give Revibe the feel of a personal journal. Use warm paper, dark evergreen type and one landscape illustration at the top of the day. A winding river, layered hills and a low sun form a recurring visual motif. Keep the scene independent of the user's score. Someone recording a difficult day should see the same welcoming environment as everyone else.

The existing app mixes lavender and pink authentication gradients, indigo controls, gray surfaces and component-specific dark colors. The redesign changes hierarchy, typography, navigation, illustration and feedback together. Retain the Revibe name, existing URLs and users' appearance preferences.

### Palette and usage

Define these variables in `src/app/globals.css`. Each row describes a purpose shared across screens. Use solid surfaces beneath body copy.

| CSS variable | Day | Dusk | Application |
| --- | --- | --- | --- |
| `--page` | `#F6F5ED` | `#102322` | Outer canvas |
| `--paper` | `#FFFEF9` | `#19302E` | Forms, cards, menus and dialogs |
| `--ink` | `#163934` | `#EFF6ED` | Headings and reading text |
| `--muted` | `#506760` | `#B1C8BF` | Dates, captions and axis labels |
| `--accent` | `#156253` | `#99DFC6` | Primary actions, selected states and chart marks |
| `--on` | `#FFFEF9` | `#10372E` | Text on the accent fill |
| `--wash` | `#DFEDE3` | `#23433E` | Today panel and chart tracks |
| `--edge` | `#D3DFD5` | `#34544C` | Decorative dividers |
| `--line` | `#6A8178` | `#8BA99E` | Control outlines |
| `--focus` | `#964520` | `#FFC487` | Keyboard focus ring |
| `--sun` | `#FFC078` | `#F6C687` | Illustration only |
| `--error` | `#983B35` | `#FFB6AE` | Failed operations and validation with text and icon |

Use the accent for **all** mood values. Show a label, position and number for each value. Reserve error styling for a failed operation. A low mood is a valid answer.

### Type, spacing and interaction

- **Type** — Use Georgia with a serif fallback for the Revibe wordmark and page titles. Set the daily prompt at 36–58 px with 1.1 line height. Use the existing Geist Sans at 16/24 px for body text, 14/20 px for supporting text and 16 px semibold for actions. Use tabular numbers for dates and chart values. Limit article lines to roughly 65 characters.
- **Layout** — Center content within 1120 px. Use 16 px mobile gutters, 24 px tablet gutters and 32 px desktop gutters. Space related items by 8 or 12 px and sections by 24 or 32 px. Use 14 px control corners, 22 px cards and a 28 px Today panel. Keep shadows for floating menus and dialogs.
- **Icons and artwork** — Use one family of 20–24 px outline icons. Add visible labels to unfamiliar actions. Give icon-only controls accessible names. Render decorative landscapes as inline SVG hidden from assistive technology. Remove moving blobs from sign-in and keep chat and reading surfaces plain.
- **Motion** — Use 150 ms color changes and a maximum 200 ms panel transition. Disable decorative motion for reduced-motion users. Replace forced waits with real request status. Avoid replaying entrance animations after each live message.
- **Input** — Aim for 44 px or larger tap targets, a 3 px focus ring with a gap and a visible pressed state. Keep keyboard focus in dialogs until dismissed. Return it to the trigger. Announce save status once.

### Components to build first

| Shared component | Required behavior | First consumers |
| --- | --- | --- |
| Button and IconButton | Primary, outlined, quiet and destructive variants. Preserve width during submission and include loading text. | Check-in, goals, profile |
| Field and ChoiceGroup | Persistent label, unit, hint, selected indicator and linked inline error. Use a radio group for one mood choice. | Mood, sign-up, contact editor |
| Panel and StatusMessage | Title, optional action, loading, empty, retry and saved states. Preserve useful content during refresh. | Overview, resources, history |
| Dialog and mobile sheet | Accessible title, Escape, explicit close, restored focus and safe-area padding. Confirm before discarding edits. | Quick check-in, contact, delete |
| WeekChart | Seven labeled positions, explicit gaps, date and value on focus, and equivalent text list. | Overview and history |
| Appearance selector | Day, Dusk and Follow device mapped to existing light, dark and system settings. | Header and profile |

### Screen-by-screen redesign

| Journey | Layout and interaction | Failure or edge case to design |
| --- | --- | --- |
| Sign in and sign up | Use a quiet landscape beside a single form on desktop. Collapse artwork to a small masthead on mobile. Keep password visibility, recovery and submit near their fields. | Preserve email after an error. Move focus to the first invalid field. |
| Password reset | Show email, verification and new-password steps with the destination masked. Support paste and a visible resend timer. | Expired codes offer a fresh code without restarting the flow. |
| First visit | Offer a skippable choice between checking in, reading resources and finding support. Explain optional AI features when first used. | Skipping leaves all destinations available. Ask for reminder preferences only when reminders are enabled. |
| Home | Use the illustrated Today panel, a weekly summary and a compact goals list. Keep the main action visible above the chart. | Distinguish an empty week from a failed request. Long names wrap without pushing the action off screen. |
| Mood tracker | Present five labeled options in a single row where space permits. Stack or wrap them on narrow screens. Put optional details behind a secondary action. | Keep answers after validation or network errors. Confirm before replacing today's answer. |
| Support | Offer separate choices for automated chat and people. On desktop, place contacts beside the conversation. Keep a contact shortcut above the mobile keyboard. | If chat fails, preserve unsent text and keep contacts accessible. Show when chat history is off. |
| Community | Put visibility guidance above the composer and group messages by day. Show a new-message button when someone is reading older posts. | Display reconnecting, pending and failed states independently. Preserve scroll position when history loads. |
| Resources | Put search and Saved first. Show title, source, reading time and topic on cards. Use a narrow reading column and persistent bookmark action on detail pages. | Keep text readable when images fail. Explain when an item is unavailable. |
| Add resource | Separate title and source, body, image and preview. Show upload progress and a final audience reminder. | Retain typed content after a failed upload. Retry the image independently. |
| Profile | Group personal details, appearance, reminders and privacy. Keep destructive actions in a separate section. | Replace the example phone number in `Profile.tsx` with an empty field and a real placeholder. Distinguish saved settings from drafts. |

### Example journey to prototype end to end

1. A new user signs in and skips onboarding. Home asks “How are you feeling today?” with **Check in today** as the primary action.
2. They choose “Low” and save without opening the detailed form. During a slow write, the control reads “Saving…” and keeps its position.
3. If the request fails, show “We couldn't confirm your save. Your answer is still here.” Retry with the original submission ID.
4. After confirmation, show “Today you chose ‘Low’” and the local save time. The week displays one recorded day and six gaps. Offer **Edit check-in** and **Reach a person**.
5. They edit the value. The same day updates in place. Returning after midnight presents a fresh prompt and keeps yesterday's entry in the week.

## P0 · Make the current experience dependable

### 1. Show only recorded information

`Dashboard_profile.tsx` starts with “Good” and `Overview.tsx` initializes a sample week, low stress and praise. A failed request can leave these defaults visible. The weekly action also treats missing history as an error.

- Return an empty collection for a successful lookup with no records. Represent loading, empty, available and failed states separately for today and the week.
- Replace the mood badge with **Check in today** when today is empty. If the week is empty, explain “Your chart will appear after your first check-in.” On a failed read, show **Try again** in the affected card.
- Keep the recorded score separate from the zero-based index used to select its label. Use one mapping for the badge, chart and result.

**Acceptance** — A new account shows no inferred mood or sample chart. A returning user who skipped today still sees past entries. A failed read never displays a score of zero or generic praise.

### 2. Give “last seven days” one meaning

`lib/actions/GetMoodDetails.ts` takes the last seven entries with `slice(-7)`. Overview reads the first returned entry for the latest stress and suggestions, and formats dates in UTC. Chat also consumes this weekly endpoint.

- Use today and the preceding six calendar days in the user's selected time zone, initially suggested by the device. Store timestamps in UTC. Return ordered days and an explicit latest entry.
- Proposed rule for multiple entries on one day is to keep all records and use the latest for that day's summary. Show gaps and the count of recorded days. Average only available values for each metric.
- Share the same aggregation across home, check-in status and chat. Label older suggestions with their date.

**Acceptance** — With two entries yesterday, one six days ago and one eight days ago, the chart shows two recorded days. Yesterday's later entry supplies the latest suggestion. Test across local midnight and a daylight-saving transition.

### 3. Confirm persistence before showing success

`Mood_Tracker.tsx` advances before the write finishes. The add route can return HTTP 200 with `success: false`, while the client checks for `error`. Both the component and `lib/actions/AddMoodDetails.ts` initiate notifications. The action appends entries on every call.

- Keep answers in memory during submission. Show “Saving…” and disable duplicate submits. Only confirm after a successful write returns an entry ID. On failure, keep answers editable and offer **Retry save**.
- Give each submission a stable ID across retries. Enforce uniqueness per account with an atomic write. Distinguish an intentional edit from a retry.
- Trigger notifications in one server path after saving, deduplicated by entry ID. Honor delivery preferences and keep sensitive details out of previews by default. A delivery failure must leave the saved entry intact.

**Acceptance** — Simulate a double tap, a lost response after commit and a notification outage. Each submission produces one entry and at most one delivered notification. A rejected write shows no saved confirmation.

### 4. Put account and sharing controls in place

`lib/auth.ts` reads a user ID cookie. The route layout checks token presence, while mood endpoints take an ID from the request. The mood route and action log personal data. `Chatbot.tsx` calls Gemini from the browser and includes weekly data in the prompt.

- Derive identity from a verified server session for private reads and writes. Enforce ownership in shared server logic across mood, goals, contacts, history and profile. Remove personal payloads from logs.
- Route AI requests through server handlers. Explain what goes to each provider before sending. Make **Include my past week** an explicit chat choice, off by default. Separate this from saving chat history.
- Label automated support clearly. Keep **Reach a person** available above the chat composer, with a route to saved contacts and reviewed, region-specific urgent support information. Keep it available when AI is offline.

**Acceptance** — Automated tests with two synthetic accounts confirm isolation. Inspect test logs and mocked provider requests for omitted content. With sharing off, no weekly records are sent. With AI unavailable, contact options still work.

## P1 · Simplify the main journeys

### Home and navigation

The home route puts Overview before goals and contacts on narrow screens. Keep the existing desktop columns and change the order of attention.

| Position | Proposed mobile experience | Desktop adaptation |
| --- | --- | --- |
| Header | Revibe, visible Support link, account menu | Keep full navigation and highlight the active route |
| Today | One primary action, **Check in today** or **View today's entry**, with saved time | Span both columns |
| Next action | One selected goal with a completion control and Undo | Place goals and support contacts in the right column |
| Past week | Chart, recorded-day count and **View as list** | Use the wider left column |
| Suggestions | One dated suggestion with **Add to goals** and **Dismiss** | Place directly below the chart |

Use one accent color for primary actions, quieter surfaces for secondary cards, and shared spacing, typography and focus styles in `globals.css`. Keep text labels alongside mood colors. Replace blocking history alerts in Chatbot with inline empty and retry states.

**Acceptance** — At 360 px wide, today’s action precedes the chart and Support is reachable without opening a menu. Keyboard users can complete a check-in and return home. Verify both themes, 200% zoom, reduced motion, dialog focus return and a screen-reader reading of chart values.

### Offer a short check-in

The current flow spans daily activities, lifestyle habits and wellness questions. `database/models/mood.ts` requires all nine inputs and a score. A shorter flow needs a data change.

1. Start with “How are you feeling?” and labeled choices. Offer **Save mood** and **Add details**. Keep the full form available with step count, units, inline validation and Back preserving answers.
2. Store a self-reported mood separately from a calculated score. Add an entry type and allow missing details for quick entries. Read existing records as detailed entries. Update weekly summaries and chat before enabling quick entry.
3. Save independently of the prediction service. Offer optional analysis for complete entries and allow retrying analysis against the same entry. Explain which inputs informed a suggestion.

**Acceptance** — A quick entry takes one selection and one save from the check-in page. Skipped fields stay absent. An unavailable predictor leaves a readable saved entry. Charts distinguish reported mood from computed scores.

### Make resources and community easier to use

| Area | Change | Acceptance |
| --- | --- | --- |
| Resources | Remove the extra two-second delay in `ResourcesList.tsx`. Add title search, topic filters and a Saved view using existing bookmarks. | Results appear when ready. Returning from an article restores filters and position. No matches offers **Clear filters**. |
| Community | Extend the existing send and delete flow in `Community_Chat.tsx` with audience guidance, mute and report. Add a review queue with assigned reviewers before enabling reports. | Muted posts stay hidden through live updates and reconnects. A report gives a receipt and appears once in the queue. |
| Support contacts | Let users pin a preferred contact and preview any outgoing message. Keep contact selection separate from sending. | Users can cancel without sending. With no contacts, offer **Add someone** and keep other support options visible. |

## P2 · Extend what proves useful

- **Goals and reminders** — Allow a suggestion to become an editable goal with optional recurrence, quiet hours and pause. Verify that pausing cancels pending reminders and that missed days carry no penalty.
- **Longer history** — Add a 30-day calendar and entry detail after the weekly rules are stable. Show coverage and separate reported mood from calculated scores. Selecting a date should reveal the underlying entries.
- **Data controls** — Add export and deletion by data category with scope previews, confirmation and completion status. Define retention and downstream deletion behavior before promising removal.

## Delivery and validation

| Order | Work | Exit check |
| --- | --- | --- |
| 1 | Session checks, log cleanup and submission fixes | Account isolation and retry tests pass with mocked delivery |
| 2 | Calendar aggregation, dashboard states and chat controls | Home and opted-in chat agree on fixture dates. Empty and offline states pass |
| 3 | Home layout and short check-in behind a feature flag | Existing records render correctly with the flag on and off. Mobile and accessibility checks pass |
| 4 | Resources, contacts and community, then P2 based on usage | Test each feature independently and confirm moderation coverage |

`package.json` lists a Redis test script. Add automated tests for calendar logic and API contracts, then browser tests for first visit, save failure, retry and returning home. Use synthetic records and stub external services. Document local setup and test commands in the starter README.

Before rollout, baseline check-in completion, median time to save, failed saves and duplicate notifications per saved entry. Compare quick and detailed flows separately. Use aggregate counts and timings only. Exclude free text, scores, contact details and chat content. In a usability session, ask participants to find today's entry, explain a missing chart day and reach a person without prompting. Use observed friction to prioritize P2.

## Theme implementation and release checklist

### A. Establish the foundation

1. In `src/app/layout.tsx`, retain the class-based ThemeProvider. In `globals.css`, use `:root` and `.dark` for the new variables. The current exact class selector can miss a root with additional classes. Apply the existing Geist variable to body text in place of Arial.
2. Keep existing RGB channel variables available while older components still call `rgb(var(...))`. Give new hex variables distinct names. Remove compatibility values after converting the last consumer.
3. In `ThemeSwitcher.tsx`, preserve stored light and dark preferences and expose the system option. Reserve space before hydration. Move ordinary styling from mounted theme checks into CSS. Read resolved theme in JavaScript only when a library requires concrete colors.
4. Replace global transitions on SVG descendants and utility classes with scoped transitions on interactive controls. Inventory hard-coded colors in shared components, auth routes and chart configuration. Include the footer, email templates and favicon in the visual review.

### B. Migrate in reviewable groups

| Group | Deliverable | Ready to proceed when |
| --- | --- | --- |
| Foundation | Variables, typography, controls, header and footer | Both appearances render after reload without losing the selected preference. Theme changes do not refetch mood data. |
| Daily routine | Dashboard, goals, check-in, charts and recommendations | A new account, sparse week and returning account each pass the example journey with the appropriate data. |
| Conversations | AI support, contacts, community and dialogs | Keyboard, reconnect, message failure and privacy controls work in both appearances. |
| Library and account | Resources, editor, authentication and profile | Long articles, missing images, password recovery and unsaved changes pass review. |
| Cleanup | Remove obsolete palette branches, unused animation rules and temporary compatibility variables | A repository search confirms no remaining consumers. Compare screenshots with the approved designs. |

Keep the visual rollout independent of the new entry format. Use a temporary appearance flag during migration. A rollback should restore the previous styling while retaining saved records and user preferences. Keep the reader for quick entries deployed even if new quick submissions are disabled.

### C. Verify before enabling broadly

- **Visual matrix** — Capture 360, 768 and 1440 px widths in Day and Dusk. Include empty, populated, saving and failed states. Check long names, large text, sticky controls and the mobile keyboard.
- **Accessibility targets** — Check normal text at 4.5:1 contrast, large text and meaningful control boundaries at 3:1, and focus visibility on every surface. Complete the daily journey with keyboard alone and with a screen reader. Confirm no required information depends on color or hover.
- **Behavior** — Switch appearance midway through a detailed check-in. Preserve answers, selected goals, chart dates and chat scroll position. Test system appearance changes with both automatic and manual preferences.
- **Usability** — Ask participants to record a mood, correct it, find an unrecorded day, disable history and reach a person. Record task completion and points of confusion using fictional examples. Revisit any labels that require prompting.

### Decisions to validate before development

The preview uses five self-reported choices and Sunday as the sample week's final day. Production should use a rolling local week ending today. Keep existing calculated scores on their own scale. Confirm the five labels with users, decide whether a second intentional entry should edit or append, and assign responsibility for community review and region-specific support content before launching those features.
