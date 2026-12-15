# Online RSVP

`thezapins.com/rsvp` is the backup for guests who didn't mail their reply card.
It is not linked from the main site; share the link directly.

The page mirrors the printed suite: a wax-sealed envelope opens, the invitation
rises out, and below it sits the oval reply card (name line, accepts / regrets,
one entrée per guest, welcome party, breakfast) beside the events card.

## Pieces (keep in sync when a field changes)

| Piece | File |
|-------|------|
| The page (HTML, CSS and JS in one file) | `src/rsvp.html` |
| API: save, list, delete | `functions/api/rsvp.js` |
| Open / closed switch | `functions/api/settings.js` |
| Dashboard at `/admin` | `functions/admin.js` |
| Database tables | `schema.sql` |
| Google Sheet copy | Apps Script behind `GOOGLE_SHEET_WEBHOOK` |

## Data

D1 database `thezapins-db`, table `rsvp_replies`, one row per reply card:

| Column | Meaning |
|--------|---------|
| names | The "M____" line, e.g. "Mr. and Mrs. David Cohen" |
| attending | `accepted` or `declined` |
| guest_count | Number of guests attending (0 on regrets) |
| guests | JSON list of `{name, entree}`; entrée is `beef`, `fish` or `vegetarian` |
| welcome_party, breakfast | 1 if ticked |
| contact | Optional email or phone |
| notes | Optional dietary needs or a note |

New column: add it to `schema.sql`, then run
`npx wrangler d1 execute thezapins-db --remote --command "ALTER TABLE rsvp_replies ADD COLUMN new_field TEXT;"`

## Google Sheet

Every reply is also posted to the sheet "Zapin Wedding RSVPs"
(ID `16E35hPcNd1mC5xP3fLHb--VGrUDPtbiyDW-zEkVhYzM`). The Apps Script
(project `1hgcxS6IjZbrNbmrzfL6oMDthW24RyuGtR0X4-akF3c6NAI5iDy20Kq8c`) was written for
the old form, so the API sends the old field names and the columns are relabeled:

| Sheet column | Field sent | Holds |
|--------------|-----------|-------|
| Name on card | full_name | names |
| Contact | email | contact |
| Reply | attending | accepted / declined |
| Welcome Party | event_welcome | Yes / No |
| Wedding | event_wedding | Yes when accepted |
| Breakfast | event_brunch | Yes / No |
| Guests | guest_count | number attending |
| Entrées | meal_preference | e.g. "beef x1, fish x1" |
| Notes | dietary_notes | notes |
| Guest names (entrée) | guest_name | e.g. "Alex (fish), Jamie (beef)" |

The sheet is a copy. The database is the record; `/admin` reads the database.

## Closing it

`/admin` (password = the `ADMIN_KEY` secret) has an "Online RSVP page" switch.
Closed, the page shows a "replies are closed" note and the API refuses new replies.

## Local testing

```
npm run build
npm run db:init
npm run dev
```

Then open `http://localhost:8788/rsvp`. Admin password locally: `local-admin`.
