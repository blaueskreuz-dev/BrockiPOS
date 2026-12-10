# AGENTS.md

BrockiPOS was a fork of POS Next, a simple POS UI for Brockis on top of the POS Next backend and its offline layer. We don't merge upstream POS Next anymore, so the code here is ours to shape.

## Stack

- Python
- Frappe / ERPNext
- Vue 3
- Vite
- Pinia
- frappe-ui
- Tailwind CSS
- Dexie (IndexedDB)
- QZ Tray

## Repository Layout

- `pos_next/`: Backend (Frappe app, API, scheduled jobs)
- `POS/`: Frontend (Vue)
- `docs/`: Documentation
- `scripts/`: POS launcher and release helpers

## Architecture

### Frontend (`POS/src/`)

- `pages/`: Top level full screens
- `components/`: Vue components, reused across multiple screens
- `composables/`: Reusable JS files for any components or pages
- `stores/`: Pinia stores holding app state
- `utils/`: Plain JS helper functions without state
- `workers/`: Web worker for offline storage and sync
- `print/`: Receipt template and print logic

### Backend (`pos_next/`)

- `api/`: Whitelisted methods the frontend calls
- `pos_next/doctype/`: ERPNext Doctypes
- `overrides/`: Extensions of ERPNext default doctypes
- `tasks/`: Scheduled background jobs
- `patches/`: Data migrations run on `bench migrate`
- `hooks.py`: wires everything into Frappe

## Before any edit: read `docs/`

Read [docs/technical/README.md](docs/technical/README.md) and every module doc that touches your change before editing code. The docs explain what each part does and why it works that way. Many decisions there are not visible in the code, such as which doctype means what in a Brocki, how VAT is taken from the Item Group, or why the cash drawer logs manual opens.

There are three kinds of docs:

- Technical, `docs/technical/`, what each module does and why, for developers.
- Admin guide, `docs/admin/en/` and `docs/admin/de/`, how to set up and manage a Brocki in the ERPNext desk, for whoever sets up locations, items and users. Keep both languages in sync.
- User manual, `docs/manual/en/` and `docs/manual/de/`, step by step guide for cashiers. Keep both languages in sync. 

If your change alters behavior described in a doc, update that doc in the same change. Docs describe what and why, not the code.

## Code rules

### Don't repeat yourself

Reuse existing code, and when logic repeats, extract it into a shared component, composable or util instead of copying it. Many files coming from POS Next are long and don't follow this, so don't copy their style.

### Code comments

POS Next files are full of comments today, do NOT add any comments yourself, unless the developer specifically asks for it. Suggest comments after an edit in the chat window, explaining why you think a comment helps there. Remove all comments with no real benefit while editing behaviour, there is no point in keeping them.

### UI

- Text-only buttons. Use icons only where they are simple and universal and text would read worse.
- Keep Buttons and every UI element big, it is used on touch hardware in kiosk mode. Missing a button is easy, so use the whitespace.
