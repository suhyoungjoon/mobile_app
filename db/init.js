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
      VALUES 
        (1, '힐스테이트 강남', '서울시 강남구 테헤란로 123'),
        (2, '래미안 서초', '서울시 서초구 서초대로 456')
    `);
    console.log('   ✓ 2개 단지 추가');
    
    // Households
    await client.query(`
      INSERT INTO household (id, complex_id, dong, ho, resident_name, phone)
      VALUES 
        (1, 1, '101', '1001', '홍길동', '010-1234-5678'),
        (2, 1, '101', '1002', '김철수', '010-2345-6789'),
        (3, 1, '102', '2001', '이영희', '010-3456-7890'),
        (4, 2, '201', '3001', '박민수', '010-4567-8901')
    `);
    console.log('   ✓ 4개 세대 추가');
    
    // Access tokens (valid for 90 days)
    await client.query(`
      INSERT INTO access_token (household_id, purpose, token, starts_at, ends_at, status)
      VALUES 
        (1, 'precheck', 'test-token-123', NOW(), NOW() + INTERVAL '90 days', 'active'),
        (2, 'precheck', 'token-kim-456', NOW(), NOW() + INTERVAL '90 days', 'active'),
        (3, 'postcheck', 'token-lee-789', NOW(), NOW() + INTERVAL '90 days', 'active'),
        (4, 'precheck', 'token-park-012', NOW() - INTERVAL '100 days', NOW() - INTERVAL '10 days', 'expired')
    `);
    console.log('   ✓ 4개 토큰 추가 (3개 활성, 1개 만료)');
    
    // Cases
    await client.query(`
      INSERT INTO case_header (id, household_id, type, created_at)
      VALUES 
        ('CASE-25001', 1, '하자접수', NOW() - INTERVAL '5 days'),
        ('CASE-25002', 1, '추가접수', NOW() - INTERVAL '2 days'),
        ('CASE-25003', 2, '하자접수', NOW() - INTERVAL '1 day')
    `);
    console.log('   ✓ 3개 케이스 추가');
    
    // Defects with photos
    await client.query(`
      INSERT INTO defect (id, case_id, location, trade, content, memo, photo_near, photo_far, created_at)
      VALUES 
        ('DEF-001', 'CASE-25001', '거실', '도배', '벽지 들뜸 현상 발견', '창문 근처 심함', 'sample-near-1.jpg', 'sample-far-1.jpg', NOW() - INTERVAL '5 days'),
        ('DEF-002', 'CASE-25001', '주방', '타일', '타일 파손 및 들뜸', '', 'sample-near-2.jpg', 'sample-far-2.jpg', NOW() - INTERVAL '5 days'),
        ('DEF-003', 'CASE-25001', '욕실', '방수', '누수 흔적 확인됨', '천장 곰팡이 발생', 'sample-near-3.jpg', NULL, NOW() - INTERVAL '4 days'),
        ('DEF-004', 'CASE-25002', '베란다', '창호', '창문 틈새로 바람 유입', '', NULL, 'sample-far-4.jpg', NOW() - INTERVAL '2 days'),
        ('DEF-005', 'CASE-25003', '안방', '마루', '마루 들뜸 및 삐걱거림', '문 앞쪽', 'sample-near-5.jpg', 'sample-far-5.jpg', NOW() - INTERVAL '1 day')
    `);
    console.log('   ✓ 5개 하자 추가 (사진 포함)');
    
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

    // Data summary
    const stats = await client.query(`
      SELECT 
        (SELECT COUNT(*) FROM complex) as complexes,
        (SELECT COUNT(*) FROM household) as households,
        (SELECT COUNT(*) FROM access_token WHERE status = 'active') as active_tokens,
        (SELECT COUNT(*) FROM case_header) as cases,
        (SELECT COUNT(*) FROM defect) as defects,
        (SELECT COUNT(*) FROM defect WHERE photo_near IS NOT NULL) as defects_with_near_photo,
        (SELECT COUNT(*) FROM defect WHERE photo_far IS NOT NULL) as defects_with_far_photo
    `);

    console.log('\n📊 Data Summary:');
    const s = stats.rows[0];
    console.log(`   • 단지: ${s.complexes}개`);
    console.log(`   • 세대: ${s.households}개`);
    console.log(`   • 활성 토큰: ${s.active_tokens}개`);
    console.log(`   • 케이스: ${s.cases}개`);
    console.log(`   • 하자: ${s.defects}개`);
    console.log(`   • 근접사진 있는 하자: ${s.defects_with_near_photo}개`);
    console.log(`   • 전체사진 있는 하자: ${s.defects_with_far_photo}개`);

    console.log('\n🔑 테스트 계정:');
    console.log('   토큰: test-token-123');
    console.log('   세대: 101동 1001호 (홍길동)');
    console.log('   케이스: 2개 (하자 4개 포함)');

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

