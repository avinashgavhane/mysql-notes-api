# MySQL Notes API

A RESTful CRUD API for managing notes, refactored from in-memory storage to persistent **MySQL** database storage using **Express** and **mysql2**.

## Setup & Installation
1. Run `schema.sql` in your MySQL server to create the `notes_db` database and `notes` table.
2. Copy `.env.example` to `.env` and fill in your MySQL credentials (`DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`).
3. Install dependencies: `npm install`
4. Start the server: `npm start`

## API Endpoints
- `GET /notes` — Retrieve all notes from MySQL
- `GET /notes/:id` — Retrieve a single note by ID
- `POST /notes` — Create a new note (`{ "title": "...", "content": "..." }`)
- `PUT /notes/:id` — Update an existing note by ID
- `DELETE /notes/:id` — Delete a note by ID
