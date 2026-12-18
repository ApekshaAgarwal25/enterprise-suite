# Enterprise Suite

A full-stack platform for managing people and equipment. It has an **HR Suite** (employees, attendance, recruitment, payroll) and **IT Assets** (inventory, locations, requests, QR codes), sharing **one login, one database and one role system.** Built as a portfolio project.

**Live demo:** https://enterprise-suite-blue.vercel.app

## Try it

Open the login page and click **HR + IT Head demo**, or sign in manually:

| Email | Password |
|---|---|
| `demo.hr@example.com` | `demologin45@` |

- The demo account has the `hr` and `it_head` roles. It can use both modules but is **not** an admin, so Settings and role management are locked (try opening Settings to see the access check).
- All data is fake. The data is shared between visitors and is restored by a reset script when it gets messy.
- Public sign-up is turned off.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/01-login.png" alt="Login page with one-click demo account"><br><sub>Login with one-click demo account</sub></td>
    <td width="50%"><img src="docs/screenshots/02-hr-hub.png" alt="HR Suite hub with module cards"><br><sub>HR Suite hub: each module opens from a card</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/03-employees.png" alt="Employee directory"><br><sub>Employee directory with search and filters</sub></td>
    <td width="50%"><img src="docs/screenshots/04-payslip.png" alt="Payslip with PDF download"><br><sub>Payslip with earnings, deductions and PDF download</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/05-it-dashboard.png" alt="IT assets dashboard"><br><sub>IT Assets dashboard</sub></td>
    <td width="50%"><img src="docs/screenshots/06-asset-profile.png" alt="Asset profile with QR code"><br><sub>Asset profile with downloadable QR code</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/07-request-workflow.png" alt="Asset request approval workflow"><br><sub>Asset request approval workflow</sub></td>
    <td width="50%"><img src="docs/screenshots/08-role-access.png" alt="Not authorized screen for a role without access"><br><sub>Role-based access: this page is admin-only</sub></td>
  </tr>
</table>

## Features

### HR Suite
- **Employees:** directory with search and filters, profiles, departments, employment history, document uploads
- **Attendance:** daily marking, history, leave requests with approval, leave balances, holidays
- **Recruitment:** job postings, candidates, hiring pipeline board
- **Payroll:** salary structures, monthly payroll run, payslips with PDF download, payroll summary
- **Reports** (headcount and payroll), **announcements**, and **settings** (company, working hours, leave policy, roles and users)

### IT Assets
- **Dashboard:** asset counts, total value, warranty alerts, charts by category and status, and a recent activity feed (assignments, transfers, maintenance, requests)
- **Asset register:** add, edit and delete assets, search, filters, CSV export
- **Asset profile:** details, assignment history, maintenance log, invoice upload and delete, **QR code** that can be downloaded and printed
- **Locations:** building > floor > department > room > desk hierarchy, asset transfers with movement history, location audits (found / not found with CSV report)
- **Requests:** new, replacement, repair and return requests with a Pending > Approved > Fulfilled > Closed workflow, asset assignment, analytics
- **Reports:** inventory, maintenance costs, asset age, warranty expiry, request fulfillment time (all exportable)

### Across both modules
- Hub-style navigation: the sidebar lists the modules, and each module opens a hub with cards for its pages. Breadcrumbs are generated from the URL.
- The employee profile has an **IT Assets** tab showing the assets and requests of that person.
- **Public QR page** (`/scan/:id`): anyone can scan an asset's QR code without logging in. It shows only safe fields (asset ID, name, category, brand, model, serial number, location, status, condition, warranty expiry). It never shows price, vendor or who the asset is assigned to.

## Role-based access

Eight roles share one `user_roles` table: `admin`, `hr`, `manager`, `employee`, `recruiter`, `it_head`, `it_manager`, `it_employee`. A person can hold several roles.

