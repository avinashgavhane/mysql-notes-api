require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '10kb' }));

/** MySQL connection pool configuration */
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'notes_db',
  port: Number(process.env.DB_PORT) || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

/**
 * Sanitizes and validates note input fields.
 * @param {string} title - Note title (max 255 chars).
 * @param {string} content - Note body content (max 5000 chars).
 * @returns {{ error?: string, cleanTitle?: string, cleanContent?: string }}
 */
function validateNoteInput(title, content) {
  if (typeof title !== 'string' || typeof content !== 'string') {
    return { error: 'Title and content must be valid strings' };
  }

  const cleanTitle = title.trim().replace(/[<>]/g, '');
  const cleanContent = content.trim().replace(/[<>]/g, '');

  if (!cleanTitle || !cleanContent) {
    return { error: 'Title and content cannot be empty' };
  }
  if (cleanTitle.length > 255) {
    return { error: 'Title must not exceed 255 characters' };
  }
  if (cleanContent.length > 5000) {
    return { error: 'Content must not exceed 5000 characters' };
  }

  return { cleanTitle, cleanContent };
}

/**
 * @route GET /notes
 * @description Retrieves all notes ordered by creation date descending.
 * @returns {Array<Object>} 200 - List of all note records.
 */
app.get('/notes', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM notes ORDER BY created_at DESC');
    res.status(200).json(rows);
  } catch (error) {
    console.error('Error fetching notes:', error);
    res.status(500).json({ error: 'Database error while retrieving notes' });
  }
});

/**
 * @route GET /notes/:id
 * @description Retrieves a single note by its numeric ID.
 * @param {string} req.params.id - Note ID.
 * @returns {Object} 200 - Note object, 400 - Invalid ID, 404 - Not found.
 */
app.get('/notes/:id', async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (Number.isNaN(id)) {
    return res.status(400).json({ error: 'Invalid note ID' });
  }

  try {
    const [rows] = await pool.query('SELECT * FROM notes WHERE id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Note not found' });
    }
    res.status(200).json(rows[0]);
  } catch (error) {
    console.error('Error fetching note:', error);
    res.status(500).json({ error: 'Database error while retrieving note' });
  }
});

/**
 * @route POST /notes
 * @description Validates input and inserts a new note into MySQL.
 * @param {string} req.body.title - Note title.
 * @param {string} req.body.content - Note content.
 * @returns {Object} 201 - Newly created note record.
 */
app.post('/notes', async (req, res) => {
  const { error, cleanTitle, cleanContent } = validateNoteInput(req.body.title, req.body.content);
  if (error) {
    return res.status(400).json({ error });
  }

  try {
    const [result] = await pool.query(
      'INSERT INTO notes (title, content) VALUES (?, ?)',
      [cleanTitle, cleanContent]
    );
    const [createdRows] = await pool.query('SELECT * FROM notes WHERE id = ?', [result.insertId]);
    res.status(201).json(createdRows[0]);
  } catch (error) {
    console.error('Error creating note:', error);
    res.status(500).json({ error: 'Database error while creating note' });
  }
});

/**
 * @route PUT /notes/:id
 * @description Validates input and updates an existing note by ID.
 * @param {string} req.params.id - Note ID.
 * @returns {Object} 200 - Updated note record.
 */
app.put('/notes/:id', async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (Number.isNaN(id)) {
    return res.status(400).json({ error: 'Invalid note ID' });
  }

  try {
    const [existing] = await pool.query('SELECT * FROM notes WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Note not found' });
    }

    const rawTitle = req.body.title !== undefined ? req.body.title : existing[0].title;
    const rawContent = req.body.content !== undefined ? req.body.content : existing[0].content;

    const { error, cleanTitle, cleanContent } = validateNoteInput(rawTitle, rawContent);
    if (error) {
      return res.status(400).json({ error });
    }

    await pool.query(
      'UPDATE notes SET title = ?, content = ? WHERE id = ?',
      [cleanTitle, cleanContent, id]
    );

    const [updatedRows] = await pool.query('SELECT * FROM notes WHERE id = ?', [id]);
    res.status(200).json(updatedRows[0]);
  } catch (error) {
    console.error('Error updating note:', error);
    res.status(500).json({ error: 'Database error while updating note' });
  }
});

/**
 * @route DELETE /notes/:id
 * @description Deletes a note record from MySQL by ID.
 * @param {string} req.params.id - Note ID.
 * @returns {Object} 200 - Deletion confirmation message.
 */
app.delete('/notes/:id', async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (Number.isNaN(id)) {
    return res.status(400).json({ error: 'Invalid note ID' });
  }

  try {
    const [result] = await pool.query('DELETE FROM notes WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Note not found' });
    }
    res.status(200).json({ message: 'Note deleted successfully' });
  } catch (error) {
    console.error('Error deleting note:', error);
    res.status(500).json({ error: 'Database error while deleting note' });
  }
});

const server = app.listen(PORT, () => {
  console.log(`MySQL Notes API running on port ${PORT}`);
});

/**
 * Gracefully closes the HTTP server and MySQL connection pool on termination signals.
 */
async function gracefulShutdown(signal) {
  console.log(`Received ${signal}. Closing server and MySQL connection pool...`);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

module.exports = { app, pool };
