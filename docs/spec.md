# Spec: the Accountable MVP

This spec turns `docs/intent.md` into requirements and a design that the plan and the build can follow.
Where the intent was silent, this spec makes a choice and says so.
The look follows the brand skill, `docs/BRAND.md`, and the stack follows `docs/TECH_STACK.md`.

## Decisions

These were raised as concerns while writing the spec, and the user agreed each choice on 2026-11-27.

1. **Six stages, five brand colors, and Raspberry means "alert".**
   The brand's color order (Sea Green, Marigold, Coral, Cerulean, Raspberry) covers five things, and the pipeline has six stages.
   Using Raspberry for a stage would also clash with Raspberry for late deals and overdue follow-ups.
   Decision: the four open stages use Cerulean tints that darken as a deal moves forward, Won is Sea Green, and Lost is a muted Midnight grey.
   Raspberry is kept for things that need attention.
   Charts with separate series still use the brand order.
2. **What the funnel measures isn't defined.**
   "How much value reaches each stage" could mean the value sitting in each stage now, or the value that has ever got that far.
   Decision: the funnel shows, for deals created in the last 12 months, the total value that reached each stage, using the stage history.
   A Won deal counts at every stage, and a Lost deal counts up to the stage it was lost from.
   The board already shows the value sitting in each stage now.
3. **The board at 5,000 deals.**
   Won and Lost grow forever, and thousands of cards can't be drawn at once and still feel fast.
   Decision: the Won and Lost columns show deals closed in the last 90 days, with a link to the full list in Deals, filtered to that stage.
   Open columns show every open deal, but a long column draws its first 200 cards, draws more as the page scrolls towards the rest, and lets go of them again when the page scrolls back up.
   Once a column has drawn about 100 cards, the ones off screen are not painted.
   The board's and columns' totals always count every deal in that column, not only the cards drawn.
4. **Moving a deal back out of Won or Lost.**
   The intent sets the close date when a deal enters Won or Lost, but not what happens when it leaves.
   Decision: the close date stays as it is, the deal takes its new stage's probability, and it stops counting as revenue won.
   If the date has passed, the deal shows as late, which prompts the user to set a new one.
5. **Which timelines show stage changes.**
   Decision: a stage change is an entry on the deal, so it appears wherever the deal's activities appear: the deal, its main contact and its organization.
6. **Timelines follow the current links.**
   An activity logged on a deal is stored against the deal only.
   The main contact's and organization's timelines find it through the deal's current links.
   So if a deal changes main contact, its history moves to the new contact's timeline.
   This keeps one copy of each activity and follows the delete rule, but it means a contact's timeline is not a frozen record.
7. **"Today" comes from the computer it runs on.**
   Late deals, overdue follow-ups and the close date on Won or Lost use the local date of the machine running Accountable.
   That's right while it runs locally.
   When it's deployed later, the browser's date will need to be sent with each request.
8. **Sample data ages.**
   Sample dates are set relative to the day the database is seeded, so the first start always looks current.
   After a few weeks, more follow-ups become overdue and fewer deals lie ahead.
   `npm run seed` brings it back to current.
9. **The reset asks first.**
   `npm run seed` deletes every change, so it asks the user to type `yes` before it does anything.
   The tests skip the question with a flag.

## Chosen look

The user chose mockup B, "Command" (`docs/mockups/b-command-*`), on 2026-11-27, for its dense, data-forward dashboard, compact cards and prominent figures.
Changes from the mockup as first drawn: the sidebar is replaced by a top bar, the content uses the full screen, and the layout is responsive.
The build follows the mockup's look: compact 10 pixel panels, large JetBrains Mono figures, tiles with small trend lines, a stepped funnel beside the revenue chart, and pipeline columns with a tinted header and a bar showing each column's share of the open pipeline.

## Users and scope

