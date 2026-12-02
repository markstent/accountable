# Spec: Accountable

This spec describes Accountable as it stands today: what it does, how it looks and how it's built.
It is the source of truth for the product's behavior and design.
A change starts from this spec, and when the change is done, this spec is updated to describe the product with the change in it.
The look follows the brand skill, `docs/BRAND.md`, and the stack follows `docs/TECH_STACK.md`.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads.
Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP.
Today it is a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials really well.
It is meant to feel sharp, modern and professional, and to be a pleasure to use.

It has five sections:

- **Dashboard**, the landing page: how sales are going at a glance.
- **Organizations**: the companies we do business with.
- **Contacts**: the people we deal with, including leads and customers.
- **Deals**: the potential sales.
- **Pipeline**: the deals as cards on a board, one column per stage.

## Users and scope

- One B2B salesperson, selling services or software to other businesses, with tens of open deals worth roughly $5,000 to $250,000 each.
  They're comfortable with software but not technical, and work on a laptop or desktop, in light or dark mode.
- No other systems are involved.
- Chrome is the supported browser.
- The layout is responsive: it uses the full width of the window and works from 360 to 2560 pixels wide, with no sideways scrolling of the page.
  Laptop and desktop screens are the main target; on smaller screens everything still fits and works.

## Constraints

- It runs locally with one documented command that works on Mac, Linux and Windows, and needs no internet connection to use.
- It stays fast with up to about 5,000 records of each kind: every screen loads, searches and sorts in under a second.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command resets the data to the sample data, to start again from scratch.

## Decisions

These choices shape the behavior below, with the reason for each.

1. **Six stages, five brand colors, and Raspberry means "alert".**
   The brand's color order (Sea Green, Marigold, Coral, Cerulean, Raspberry) covers five things, and the pipeline has six stages.
   Using Raspberry for a stage would also clash with Raspberry for late deals and overdue follow-ups.
   So the four open stages use Cerulean tints that darken as a deal moves forward, Won is Sea Green, and Lost is a muted Midnight grey.
   Raspberry is kept for things that need attention.
   Charts with separate series still use the brand order.
2. **The funnel measures value that has ever reached each stage.**
   The funnel shows, for deals created in the last 12 months, the total value that reached each stage, using the stage history.
   A Won deal counts at every stage, a Lost deal counts up to the stage it was lost from, and a Lost deal with no stage history counts at New.
   The board already shows the value sitting in each stage now.
3. **The board at 5,000 deals.**
   Won and Lost grow forever, and thousands of cards can't be drawn at once and still feel fast.
   So the Won and Lost columns show deals closed in the last 90 days, with a link to the full list in Deals, filtered to that stage.
   Open columns show every open deal, but each column draws only the cards on or near the screen, six above and six below, and keeps the space of the others, so the page scrolls as if every card were there.
   The card being dragged and the card with keyboard focus stay drawn wherever they are.
   So the number of cards drawn, and the cost of a drag, doesn't grow with the length of a column or how far down the page is scrolled.
   The board's and columns' totals always count every deal in that column, not only the cards drawn.
4. **Moving a deal back out of Won or Lost.**
   The close date stays as it is, the deal takes its new stage's probability, and it stops counting as revenue won.
   If the date has passed, the deal shows as late, which prompts the user to set a new one.
5. **Which timelines show stage changes.**
   A stage change is an entry on the deal, so it appears wherever the deal's activities appear: the deal, its main contact and its organization.
6. **Timelines follow the current links.**
   An activity logged on a deal is stored against the deal only.
   The main contact's and organization's timelines find it through the deal's current links.
   So if a deal changes main contact, its history moves to the new contact's timeline.
   This keeps one copy of each activity and follows the delete rule, but it means a contact's timeline is not a frozen record.
7. **"Today" comes from the computer it runs on.**
   Late deals, overdue follow-ups and the close date on Won or Lost use the local date of the machine running Accountable.
   That's right while it runs locally.
   If it's ever deployed, the browser's date will need to be sent with each request.
8. **Sample data ages.**
   Sample dates are set relative to the day the database is seeded, so the first start always looks current.
   After a few weeks, more follow-ups become overdue and fewer deals lie ahead.
   `npm run seed` brings it back to current.
