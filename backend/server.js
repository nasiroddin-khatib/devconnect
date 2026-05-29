const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const getDBPool = require('./db');

const app = express();


// ================= CORS =================

app.use(
  cors({
    origin: 'http://localhost:3000',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);

app.use(express.json());

let pool;


// ================= DATABASE =================

async function initializeDatabase() {

  try {

    pool = await getDBPool();

    console.log('Database connected');

  } catch (error) {

    console.log(error);

    process.exit(1);
  }
}


// ================= REGISTER =================

app.post('/register', async (req, res) => {

  try {

    const { name, email, password } = req.body;

    const existingUser = await pool.query(
      'SELECT * FROM users WHERE email=$1',
      [email]
    );

    if (existingUser.rows.length > 0) {

      return res.status(400).json({
        message: 'User already exists'
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await pool.query(
      'INSERT INTO users(name,email,password) VALUES($1,$2,$3)',
      [name, email, hashedPassword]
    );

    res.json({
      message: 'User registered successfully'
    });

  } catch (error) {

    console.log(error);

    res.status(500).json({
      message: 'Server error'
    });
  }
});


// ================= LOGIN =================

app.post('/login', async (req, res) => {

  try {

    const { email, password } = req.body;

    const userResult = await pool.query(
      'SELECT * FROM users WHERE email=$1',
      [email]
    );

    if (userResult.rows.length === 0) {

      return res.status(400).json({
        message: 'Invalid email'
      });
    }

    const user = userResult.rows[0];

    const validPassword = await bcrypt.compare(
      password,
      user.password
    );

    if (!validPassword) {

      return res.status(400).json({
        message: 'Invalid password'
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email
      },
      process.env.JWT_SECRET || 'myjwtsecret',
      {
        expiresIn: '1d'
      }
    );

    res.json({
      token,
      user
    });

  } catch (error) {

    console.log(error);

    res.status(500).json({
      message: 'Server error'
    });
  }
});


// ================= AUTH =================

function auth(req, res, next) {

  const header = req.headers.authorization;

  if (!header) {

    return res.status(401).json({
      message: 'No token'
    });
  }

  const token = header.split(' ')[1];

  try {

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || 'myjwtsecret'
    );

    req.user = decoded;

    next();

  } catch (error) {

    return res.status(401).json({
      message: 'Invalid token'
    });
  }
}


// ================= CREATE NOTE =================

app.post('/notes', auth, async (req, res) => {

  try {

    const { title, content } = req.body;

    await pool.query(
      'INSERT INTO notes(title,content,user_id) VALUES($1,$2,$3)',
      [title, content, req.user.id]
    );

    res.json({
      message: 'Note created'
    });

  } catch (error) {

    console.log(error);

    res.status(500).json({
      message: 'Server error'
    });
  }
});


// ================= GET NOTES =================

app.get('/notes', auth, async (req, res) => {

  try {

    const notes = await pool.query(
      'SELECT * FROM notes WHERE user_id=$1 ORDER BY id DESC',
      [req.user.id]
    );

    res.json(notes.rows);

  } catch (error) {

    console.log(error);

    res.status(500).json({
      message: 'Server error'
    });
  }
});


// ================= DELETE NOTE =================

app.delete('/notes/:id', auth, async (req, res) => {

  try {

    await pool.query(
      'DELETE FROM notes WHERE id=$1 AND user_id=$2',
      [req.params.id, req.user.id]
    );

    res.json({
      message: 'Note deleted'
    });

  } catch (error) {

    console.log(error);

    res.status(500).json({
      message: 'Server error'
    });
  }
});


// ================= START SERVER =================

async function startServer() {

  await initializeDatabase();

  app.listen(5000, () => {

    console.log('Server running on port 5000');
  });
}

startServer();
