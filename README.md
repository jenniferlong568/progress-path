# Progress Path

**Live site:** https://progress-path.learning-design-for-all.workers.dev — published automatically by Cloudflare on every push to `main`.

Here is a prompt:
Build a web app prototype called "GoalPost" (placeholder name — feel free to rename): a free, accessible platform that helps special education teachers organize IEP goals, record progress evidence, see trends, and create progress reports without repeating work.

## Primary user
Special education teachers managing a caseload of students with IEPs. They are busy, often not technical, and many already track data in spreadsheets or on paper. The app should feel calm, clear, and fast — fewer clicks, no clutter.

## Core workflow (build this end-to-end first and make sure it works)
1. Teacher opens the Caseload Dashboard.
2. Selects a student and sees that student's IEP goals.
3. Adds a progress entry for one goal.
4. The new entry immediately appears in that goal's tracking table AND its graph.
5. Teacher generates a progress summary for a reporting period, edits the text, and prints it.

Secondary flows: (a) spreadsheet import with preview and column matching, (b) printable paper tracker for a goal.

## Pages and features

### 1. Caseload Dashboard (home)
- Grid of student cards (toggle to a table/list view).
- Each card shows: student name, grade, number of active goals, date of most recent data entry, and a small text status per goal (e.g., "On track", "Needs more data", "Below expected") — status must be shown with text and an icon, not color alone.
- Search by name and filter by grade.
- "Add student" button (simple form: name, grade, IEP start date, IEP review date).
- Clicking a card opens the Student Profile.

### 2. Student Profile
- Header: name, grade, IEP dates, case manager.
- Tabs: Goals | All Evidence | Reports.
- Goals tab: list of goal cards. Each goal has:
  - Goal area (e.g., Reading, Math, Behavior, Communication)
  - Goal description
  - Measurement method: one of Count, Percentage, Rating scale (1–4), or Observation notes
  - Baseline value and date
  - Target value and target date
  - Mini sparkline of recent data
- "Add goal" and "Edit goal" forms.
- Clicking a goal opens the Goal Detail page.

### 3. Goal Detail
- Line graph of dated results for the goal, with a dashed horizontal baseline line and a dashed target line, both labeled with text. Use distinct marker shapes per evidence source (not just color), and include a visible legend.
- Directly below the graph: the tracking table with columns Date | Result | Evidence source | Notes | Actions (edit/delete).
- The table format adapts to the measurement method:
  - Count → numeric result
  - Percentage → correct / total trials, auto-calculates %
  - Rating scale → 1–4 with labels
  - Observation notes → text-first entries (no graph; show a dated timeline instead)
- Buttons: "Add progress data", "Print tracker", "Export CSV".
- Provide an accessible "View data as table" equivalent for every graph (the table already serves this — make sure screen readers can reach it).