9. **The reset asks first.**
   `npm run seed` deletes every change, so it asks the user to type `yes` before it does anything.
   The tests skip the question with a flag.
10. **Dark mode is a choice, kept in the browser.**
   Light mode is the default, and the user switches with a toggle in the top bar.
   The choice is kept in the browser's local storage, not the database, because it's about this screen rather than the business's records; clearing the browser's data sets it back to light.
   It's applied before the page first draws, so a dark page never flashes light on load.
   The device's own dark mode setting is not followed: the user's choice is the only thing that decides.
11. **Dark surfaces follow the brand literally.**
   The brand gives dark mode a `#04232E` page with black panels and cards, so panels sit darker than the page and stand out by that difference, not by shadow.
   The top bar is black in dark mode, since Midnight would almost vanish against the page.
   Light mode looks exactly as it did before dark mode, apart from the toggle and contrast fixes that apply in both modes: muted text is a little darker, white text on Raspberry sits on a darker Raspberry, the Proposal and Negotiation stage colors are darker, the pipeline column headers' text is a little darker, and the current section's highlight in the top bar is a little fainter.

## Chosen look

The look is mockup B, "Command" (`docs/mockups/b-command-*`), for its dense, data-forward dashboard, compact cards and prominent figures.
It differs from the mockup as first drawn in three ways: the sidebar is replaced by a top bar, the content uses the full screen, and the layout is responsive.
The app follows the mockup's look: compact 10 pixel panels, large JetBrains Mono figures, tiles with small trend lines, a stepped funnel beside the revenue chart, and pipeline columns with a tinted header and a bar showing each column's share of the open pipeline.
The mockup is drawn in light mode; dark mode uses the same layout and parts with the dark tokens below.
Where the mockup and this spec differ, this spec wins.

## Data model

All four tables have an integer `id`, `created_at` and `updated_at`.
Names are required and trimmed, and no other field is required.

### Organization

A company we do business with.
An organization has many contacts and many deals.

| Field | Type | Notes |
|-------|------|-------|
| name | text | Required |
| website | text | Optional, must look like a web address if given |
| industry | text | Optional, free text, with suggestions from the industries already used |
| notes | text | Optional, multi-line |

### Contact

A person we deal with.
A lead is a contact with the lead status, so there's no separate list of leads.

| Field | Type | Notes |
|-------|------|-------|
| name | text | Required |
| email | text | Optional, checked for a valid format |
| phone | text | Optional, free text |
| job_title | text | Optional |
| organization_id | integer | Optional, set to empty when the organization is deleted |
| status | text | `lead`, `qualified` or `customer`, default `lead` |

### Deal

A potential sale, in US dollars.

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

Something that happened, or needs to happen, with a contact or deal.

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
  - the probability becomes the new stage's usual probability, unless the same save sets a probability, which is kept even when it equals the old one;
  - on entering Won or Lost, `close_date` becomes today, unless the same save changes the close date to today or earlier, which is kept (so a deal won last Friday can be recorded in one save);
  - the deal goes to the top of its new column, unless it was dropped at a particular place.
- **Probability by hand:** in the edit form, picking a stage fills in its usual probability, and the user can then change it before saving.
  A hand-set probability stays until the stage changes again.
- **Revenue won:** the value of Won deals, counted in the month of their `close_date`.
- **Follow-ups:** an activity with a `follow_up_date` that isn't done.
  It's overdue when the date is before today, and upcoming when it's from today to 7 days ahead.
- **Delete rule:** deleting never takes other records with it, except a contact's or deal's own activities.
  Deleting an organization leaves its contacts and deals in place with no organization, and deleting a contact leaves its deals in place with no main contact.
  The confirmation says exactly what happens, for example: "Delete Northwind Logistics? Its 4 contacts and 3 deals will stay, with no organization."
- **Card order:** dropping a card between two others gives it a position halfway between theirs.
  When positions get too close, the backend renumbers that column, keeping its order.

## Screens

### Layout

- There's no sidebar.
  A solid Midnight top bar, about 60 pixels tall and fixed to the top of the window, holds the Accountable mark and name and the five sections in this order: Dashboard, Organizations, Contacts, Deals, Pipeline.
  Each has a lucide icon and a Sea Mist label, and the current one is shown in Sea Green on a faint Sea Green highlight (14%, so the label keeps 4.5:1 on Midnight).