| Role | HR Suite | IT Assets |
|---|---|---|
| admin | All screens, Settings, Roles and Users (the only role that can change roles) | Full database access (an IT role is needed to see the IT screens) |
| hr | Employees, attendance, recruitment, payroll, reports, announcements | Read-only access to IT data; can file requests |
| manager | Daily attendance, leave, holidays, announcements | None |
| employee | Own attendance history, leave requests, payslips, holidays | None in the UI yet (the database already allows filing requests) |
| recruiter | Recruitment | None |
| it_head | No extra HR access | Full: add, edit, delete, approve, assign, IT settings |
| it_manager | No extra HR access | Add, edit, approve and assign; cannot delete |
| it_employee | No extra HR access | View data and file requests |

## Security

- **Row Level Security** is enabled on every table. The IT tables use a `has_any_role()` SQL function so the database itself decides who can view, add, edit or delete.
- The roles table can only be written by admins. Profiles can only be edited by their owner, HR or an admin.
- Logged-out visitors cannot read any table or storage bucket (checked by querying as the anonymous role).
- The public QR page calls a database function, `get_public_asset(uuid)`, that returns one asset and only the safe fields listed above.
- Public sign-up is disabled, and the demo account is not an admin.
- No secrets in the repository. The browser only uses the public Supabase anon key, and the service role key is not used anywhere in the app.

## Known limitations

Both are on the roadmap.

- **HR tables:** employees, payroll, attendance, leave and recruitment require a login, but the database does not separate roles on them. Role separation there is enforced by the screens, so a logged-in user calling the API directly could read more than their role should see. Per-role rules for these tables are the next security item.
- **Storage buckets are public-read.** Files can be opened by anyone who has the exact link. Uploading and deleting require a login.

## Tech stack

| Area | Tools |
|---|---|
| Frontend | React 19, TypeScript, TanStack Start and Router (file-based routing), TanStack Query, Tailwind CSS v4, shadcn/ui, Recharts, qrcode.react |
| Backend | Supabase: Postgres, Auth, Storage, Row Level Security, SQL functions |
| Hosting | Vercel (Nitro `vercel` preset), GitHub |

## How it is built

- Both modules live in one TanStack file-based router. IT pages sit under `/it-assets/*`, and the public QR page is outside the login wall.
- One Supabase project holds all tables. The `app_role` enum covers both modules (`it_head`, `it_manager` and `it_employee` next to the HR roles).
- Login and roles come from the shared `user_roles` table, so a person has one account and can hold roles in both modules.
- Row Level Security policies and SQL helper functions (`has_any_role`, `get_public_asset`) enforce access to the IT data, the roles table and storage, not just the screens.
- Hub navigation and URL-based breadcrumbs live in the shared layout, so every page gets them without extra code.
- SQL functions snapshot and restore the demo data without touching logins or roles.

## Run locally

You need Node.js 20 or newer and a Supabase project.

```bash
git clone https://github.com/ApekshaAgarwal25/enterprise-suite.git
cd enterprise-suite
npm install
```

Create a `.env` file in the project root:

```
VITE_SUPABASE_URL=your-project-url
VITE_SUPABASE_ANON_KEY=your-anon-key
```

```bash
npm run dev
```

Open the address printed in the terminal (usually `http://localhost:8080`). Setting up the database from scratch is not a single command yet (see the roadmap).

## Roadmap

Planned, not built yet:

- Per-role Row Level Security on the HR tables, and an employee demo account with self-service screens
- Link assets and requests to employee IDs instead of names
- Export the IT schema and policies as migrations, so the database can be rebuilt from the repo
- Audit trail, in-app notifications
- AI insights on HR and asset data (rule-based first, then the Claude API)
- Nightly automatic demo reset, automated tests and CI

## About

Built by [Apeksha Agarwal](https://github.com/ApekshaAgarwal25) as a portfolio project. Built with AI-assisted development tools (Lovable, Bolt.new and Claude), and tested manually against the live database.