- One B2B salesperson, comfortable with software but not technical, working on a laptop or desktop in light mode.
- Everything in the intent's "Not in the MVP" list stays out, including sign-in, dark mode, import and export.
- Chrome is the supported browser.
- The layout is responsive: it uses the full width of the window and works from 360 to 2560 pixels wide, with no sideways scrolling of the page.
  Laptop and desktop screens are the main target; on smaller screens everything still fits and works.

## Data model

All four tables have an integer `id`, `created_at` and `updated_at`.
Names are required and trimmed, and no other field is required.

### Organization

| Field | Type | Notes |
|-------|------|-------|
| name | text | Required |
| website | text | Optional, must look like a web address if given |
| industry | text | Optional, free text, with suggestions from the industries already used |
| notes | text | Optional, multi-line |

### Contact

| Field | Type | Notes |
|-------|------|-------|
| name | text | Required |
| email | text | Optional, checked for a valid format |
| phone | text | Optional, free text |
| job_title | text | Optional |
| organization_id | integer | Optional, set to empty when the organization is deleted |
| status | text | `lead`, `qualified` or `customer`, default `lead` |

### Deal

| Field | Type | Notes |
|-------|------|-------|
| name | text | Required |
| organization_id | integer | Optional, set to empty when the organization is deleted |
| contact_id | integer | The main contact, optional, set to empty when the contact is deleted |
| stage | text | `new`, `qualified`, `proposal`, `negotiation`, `won` or `lost`, default `new` |
| value_cents | integer | US dollars stored in cents, 0 or more, default 0 |
| probability | integer | 0 to 100, defaults to the stage's usual probability |
| close_date | date | Optional; expected while open, actual once Won or Lost |
| position | real | Order within its column on the board |

The usual probabilities are New 10, Qualified 25, Proposal 50, Negotiation 75, Won 100 and Lost 0.

### Activity

| Field | Type | Notes |
|-------|------|-------|
| type | text | `note`, `call`, `email` or `stage_change` |
| contact_id | integer | Set when logged on a contact |
| deal_id | integer | Set when logged on a deal |
| description | text | Required for notes, calls and emails |
| occurred_at | datetime | When it happened, defaults to now, editable |
| follow_up_date | date | Optional |
| done | boolean | Whether the follow-up is done, default false |
| from_stage, to_stage | text | Only on stage changes |

Exactly one of `contact_id` and `deal_id` is set, enforced by a database check.
Deleting a contact or a deal deletes its activities, through `ON DELETE CASCADE`.
Organizations have no activities of their own.
Stage changes are written by the backend, can be deleted with their deal, and can't be edited or deleted on their own.

### Indexes

Indexes on every foreign key, on each table's `name`, on `contacts.status`, on `deals (stage, position)`, on `deals.close_date`, on `activities.occurred_at` and on `activities (done, follow_up_date)`.

## Rules

- **Late deal:** stage is open (not Won or Lost) and `close_date` is before today.
  A deal with no close date is never late.
- **Open pipeline:** the total value of open deals.
- **Expected revenue:** the sum of value times probability over open deals, rounded to whole dollars for display.
- **Stage change:** whenever a deal's stage changes, from the board or the edit form:
  - an activity "Moved from Proposal to Negotiation" is added to the deal, with `occurred_at` now;
  - the probability becomes the new stage's usual probability, unless the same save sets a probability by hand;
  - on entering Won or Lost, `close_date` becomes today, unless the same save changes the close date to today or earlier, which is kept (so a deal won last Friday can be recorded in one save);
  - the deal goes to the top of its new column, unless it was dropped at a particular place.
- **Probability by hand:** in the edit form, picking a stage fills in its usual probability, and the user can then change it before saving.
  A hand-set probability stays until the stage changes again.
- **Revenue won:** the value of Won deals, counted in the month of their `close_date`.
- **Follow-ups:** an activity with a `follow_up_date` that isn't done.
  It's overdue when the date is before today, and upcoming when it's from today to 7 days ahead.
- **Delete rule:** deleting never takes other records with it, except a contact's or deal's own activities.
  The confirmation says exactly what happens, for example: "Delete Northwind Logistics? Its 4 contacts and 3 deals will stay, with no organization."