- The right end of the top bar holds the dark mode toggle at every width: a lucide Moon icon button in light mode and a Sun in dark mode, in Sea Mist, labelled "Switch to dark mode" or "Switch to light mode" for screen readers and as a tooltip.
  Switching takes effect at once on everything on screen, open dialogs, toasts and charts included, with no reload.
- Below about 900 pixels the section labels shrink to icons, and below about 600 pixels the sections move into a menu button, which sits just left of the toggle.
- The content fills the full width under the top bar, with 24 to 32 pixels of padding at the sides and no maximum width.
- The page title and the page's main action (such as "Add deal") sit at the top of the content.
- Dashboard: the four figure tiles sit four across, then two by two, then one per row as the window narrows; the chart rows stack the same way, and charts scale with their panels.
- Pipeline: the six columns fill the width at 1280 pixels and wider; on narrower windows the board scrolls sideways inside itself, one column at a time, and stops at the page gutter.
- Tables: on narrow windows, less important columns hide and the table scrolls sideways inside its panel.
  Below 600 pixels the status and stage filters sit on one row that scrolls sideways.
- Routes: `/`, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`.
  Each one can be opened directly and survives a refresh.
- The page `<title>` names the page, such as "Deals - Accountable", and a record page is titled with the record's name.

### Dashboard

The dashboard shows how sales are going at a glance.
The month-by-month charts cover the last 12 months, including the current one.
From top to bottom:

1. **Figures**, four tiles in a row, each with a small trend line over the last 12 months:
   - Revenue won this month, with the change from last month.
   - Open pipeline, with the number of open deals.
   - Expected revenue.
   - Win rate over the last 12 months (Won divided by Won plus Lost, by close date).
2. **Revenue and funnel**, side by side:
   - A line chart of revenue won per month, in Sea Green with a soft area fill.
   - The pipeline funnel: one stepped bar per stage from New to Won, narrowing as it goes, with the value and number of deals on each, colored by stage (Decision 2).
3. **Won and lost, follow-ups and recent activity**, side by side:
   - A bar chart of deals won and lost per month, grouped, Won in Sea Green and Lost in Coral.
   - Follow-ups: overdue first, oldest first, with a Raspberry "Overdue" label, then upcoming by date.
     Each row shows the type, description, the contact or deal it's on (linked), the date and a checkbox to mark it done.
     Marking one done removes it with a short fade, and Undo is offered in a toast for 5 seconds.
     The list shows seven whole rows, then scrolls inside its panel.
   - Recent activity: the latest 10 activities and stage changes, newest first, each linked to its contact or deal.

Charts have tooltips with exact figures, axes that step in round amounts in short money ("$50k"), and an empty state if there's no data yet.
Month labels are three letters ("Dec Jan Feb") while they fit, and one letter on narrow charts.
While the figures load, the page shows the same grid of empty panels, so nothing jumps when they arrive.

### Tables: Organizations, Contacts and Deals

Every table has:

- a search box that matches anywhere in the listed text fields, ignoring case, and updates as the user types (after 250 ms);
- sortable column headings (click once for ascending, again for descending), with an arrow on the sorted column, and empty values last;
- 50 rows per page with page controls and a count ("1-50 of 1,240");
- an Add button at the top, and Edit and Delete on each row (icon buttons that show on hover and on keyboard focus);
- the row name as a link to the record's page;
- an empty state, and a different "no match" one when a search or filter finds nothing, with a button that clears them; an empty table hides its footer.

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
  Editing a field clears its error without moving focus.
- After saving, the dialog closes, a toast confirms ("Deal saved"), and the list or page updates.

### Delete

A confirmation dialog names the record, says what happens to linked records (the delete rule), and has a Raspberry Delete button and Cancel.
The Delete button waits until the dialog knows what the delete affects; if that check fails, the dialog says so and still lets the delete go ahead.
After deleting from a record's page, the user goes back to its table.

### Record pages

Each has a header with the name, key facts and Edit and Delete, then two columns: linked records on the left and the timeline on the right.

- **Organization:** website (opens in a new tab), industry and notes; its contacts and its deals as short lists with links and an Add button for each that fills in the organization; the timeline of all its contacts' and deals' activities.
- **Contact:** email (as a mail link), phone, job title, status and organization (linked); its deals; the timeline of its own activities and those of deals where it's the main contact.
- **Deal:** stage, value, probability, expected revenue, close date (late shown as in the table), organization and main contact (linked); the timeline of its activities, stage changes included.

Linked lists line up their columns.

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
  While a card is held over a column, a gap opens where it will land; Escape puts it back.
  Keyboard dragging works too, with Space to lift and drop.
  After a drop, focus goes to the moved card in its new place.
- The move shows at once and every total updates on the drop.
  If the save fails, the card goes back and a toast says so.
- Each column has a "+" that opens the Add deal dialog with that stage set.
- Won and Lost show deals closed in the last 90 days, with "View all in Deals" opening the Deals table filtered to that stage (Decision 3).

## Look

### Type

- Instrument Sans for headings and body: 28/600 page titles, 18/600 section titles, 14/400 body, 12/500 labels.
- JetBrains Mono for money, figures, dates (in tables and date fields) and counts, with tabular figures so columns line up.
- Instrument Serif only for the dashboard's greeting line under the title, such as "Friday, 27 November".

### Color tokens

Every color in the app is a token, defined once in `frontend/src/styles/tokens.css` with a light and a dark value.
Components, charts and the board use tokens only and never name a color of their own, so switching mode changes every color in one place.
The dark values apply when the page's root element carries `data-theme="dark"`.

| Token | Light | Dark | Use |
|-------|-------|------|-----|
| `--bg` | `#F0F4F5` | `#04232E` | Page background |
| `--panel` | `#FFFFFF` | `#000000` | Panels, cards, dialogs, menus, toasts |
| `--top` | Midnight `#073B4C` | `#000000` | The top bar and its phone menu |
| `--well` | `#E5ECEE` | `#18353F` (Sea Mist at 10% on `--bg`) | Pipeline columns, which hold cards |
| `--ink` | Midnight `#073B4C` | Sea Mist `#CDD8DB` | Text and icons |
| `--muted` | Midnight at 72% | Sea Mist at 65% | Secondary text, chart axes |
| `--tint` | Midnight at 6% | Sea Mist at 8% | Row separators, hovers, chart grid lines |
| `--primary` | `#06D6A0` | `#06D6A0` | Primary buttons (Midnight text in both modes), selected states, the revenue line |
| `--primary-ink` | darkened Sea Green | `#06D6A0` | Sea Green text |
| `--marigold`, `--marigold-ink` | `#FFC145` and a darkened version | `#FFC145` for both | Fills, and Marigold text |
| `--coral` | `#F78C6B` | `#F78C6B` | Third series, Lost bars |
| `--info` | `#118AB2` | `#118AB2` | Information fills with no text on them, the focus ring |
| `--info-ink` | darkened Cerulean `#0B6E8F` | `#4FB3D9` | Links and Cerulean text; in light mode also any Cerulean fill with white text on it (5.8:1) |
| `--alert` | `#EF476F` | `#EF476F` | Late, overdue and error marks with no text on them |
| `--alert-fill` | `#C8244D` | `#C8244D` | Raspberry fills with white text on them, such as the Delete button (5.5:1) |
| `--alert-ink` | darkened Raspberry `#C8244D` | `#F26D8D` | Raspberry text: "Late", "Overdue", errors |
| `--shadow` | very soft Midnight shadow | none | Panels and cards |