### 4. Add Progress Data (modal or side panel)
- Accessible from the Student Profile, Goal Detail, and a global "+ Add data" button in the top nav.
- Fields: Student (prefilled when known), Goal (dropdown), Date (defaults to today), Result (input matches the goal's measurement method), Evidence source (Teacher observation, Work sample, Classroom assessment, Curriculum-based measure, Related service provider, Other), Notes (optional).
- "Save" and "Save & add another" buttons.
- After saving, show a confirmation toast and update the table and graph instantly.
- Entries are editable and deletable (with a confirm step).

### 5. All Evidence tab
- One combined, chronological list of every entry across all of the student's goals, filterable by goal and by evidence source. Each entry is clearly labeled with its source.

### 6. Progress Summary / Reports
- "Create progress summary" button on the student's Reports tab.
- Step 1: choose reporting period (preset options like "Quarter 1" plus custom start/end dates) and select which goals to include.
- Step 2: review screen showing, for each goal: baseline, target, number of data points in the period, first and most recent result in the period, average, and a small graph.
- Step 3: an auto-filled, fully editable summary built ONLY from recorded data using simple templates, e.g.: "During this period, [Name] was assessed [N] times on this goal. Results ranged from [low] to [high], with a most recent result of [X] compared to a baseline of [Y] and a target of [Z]." Plus an editable "Teacher comments" box per goal.
- Do NOT use AI to interpret data — the summary is template text from the data, reviewed and edited by the teacher.
- Save drafts; list past summaries on the Reports tab.
- "Print / Save as PDF" opens a clean print layout (see Print styles).
- Option toggle: "Family-friendly version" — same data, plain-language goal explanations, larger text, no jargon. (Longer-term feature; a simple version is fine.)

### 7. Printable Tracker (secondary flow)
- From Goal Detail → "Print tracker": a clean, black-and-white printable page with student name, goal description, measurement method, baseline, target, and an empty table of ~15 rows with columns matching the measurement method (e.g., Date | Correct | Total | % | Initials | Notes). Teachers fill it in by hand and enter data later.

### 8. Import Data (secondary flow)
- "Import" in the top nav. Steps:
  1. Upload a CSV or XLSX file (or choose "Connect Google Sheets").
  2. Preview the first 10 rows.
  3. Column matching: for each spreadsheet column, a dropdown to map it to a platform field (Student name, Goal, Date, Result, Evidence source, Notes, or "Ignore"). Auto-suggest matches by header name.
  4. Validation summary: rows ready to import, rows with problems (e.g., unrecognized date, unknown student) with an option to fix or skip.
  5. Confirm import → success screen with links to affected students.
- Export: every goal table and student can be exported as CSV.
- Google Sheets: show a "Connect Google Sheets" button that opens a clearly SIMULATED flow. Display a visible badge/banner reading "Demo only — Google Sheets connection is simulated in this prototype." Let the user pick from a fake list of sheets that loads sample data into the import preview.

### 9. Onboarding tutorial (no video)
- On first visit, a short, skippable step-by-step guided tour (4–5 steps, tooltips or a side panel with text and screenshots/illustrations) covering: adding a student, entering progress data, viewing the graph and table, and creating a summary.
- "Skip tour" always visible; "Restart tour" available from a Help menu.
- A simple Help page with the same steps written out.

### 10. Shared Educator View (longer-term, demo only)
- A "Share read-only view" option on a student profile that generates a mock view for a general education teacher or related service provider: goals, graphs, and tables only — no editing, no notes marked private.
- Include a role switcher in settings ("Viewing as: Case manager / Gen ed teacher / Service provider") to demonstrate that read-only users see only students assigned to them.

## Sample data (all fictional)
Seed the app with 6 fictional students (first name + last initial, grades 2–8) and 2–4 goals each, with 6–12 dated entries per goal over the past ~10 weeks showing realistic, varied trends (improving, flat, inconsistent). Examples:
- Reading: "Will read a grade-level passage at 90 words correct per minute" — Count, baseline 52, target 90.
- Math: "Will solve two-step word problems with 80% accuracy" — Percentage, baseline 40%, target 80%.
- Behavior: "Will remain on task during independent work" — Rating scale 1–4, baseline 1, target 3.
- Communication: "Will initiate a peer interaction during unstructured time" — Observation notes.
Mix evidence sources across entries. Add a small footer note: "All student data is fictional."

## Design and accessibility (requirements)
- No payment, pricing, or paywalls anywhere. No login required for the prototype (or a single "Continue as demo teacher" button).
- Clean, friendly, professional look: soft neutral background, one calm accent color, generous whitespace, rounded cards.
- Readable type: base font 16px minimum, clear hierarchy, plain-language labels (avoid jargon or explain it with a tooltip).
- Meet WCAG 2.1 AA contrast. Never rely on color alone — pair color with text, icons, patterns, or marker shapes.
- Full keyboard navigation with visible focus states; modals trap focus and close with Esc.
- Proper form labels, error messages in text next to fields, and ARIA labels on icon buttons and charts.
- Responsive: works on laptop and tablet.
- Print styles: hide navigation and buttons, black-and-white friendly, page breaks between goals, student name and date on each page.

## Navigation
Top nav: Caseload | Import | Help | Settings, plus a global "+ Add data" button.
Breadcrumbs on inner pages (Caseload › Student › Goal).

## Out of scope for this prototype
- AI-generated analysis or recommendations.
- Real Google authentication or real Google Sheets API calls.
- Real student data, payments, or district integrations.

Store data in local state (or Supabase if you prefer) so entries persist during the demo. Prioritize making the core workflow smooth and bug-free before polishing secondary flows.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/0b6f8a35-be10-48b8-bccf-0a850176857c).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