- **Card order:** dropping a card between two others gives it a position halfway between theirs.
  When positions get too close, the backend renumbers that column, keeping its order.

## Screens

### Layout

- There's no sidebar.
  A solid Midnight top bar, about 60 pixels tall and fixed to the top of the window, holds the Accountable mark and name and the five sections in this order: Dashboard, Organizations, Contacts, Deals, Pipeline.
  Each has a lucide icon and a Sea Mist label, and the current one is shown in Sea Green.
- Below about 900 pixels the section labels shrink to icons, and below about 600 pixels the sections move into a menu button.
- The content fills the full width under the top bar, with 24 to 32 pixels of padding at the sides and no maximum width.
- The page title and the page's main action (such as "Add deal") sit at the top of the content.
- Dashboard: the four figure tiles sit four across, then two by two, then one per row as the window narrows; the chart rows stack the same way, and charts scale with their panels.
- Pipeline: the six columns fill the width at 1280 pixels and wider; on narrower windows the board scrolls sideways inside itself, one column at a time.
- Tables: on narrow windows, less important columns hide and the table scrolls sideways inside its panel.
- Routes: `/`, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`.
  Each one can be opened directly and survives a refresh.
- The page `<title>` names the page, such as "Deals - Accountable".

### Dashboard

From top to bottom:

1. **Figures**, four tiles in a row:
   - Revenue won this month, with the change from last month.
   - Open pipeline, with the number of open deals.
   - Expected revenue.
   - Win rate over the last 12 months (Won divided by Won plus Lost, by close date).
2. **Charts**, two side by side:
   - A line chart of revenue won per month for the last 12 months, including this month, in Sea Green with a soft area fill.
   - A bar chart of deals won and lost per month for the same months, grouped, Won in Sea Green and Lost in Coral.
3. **Pipeline funnel**, full width: one bar per stage from New to Won, narrowing as it goes, with the value and number of deals on each, colored by stage (Decision 2).
4. **Follow-ups and recent activity**, side by side:
   - Follow-ups: overdue first, oldest first, with a Raspberry "Overdue" label, then upcoming by date.
     Each row shows the type, description, the contact or deal it's on (linked), the date and a checkbox to mark it done.
     Marking one done removes it with a short fade, and Undo is offered in a toast for 5 seconds.
   - Recent activity: the latest 10 activities and stage changes, newest first, each linked to its contact or deal.

Charts have tooltips with exact figures, axes in short money ("$120k"), and an empty state if there's no data yet.

### Tables: Organizations, Contacts and Deals

Every table has:

- a search box that matches anywhere in the listed text fields, ignoring case, and updates as the user types (after 250 ms);
- sortable column headings (click once for ascending, again for descending), with an arrow on the sorted column;
- 50 rows per page with page controls and a count ("1-50 of 1,240");
- an Add button at the top, and Edit and Delete on each row (icon buttons that show on hover and on keyboard focus);
- the row name as a link to the record's page;
- an empty state, and a different one when a search or filter finds nothing, with a button that clears them.

Search, sort, page and filters live in the address, so a refresh or the back button keeps them.

| Table | Columns | Search covers | Default sort |
|-------|---------|---------------|--------------|
| Organizations | Name, Industry, Website, Contacts, Open deals | Name, industry, website | Name |
| Contacts | Name, Organization, Job title, Email, Phone, Status | Name, email, phone, job title, organization name | Name |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Close date | Name, organization name, contact name | Close date |

Contacts adds a status filter above the table: All, Lead, Qualified, Customer, each with its count.
Deals adds a stage filter above the table: All, New, Qualified, Proposal, Negotiation, Won, Lost.
Deals shows stage as a colored pill, and a late deal's close date in Raspberry with a "Late" label.

### Add and edit

- A dialog with the record's fields, opened from the Add button, a row's Edit button or a record page.
- Organization and main contact are searchable pickers that can be left empty.
  When a deal's organization is set, the contact picker lists that organization's contacts first.
- Value is entered in whole dollars with a "$" prefix and "USD" suffix.
- Errors show under the field, and saving is blocked until the name is filled in.
- After saving, the dialog closes, a toast confirms ("Deal saved"), and the list or page updates.

### Delete

A confirmation dialog names the record, says what happens to linked records (the delete rule), and has a Raspberry Delete button and Cancel.
After deleting from a record's page, the user goes back to its table.

### Record pages

Each has a header with the name, key facts and Edit and Delete, then two columns: linked records on the left and the timeline on the right.

- **Organization:** website (opens in a new tab), industry and notes; its contacts and its deals as short lists with links and an Add button for each that fills in the organization; the timeline of all its contacts' and deals' activities.
- **Contact:** email (as a mail link), phone, job title, status and organization (linked); its deals; the timeline of its own activities and those of deals where it's the main contact.
- **Deal:** stage, value, probability, expected revenue, close date (late shown as in the table), organization and main contact (linked); the timeline of its activities, stage changes included.

### Timeline and activities

- Newest first by `occurred_at`, grouped by day, with an icon per type.
- Entries that come from another record show where they came from ("on Website redesign").
- Contacts and deals have a "Log activity" form at the top of the timeline: type (note, call or email), description, when it happened (defaults to now) and an optional follow-up date.
- Each activity can be edited and deleted, and a follow-up can be marked done or not done.
- A follow-up shows its date, in Raspberry when overdue.
- Timelines load the latest 50 entries, with "Show more" for older ones.

### Pipeline

- Six columns in stage order, each headed by the stage name in its color, the number of deals, the total value and the expected revenue.
- Above the board: the total value and expected revenue of all open deals.
- Each card shows the deal name, organization, value, close date and the main contact's name.
  A late card has a Raspberry "Late" label and close date.
  Clicking a card opens the deal.
- Dragging a card with dnd-kit moves it between or within columns, and it stays exactly where it's dropped.
  Keyboard dragging works too.
- The move shows at once and every total updates at once.
  If the save fails, the card goes back and a toast says so.
- Each column has a "+" that opens the Add deal dialog with that stage set.
- Won and Lost show deals closed in the last 90 days (Decision 3).

## Look

### Type

- Instrument Sans for headings and body: 28/600 page titles, 18/600 section titles, 14/400 body, 12/500 labels.
- JetBrains Mono for money, figures, dates in tables and counts, with tabular figures so columns line up.
- Instrument Serif only for the dashboard's greeting line under the title, such as "Friday, 27 November".

### Color tokens

| Token | Value | Use |
|-------|-------|-----|
| `--bg` | `#F0F4F5` | Page background |
| `--panel` | `#FFFFFF` | Panels, cards, dialogs |
| `--ink` | `#073B4C` | Text and icons |
| `--ink-muted` | Midnight at 65% | Secondary text |
| `--primary` | `#06D6A0` | Primary buttons (Midnight text), selected states |
| `--primary-ink` | darkened Sea Green | Sea Green text on white, at least 4.5:1 |
| `--marigold`, `--marigold-ink` | `#FFC145` and a darkened version | Fills, and text at least 4.5:1 |
| `--coral` | `#F78C6B` | Third series, Lost bars |
| `--info` | `#118AB2` | Links and information, white text on fills |
| `--alert` | `#EF476F` | Late, overdue, delete, errors, white text on fills |