Stage colors follow Decision 1 and are tokens too, each with a fill and an ink for its name on the column header.
The fills are New `#A6D5E5`, Qualified `#6DB9D4`, Proposal `#147CA0`, Negotiation `#0A6280`, Won `#06D6A0` and Lost `#9DB0B6`.
New, Qualified, Won and Lost pills and funnel bars carry Midnight text (at least 5.3:1), and Proposal and Negotiation carry white text (4.8:1 and 6.8:1).
The stage fills are the same in both modes.
Each column header is tinted with its stage color over `--well`: 28% in light mode and 15% in dark mode, where a stronger tint would leave the header's quieter text below 4.5:1.
In light mode the stage names use darkened inks that reach 4.5:1 on their header: New `#276B83`, Qualified `#206580`, Proposal `#165872`, Negotiation `#0E546D`, Won `#046B50` and Lost `#48626B`.
In dark mode the stage names are Sea Mist, because the darker Cerulean stages fall below 3:1 as text on their own tinted header; the swatch beside each name still shows the stage color.
The header's quieter text (the expected value, the share of the pipeline, "90 days") is ink at 82% (`--head-muted`), and its "View all in Deals" link is `--head-link`, `#095D79` in light mode and `#75C3E1` in dark mode, since muted text and `--info-ink` fall just below 4.5:1 on the tinted headers.

