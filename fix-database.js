import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Client } = pg;

// Check if DATABASE_URL is loaded
if (!process.env.DATABASE_URL) {
  console.error('Error: DATABASE_URL is not defined. Please check your .env file.');
  process.exit(1);
}

// Parse the database URL to handle potential special characters and ensure correct auth
const dbUrl = new URL(process.env.DATABASE_URL);
const dbConfig = {
  user: dbUrl.username,
  password: dbUrl.password,
  host: dbUrl.hostname,
  port: dbUrl.port,
  database: dbUrl.pathname.slice(1), // remove leading '/'
};

const client = new Client(dbConfig);

async function addIsAdminColumn() {
  try {
    await client.connect();
    console.log('Connected to the database.');

    const checkColumnQuery = `
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'ticket_messages' AND column_name = 'is_admin';
    `;

    const res = await client.query(checkColumnQuery);

    if (res.rows.length === 0) {
      console.log('"is_admin" column not found. Adding it now...');
      const addColumnQuery = 'ALTER TABLE public.ticket_messages ADD COLUMN is_admin BOOLEAN DEFAULT false;';
      await client.query(addColumnQuery);
      console.log('Successfully added the "is_admin" column to the "ticket_messages" table.');
    } else {
      console.log('The "is_admin" column already exists in the "ticket_messages" table.');
    }
  } catch (err) {
    console.error('Error during database operation:', err);
  } finally {
    await client.end();
    console.log('Database connection closed.');
  }
}

addIsAdminColumn();
