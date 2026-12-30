# Rana Flex House – CTP & Flex Billing System

Static web app (`index.html` + `data.js` + `config.js`) backed by **Supabase** (PostgreSQL, Auth, Row Level Security).
Hosting: **Vercel** (static, no build step).

## Files
| File | Purpose |
|---|---|
| `index.html` | The whole interface (design, pages, invoices) |
| `data.js` | Talks to Supabase (login, loading and saving data) |
| `config.js` | Supabase project URL + **publishable** key (safe in the browser) |
| `vercel.json` | Security headers for Vercel |

**Never** put a Supabase `service_role` / secret key in any of these files.

## Accounts and permissions
| Role | Username | Can do |
|---|---|---|
| Owner | `ranaiftikhar` | Everything. Reports, Salaries & Bills and Settings also need the owner's *secret password* |
| Accountant | `accountant` | Stock, Bill Entry, Weekly Bills (add stock, bills, clients, payments, invoices). Cannot delete bills, cannot see Reports / Salaries & Bills / Settings |

Login uses **username + password** (internally `username@ranaflexhouse.app`).
Permissions are enforced in the database (RLS), not only in the screen.

### Change passwords
* Owner / Accountant login password: Settings → Users & access → *Change password* / *Reset password*.
* Secret password (Reports, Salaries & Bills, Settings): Settings → *Change secret password*.

## Deploy on Vercel
1. Create a free account at vercel.com.
2. Easiest: install Node.js, open a terminal in this folder, run `npx vercel --prod` and follow the prompts
   (framework: *Other*, build command: empty, output directory: `.`).
3. Or: put these files in a GitHub repository → Vercel → *Add New Project* → import it → Deploy.
4. Open the Vercel link and sign in.

## One-time Supabase dashboard settings (cannot be done from code)
* Authentication → Providers → Email: turn **off** "Allow new users to sign up".
* Authentication → Passwords (or Policies): turn **on** "Leaked password protection".
* Project plan: free projects pause after about a week without use. For a real business use a paid plan so the database never pauses.
* Database → Backups: check that backups are enabled for your plan.

## How the data works
* Stock is never typed as a balance. **Available = stock added − stock billed.** Creating a bill deducts stock, deleting a bill gives it back, automatically.
* A bill is saved by one database function (`create_bill_entries`). If stock is not enough, nothing is saved.
* Double clicks never create duplicate bills or payments.
* Weekly invoice: only the numbers are stored (invoice number, previous balance, bill, payments, outstanding). The invoice image / PDF is never stored.
* Weeks: Week 1 = 1–7, Week 2 = 8–14, Week 3 = 15–21, Week 4 = 22–end of month.
* A client who has bills or payments cannot be deleted (protects financial history).
* The activity log is written by the database and cannot be edited or deleted from the app.

## Backups
Restore from a JSON file is disabled on purpose (it could overwrite live financial data). Use Supabase backups instead.
Use *Reports → Download Excel (CSV)* for your own copy of bills.