**Contrast.** Text meets at least 4.5:1 against what it sits on, and large figures and icons at least 3:1, in both modes.
White text never sits on plain Raspberry (3.6:1) or plain Cerulean (4.0:1), only on their darkened versions, and muted text is 72% Midnight so it reaches 4.5:1 on white, the page and the pipeline columns.
In dark mode Sea Green, Marigold, Coral and Lost grey are already light enough to be text, and Cerulean and Raspberry are lightened for text, as the brand asks.
The page tells the browser which mode it is in (`color-scheme`), so scrollbars, date pickers and other native controls follow the mode.

### Surfaces and parts

- Panels and cards are white with a 12 pixel radius, no outline and a very soft shadow in light mode, and black with the same radius and no shadow in dark mode.
  In dark mode, things that float over other black surfaces (dialogs, picker lists, toasts and a card being dragged) have a 1 pixel Sea Mist edge at 16% instead of a shadow, so they don't merge into what is behind them.
  The chart tooltip is Midnight in light mode and `--well` in dark mode.
  No single-edge borders, no rule along the top of the page, and gradients only for the line chart's area fill.
- Table rows are separated by `--tint` (a light Midnight tint, or a faint Sea Mist one in dark mode), not borders.
- Buttons: primary is Sea Green with Midnight text, secondary is the panel color with ink text (and a `--tint` fill in dark mode, so it shows on black), destructive is darkened Raspberry (`--alert-fill`) with white text.
- Dialogs dim the page behind them, with Midnight at 40% in light mode and black at 60% in dark mode.
- Focus is always visible, as a 2 pixel Cerulean ring.
- Motion is short (150 to 200 ms) and turned off when the user prefers reduced motion.
- Toasts are styled to the brand and follow the mode.
- Charts follow the mode: grid lines, axes, labels, tooltips and the area fill come from the tokens, and the series keep their brand colors.

### Words

- Plain business English, short labels, no exclamation marks.
- Money always has its currency: "$48,500" in tables and cards, "$48.5k" on chart axes, and "USD" beside money inputs.
- Dates as "27 Nov 2026", or "Today" and "Tomorrow" for follow-ups.

## Technical design

### Frontend

- React with Vite and TypeScript, React Router for routes, and TanStack Query for loading and saving; every save refreshes the active queries.
- TanStack Table for the tables, with sorting, search and paging done by the backend.
- Recharts for the charts, dnd-kit for the board, Radix UI for dialogs, menus and pickers, Sonner for toasts, lucide-react for icons and date-fns for dates.
- Styles from CSS variables holding the brand tokens, with Tailwind CSS for layout.
- Dark mode needs no new dependency.
  The choice is stored under `accountable-theme` in local storage, and a small inline script in `index.html` sets `data-theme` on the root element before the page draws.
  The toggle updates the attribute and the stored value; if local storage can't be read or written, the app uses light mode and still lets the user switch for that visit.
- Fonts are bundled with the app (through Fontsource), so it works with no internet connection.

### Backend

- FastAPI with Pydantic models, SQLAlchemy Core and Alembic migrations, on a SQLite file at `backend/data/accountable.db` (or the path in `ACCOUNTABLE_DB`), which git ignores.
- SQLite runs with foreign keys on, WAL mode and a busy timeout.
- Every route commits its transaction before the response is sent, so the next request always sees the save.
- On start, the backend brings the database up to date and fills it with sample data if it's new.

### API

All under `/api`, in JSON.