Stage colors follow Decision 1.

### Surfaces and parts

- Panels and cards are white with a 12 pixel radius, no outline and a very soft shadow.
  No single-edge borders, no rule along the top of the page, and gradients only for the line chart's area fill.
- Table rows are separated by a light Midnight tint, not borders.
- Buttons: primary is Sea Green with Midnight text, secondary is white with Midnight text, destructive is Raspberry with white text.
- Focus is always visible, as a 2 pixel Cerulean ring.
- Motion is short (150 to 200 ms) and turned off when the user prefers reduced motion.

### Words

- Plain business English, short labels, no exclamation marks.
- Money always has its currency: "$48,500" in tables and cards, "$48.5k" on chart axes, and "USD" beside money inputs.
- Dates as "27 Nov 2026", or "Today" and "Tomorrow" for follow-ups.

## Technical design

### Frontend

- React with Vite and TypeScript, React Router for routes, and TanStack Query for loading and saving.
- TanStack Table for the tables, with sorting, search and paging done by the backend.
- Recharts for the charts, dnd-kit for the board, Radix UI for dialogs, menus and pickers, Sonner for toasts, lucide-react for icons and date-fns for dates.
- Styles from CSS variables holding the brand tokens, with Tailwind CSS for layout.
- Fonts are bundled with the app (through Fontsource), so it works with no internet connection.

