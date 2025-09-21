const express = require('express');
const mysql = require('mysql2/promise'); // Using promise-based version
const cors = require('cors');
const path = require('path');

const app = express();
const port = 3000;

// --- Middleware ---
// Enable Cross-Origin Resource Sharing for all routes
app.use(cors());
// Parse incoming JSON bodies
app.use(express.json());
// Serve static files (index.html, script.js) from the current directory
app.use(express.static(__dirname));

// --- Database Connection Pool ---
// Creates a pool of connections to the database for efficiency
const db = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: '1234', // No password by default for XAMPP
    database: 'inventory_db',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// --- Utility Functions ---
// A set of allowed table names to prevent malicious requests
const allowedResources = new Set(['orders', 'products', 'categories', 'customers', 'receipts']);

// Middleware to validate if the requested resource (table) is allowed
const validateResource = (req, res, next) => {
    if (!allowedResources.has(req.params.resource)) {
        return res.status(404).json({ error: 'Resource not found' });
    }
    next();
};

// A helper function to handle database errors consistently
const handleDbError = (res, error, action) => {
    console.error(`Error ${action}:`, error);
    res.status(500).json({ error: `Database error during ${action}` });
};

// --- API Routes ---

// GET /api/:resource (Fetch all items from a table)
app.get('/api/:resource', validateResource, async (req, res) => {
    try {
        const sql = `SELECT * FROM ??`; // ?? is a placeholder for a table name
        const [results] = await db.query(sql, [req.params.resource]);
        res.json(results);
    } catch (err) {
        handleDbError(res, err, `fetching ${req.params.resource}`);
    }
});

// GET /api/:resource/:id (Fetch a single item by its ID)
app.get('/api/:resource/:id', validateResource, async (req, res) => {
    try {
        const sql = `SELECT * FROM ?? WHERE id = ?`; // ? is a placeholder for a value
        const [[item]] = await db.query(sql, [req.params.resource, req.params.id]);
        if (!item) {
            return res.status(404).json({ error: 'Item not found' });
        }
        res.json(item);
    } catch (err) {
        handleDbError(res, err, `fetching single ${req.params.resource}`);
    }
});

// POST /api/:resource (Add a new item)
app.post('/api/:resource', validateResource, async (req, res) => {
    try {
        const sql = `INSERT INTO ?? SET ?`;
        const [result] = await db.query(sql, [req.params.resource, req.body]);
        res.status(201).json({ success: true, id: result.insertId });
    } catch (err) {
        handleDbError(res, err, `inserting into ${req.params.resource}`);
    }
});

// PUT /api/:resource/:id (Update an existing item)
app.put('/api/:resource/:id', validateResource, async (req, res) => {
    try {
        const sql = `UPDATE ?? SET ? WHERE id = ?`;
        const [result] = await db.query(sql, [req.params.resource, req.body, req.params.id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ success: false, error: 'Item not found.' });
        }
        res.json({ success: true, message: `${req.params.resource} updated.` });
    } catch (err) {
        handleDbError(res, err, `updating ${req.params.resource}`);
    }
});

// DELETE /api/:resource/:id (Delete an item)
app.delete('/api/:resource/:id', validateResource, async (req, res) => {
    try {
        const sql = `DELETE FROM ?? WHERE id = ?`;
        const [result] = await db.query(sql, [req.params.resource, req.params.id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ success: false, error: 'Item not found.' });
        }
        res.status(204).send(); // Send a "No Content" success status
    } catch (err) {
        handleDbError(res, err, `deleting from ${req.params.resource}`);
    }
});

// --- Frontend Serving ---
// Fallback to serve the main HTML file for the frontend application
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// --- Server Start ---
app.listen(port, () => {
    console.log(`Server is running on http://localhost:${port}`);
});

