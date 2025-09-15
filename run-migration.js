const { DataSource } = require('typeorm');
require('dotenv').config();

// Import the migration class
const { InitialMigration1703000000000 } = require('./src/migrations/1703000000000-InitialMigration.ts');

const dataSource = new DataSource({
  type: 'postgres',
  host: process.env.DATABASE_HOST || 'localhost',
  port: parseInt(process.env.DATABASE_PORT) || 5432,
  username: process.env.DATABASE_USERNAME || 'postgres',
  password: process.env.DATABASE_PASSWORD || 'Password@123',
  database: process.env.DATABASE_NAME || 'lms_db',
  synchronize: false,
  logging: true,
  migrations: ['src/migrations/*.ts'],
  entities: ['src/**/*.entity.ts']
});

async function runMigration() {
  try {
    console.log('Initializing database connection...');
    await dataSource.initialize();
    console.log('Database connection established.');
    
    console.log('Running migration...');
    const queryRunner = dataSource.createQueryRunner();
    
    const migration = new InitialMigration1703000000000();
    await migration.up(queryRunner);
    
    console.log('Migration completed successfully!');
    
    await queryRunner.release();
    await dataSource.destroy();
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

runMigration();