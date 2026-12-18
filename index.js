require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// MySQL connection pool configuration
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

// GET /notes - Retrieve all notes from MySQL
app.get('/notes', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM notes ORDER BY created_at DESC');
    res.status(200).json(rows);
  } catch (error) {
    console.error('Error fetching notes:', error);
    res.status(500).json({ error: 'Database error while retrieving notes' });
  }
});

// GET /notes/:id - Retrieve a single note by ID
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

// POST /notes - Insert a new note into MySQL
app.post('/notes', async (req, res) => {
  const { title, content } = req.body;
  if (!title || !content) {
    return res.status(400).json({ error: 'Title and content are required' });
  }

  try {
    const [result] = await pool.query(
      'INSERT INTO notes (title, content) VALUES (?, ?)',
      [title.trim(), content.trim()]
    );
    const [createdRows] = await pool.query('SELECT * FROM notes WHERE id = ?', [result.insertId]);
    res.status(201).json(createdRows[0]);
  } catch (error) {
    console.error('Error creating note:', error);
    res.status(500).json({ error: 'Database error while creating note' });
  }
});

// PUT /notes/:id - Update an existing note in MySQL
app.put('/notes/:id', async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (Number.isNaN(id)) {
    return res.status(400).json({ error: 'Invalid note ID' });
  }

  const { title, content } = req.body;
  if (!title && !content) {
    return res.status(400).json({ error: 'Provide title or content to update' });
  }

  try {
    const [existing] = await pool.query('SELECT * FROM notes WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Note not found' });
    }

    const updatedTitle = title ? title.trim() : existing[0].title;
    const updatedContent = content ? content.trim() : existing[0].content;

    await pool.query(
      'UPDATE notes SET title = ?, content = ? WHERE id = ?',
      [updatedTitle, updatedContent, id]
    );

    const [updatedRows] = await pool.query('SELECT * FROM notes WHERE id = ?', [id]);
    res.status(200).json(updatedRows[0]);
  } catch (error) {
    console.error('Error updating note:', error);
    res.status(500).json({ error: 'Database error while updating note' });
  }
});

// DELETE /notes/:id - Delete a note from MySQL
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

app.listen(PORT, () => {
  console.log(`MySQL Notes API running on port ${PORT}`);
});

module.exports = { app, pool };
