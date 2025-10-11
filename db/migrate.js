// Database migration script
const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

async function migrate() {
  const databaseUrl = process.env.DATABASE_URL;
  
  if (!databaseUrl) {
    console.error('❌ DATABASE_URL environment variable is required');
    process.exit(1);
  }

  const client = new Client({
    connectionString: databaseUrl,
    ssl: databaseUrl.includes('localhost') ? false : {
      rejectUnauthorized: false
    }
  });

  try {
    console.log('🔌 Connecting to database...');
    await client.connect();
    console.log('✅ Connected');

    // Read migration file
    const migrationPath = path.join(__dirname, 'migrations', '001_add_photo_columns.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');

    console.log('📝 Running migration: 001_add_photo_columns.sql');
    await client.query(migrationSQL);
    console.log('✅ Migration completed successfully');

    // Verify columns were added
    const result = await client.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'defect' 
        AND column_name IN ('photo_near', 'photo_far')
      ORDER BY column_name
    `);

    console.log('\n📋 Verification:');
    if (result.rows.length === 2) {
      result.rows.forEach(row => {
        console.log(`   ✓ ${row.column_name} (${row.data_type})`);
      });
    } else {
      console.warn('⚠️  Warning: Expected 2 columns, found', result.rows.length);
    }

  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    process.exit(1);
  } finally {
    await client.end();
    console.log('\n✅ Done');
  }
}

migrate();

