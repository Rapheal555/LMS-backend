const { Client } = require('pg');

async function createDatabase() {
  // Connect to postgres database first
  const client = new Client({
    host: 'localhost',
    port: 5432,
    user: 'postgres',
    password: 'Password@123',
    database: 'postgres' // Connect to default postgres database
  });

  try {
    await client.connect();
    console.log('Connected to PostgreSQL');

    // Check if database exists
    const result = await client.query(
      "SELECT 1 FROM pg_database WHERE datname = 'lms_db'"
    );

    if (result.rows.length === 0) {
      // Create database if it doesn't exist
      await client.query('CREATE DATABASE lms_db');
      console.log('Database lms_db created successfully');
    } else {
      console.log('Database lms_db already exists');
    }
  } catch (error) {
    console.error('Error creating database:', error.message);
  } finally {
    await client.end();
  }
}

createDatabase();