| Method and path | What it does |
|-----------------|--------------|
| `GET /health` | Says the backend is up |
| `GET /organizations`, `/contacts`, `/deals` | List with `q`, `sort`, `dir`, `page`, `page_size`; returns `items` and `total` |
| | Contacts also take `status` and `organization_id`, and return `status_counts`, which respect the search and the organization filter |
| | Deals also take `stage`, `organization_id` and `contact_id` |
| `POST` the same paths | Create |
| `GET`, `PATCH`, `DELETE /{kind}/{id}` | Read, update, delete |
| `GET /{kind}/{id}/delete-impact` | The linked counts for the delete confirmation |
| `GET /{kind}/{id}/timeline` | The record's timeline, paged with `offset` and `limit` |
| `POST /contacts/{id}/activities`, `/deals/{id}/activities` | Log an activity |
| `PATCH`, `DELETE /activities/{id}` | Edit, mark done, delete |
| `GET /pipeline` | The board: open deals, recent Won and Lost, and totals per column |
| `POST /deals/{id}/move` | Move a card: new stage and the ids of the cards above and below it |
| `GET /dashboard` | Every figure, chart series, follow-up and recent activity in one response |
| `GET /lookups/organizations`, `/lookups/contacts` | Short name lists for the pickers, searchable |

Errors come back as `{"detail": ...}` with the right status code, and the frontend shows them in the form or a toast.
A deal's stage rules live in one backend function used by both `PATCH` and `move`.

### Sample data

Accountable comes with realistic sample data, so every screen looks alive the first time it starts.
About 25 organizations across at least six industries, 80 contacts at every status (some with no organization), 60 deals at every stage worth $5,000 to $250,000 (some with no organization or contact), and about 250 activities.
It includes deals won and lost in each of the past 12 months, deals expected to close in the next three months, a few late deals, and follow-ups both overdue and due in the next 7 days.
Won and lost deals enter Won or Lost on their close date, and no stage change is later than now.
Names are made up and believable, for a business selling services and software.
Dates are relative to the day it's seeded (Decision 8).

### Commands

- `npm run dev` starts the backend on port 8000 and the frontend on port 5173, prints the address to open, and stops both on Ctrl+C.
- `npm test` runs Vitest, pytest and Playwright, using a separate test database.
- `npm run seed` asks for `yes`, then resets the database to the sample data.

## Performance

- Target: with 5,000 records of each kind, every screen loads, searches and sorts in under a second on a typical laptop.
- How: paging, sorting and searching in SQLite with the indexes above; one request per screen; the dashboard figures computed in SQL; board columns that draw only the cards near the screen (Decision 3).
- Proof: `backend/tests/bigdata.py` fills a database with 5,000 of each record, spread unevenly over the stages; `backend/tests/test_perf.py` times the API and `e2e/perf.spec.ts` times every list, search, sort, record page, the dashboard and the board in Chrome, including drags 300 cards down a long column.

## Testing

- **Backend (pytest):** each rule above, including stage changes, probability by hand, close dates on Won and Lost, late deals, follow-up windows, expected revenue, revenue by month, the funnel, the delete rule, card ordering and renumbering, search and sort, the seed and the API's speed.
- **Frontend (Vitest):** money and date formatting, the stage colors, the theme choice and its storage, the contrast of every text, figure and focus ring pairing in both modes (computed from `tokens.css`), no color named outside `tokens.css`, the forms' validation, the delete wording, the board's moves and the dashboard's helpers.
- **End to end (Playwright, Chrome):** every section and action, including refresh and restart, the reset command, dragging cards by mouse and keyboard, every route at 360 to 2560 pixels with no sideways scroll, the dark mode toggle switching every section and being remembered after a reload, speed with 5,000 records, and no console errors on any screen.

## Not built

- Sign-in, user accounts or several users, or a record of who did what.
- Making Accountable available beyond the computer it runs on.
- Following the device's own dark mode setting.
- AI features.
- Email, calendar or phone integrations.
- Currencies other than US dollars.
- Reports beyond the dashboard.
- Tags or custom fields.
- Changing the pipeline stages.
- Importing or exporting data.
- Undo beyond marking a follow-up done, bulk actions, saved filters, and record history beyond the timeline.
