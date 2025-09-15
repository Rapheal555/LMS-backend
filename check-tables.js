const { Client } = require('pg');
require('dotenv').config();

const client = new Client({
  host: process.env.DATABASE_HOST || 'localhost',
  port: parseInt(process.env.DATABASE_PORT) || 5432,
  user: process.env.DATABASE_USERNAME || 'postgres',
  password: process.env.DATABASE_PASSWORD || 'Password@123',
  database: process.env.DATABASE_NAME || 'lms_db'
});

async function checkTables() {
  try {
    console.log('Connecting to database...');
    await client.connect();
    console.log('Connected to database.');

    // Check if tables exist
    const result = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name;
    `);

    console.log('\nTables in database:');
    result.rows.forEach(row => {
      console.log(`- ${row.table_name}`);
    });

    // Check enum types
    const enumResult = await client.query(`
      SELECT typname 
      FROM pg_type 
      WHERE typtype = 'e' 
      ORDER BY typname;
    `);

    console.log('\nEnum types in database:');
    enumResult.rows.forEach(row => {
      console.log(`- ${row.typname}`);
    });

    console.log('\nDatabase schema check completed successfully!');
    
  } catch (error) {
    console.error('Error checking database:', error.message);
  } finally {
    await client.end();
    console.log('Database connection closed.');
  }
}

checkTables().catch(console.error);