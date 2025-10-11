// Database initialization script
const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

async function initDatabase() {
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

    // Drop all tables (CASCADE to handle foreign keys)
    console.log('\n🗑️  Dropping existing tables...');
    await client.query(`
      DROP TABLE IF EXISTS report CASCADE;
      DROP TABLE IF EXISTS photo CASCADE;
      DROP TABLE IF EXISTS defect CASCADE;
      DROP TABLE IF EXISTS case_header CASCADE;
      DROP TABLE IF EXISTS access_token CASCADE;
      DROP TABLE IF EXISTS household CASCADE;
      DROP TABLE IF EXISTS complex CASCADE;
    `);
    console.log('✅ Tables dropped');

    // Read and execute schema
    console.log('\n📝 Creating tables from schema.sql...');
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schemaSQL = fs.readFileSync(schemaPath, 'utf8');
    await client.query(schemaSQL);
    console.log('✅ Tables created');

    // Insert sample data
    console.log('\n📊 Inserting sample data...');
    
    // Complex
    await client.query(`
      INSERT INTO complex (id, name, address) 
      VALUES (1, '테스트 아파트', '서울시 강남구')
    `);
    
    // Household
    await client.query(`
      INSERT INTO household (id, complex_id, dong, ho, resident_name, phone)
      VALUES (1, 1, '101', '1001', '홍길동', '010-1234-5678')
    `);
    
    // Access token (valid for 30 days)
    await client.query(`
      INSERT INTO access_token (household_id, purpose, token, starts_at, ends_at, status)
      VALUES (
        1, 
        'precheck', 
        'test-token-123', 
        NOW(), 
        NOW() + INTERVAL '30 days',
        'active'
      )
    `);
    
    console.log('✅ Sample data inserted');

    // Verify
    console.log('\n🔍 Verification:');
    const tables = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name
    `);
    
    console.log('📋 Tables created:');
    tables.rows.forEach(row => {
      console.log(`   ✓ ${row.table_name}`);
    });

    // Check defect table columns
    const defectColumns = await client.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'defect' 
      ORDER BY ordinal_position
    `);
    
    console.log('\n📋 Defect table columns:');
    defectColumns.rows.forEach(row => {
      console.log(`   ✓ ${row.column_name} (${row.data_type})`);
    });

  } catch (error) {
    console.error('❌ Initialization failed:', error.message);
    console.error(error);
    process.exit(1);
  } finally {
    await client.end();
    console.log('\n✅ Database initialization complete!');
  }
}

initDatabase();