### Backend

- FastAPI with Pydantic models, SQLAlchemy Core and Alembic migrations, on a SQLite file at `backend/data/accountable.db`, which git ignores.
- SQLite runs with foreign keys on and WAL mode.
- On start, the backend brings the database up to date and fills it with sample data if it's new.

### API

All under `/api`, in JSON.

| Method and path | What it does |
|-----------------|--------------|
| `GET /organizations`, `/contacts`, `/deals` | List with `q`, `sort`, `dir`, `page`, `page_size`, and `status` for contacts; returns `items` and `total` |
| `POST` the same paths | Create |
| `GET`, `PATCH`, `DELETE /{kind}/{id}` | Read, update, delete |
| `GET /{kind}/{id}/delete-impact` | The linked counts for the delete confirmation |
| `GET /{kind}/{id}/timeline` | The record's timeline, paged |
| `POST /contacts/{id}/activities`, `/deals/{id}/activities` | Log an activity |
| `PATCH`, `DELETE /activities/{id}` | Edit, mark done, delete |
| `GET /pipeline` | The board: open deals, recent Won and Lost, and totals per column |
| `POST /deals/{id}/move` | Move a card: new stage and the ids of the cards above and below it |
| `GET /dashboard` | Every figure, chart series, follow-up and recent activity in one response |
| `GET /lookups/organizations`, `/lookups/contacts` | Short name lists for the pickers, searchable |

Errors come back as `{"detail": ...}` with the right status code, and the frontend shows them in the form or a toast.
A deal's stage rules live in one backend function used by both `PATCH` and `move`.

### Sample data

About 25 organizations across at least six industries, 80 contacts at every status (some with no organization), 60 deals at every stage worth $5,000 to $250,000 (some with no organization or contact), and about 250 activities.
It includes deals won and lost in each of the past 12 months, deals expected to close in the next three months, a few late deals, and follow-ups both overdue and due in the next 7 days.
Names are made up and believable, for a business selling services and software.
Dates are relative to the day it's seeded (Decision 8).

### Commands

- `npm run dev` starts the backend on port 8000 and the frontend on port 5173, and prints the address to open.
- `npm test` runs Vitest, pytest and Playwright, using a separate test database.
- `npm run seed` asks for `yes`, then resets the database to the sample data.

## Performance

- Target: with 5,000 records of each kind, every screen loads, searches and sorts in under a second on a typical laptop.
- How: paging, sorting and searching in SQLite with the indexes above; one request per screen; the dashboard figures computed in SQL; board columns drawn lazily (Decision 3).
- Proof: a test fills a database with 5,000 of each record and times every list, search, sort, record page, the dashboard and the board, through the API and in the browser.

## Testing

- **Backend (pytest):** each rule above, including stage changes, probability by hand, close dates on Won and Lost, late deals, follow-up windows, expected revenue, revenue by month, the funnel, the delete rule, card ordering and renumbering, search and sort.
- **Frontend (Vitest):** money and date formatting, the stage colors, and the forms' validation.
- **End to end (Playwright, Chrome):** a test for each success criterion in the intent, including refresh and restart, the reset command, dragging cards, and no console errors on any screen.

## Out of scope

Everything in the intent's "Not in the MVP" list, plus: undo beyond marking a follow-up done, bulk actions, saved filters, and record history beyond the timeline.
