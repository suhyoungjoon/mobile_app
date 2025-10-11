// Simple ALTER TABLE script - adds photo columns to defect table
const { Client } = require('pg');

async function alterDefectTable() {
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
    console.log('✅ Connected\n');

    // Check current columns
    console.log('📋 Current defect table columns:');
    const beforeColumns = await client.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'defect' 
      ORDER BY ordinal_position
    `);
    beforeColumns.rows.forEach(row => {
      console.log(`   • ${row.column_name} (${row.data_type})`);
    });

    // Add columns
    console.log('\n🔧 Adding photo_near and photo_far columns...');
    await client.query(`
      ALTER TABLE defect 
      ADD COLUMN IF NOT EXISTS photo_near TEXT,
      ADD COLUMN IF NOT EXISTS photo_far TEXT
    `);
    console.log('✅ Columns added\n');

    // Verify
    console.log('📋 Updated defect table columns:');
    const afterColumns = await client.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'defect' 
      ORDER BY ordinal_position
    `);
    afterColumns.rows.forEach(row => {
      const isNew = ['photo_near', 'photo_far'].includes(row.column_name);
      const marker = isNew ? '✨ NEW' : '';
      console.log(`   • ${row.column_name} (${row.data_type}) ${marker}`);
    });

    // Check existing data
    const dataCount = await client.query(`
      SELECT COUNT(*) as total FROM defect
    `);
    console.log(`\n📊 Existing data preserved: ${dataCount.rows[0].total} defects`);

  } catch (error) {
    console.error('❌ ALTER failed:', error.message);
    console.error(error);
    process.exit(1);
  } finally {
    await client.end();
    console.log('\n✅ Done! You can now save defects with photos.');
  }
}

alterDefectTable();

