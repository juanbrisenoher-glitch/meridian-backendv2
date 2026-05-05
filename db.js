const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'meridian.db'));

// Enable WAL mode for better performance
db.pragma('journal_mode = WAL');

// ── Create all tables ──────────────────────────────────

db.exec(`
  -- Doctors / Providers
  CREATE TABLE IF NOT EXISTS providers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    specialty TEXT,
    npi TEXT UNIQUE,
    clinic_name TEXT,
    address TEXT,
    city TEXT DEFAULT 'El Paso',
    state TEXT DEFAULT 'TX',
    zip TEXT,
    phone TEXT,
    accepting_new_patients INTEGER DEFAULT 1,
    languages TEXT,
    plans_accepted TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- Medications
  CREATE TABLE IF NOT EXISTS medications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    generic_name TEXT,
    brand_name TEXT,
    drug_class TEXT,
    what_it_treats TEXT,
    common_side_effects TEXT,
    tier_typical INTEGER,
    requires_prior_auth INTEGER DEFAULT 0,
    avg_monthly_cost_retail REAL,
    avg_monthly_cost_medicare REAL,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- Medical Devices
  CREATE TABLE IF NOT EXISTS devices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT,
    what_it_does TEXT,
    who_needs_it TEXT,
    covered_by_medicare INTEGER DEFAULT 1,
    coverage_notes TEXT,
    avg_cost REAL,
    brands TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- Procedures / Surgeries
  CREATE TABLE IF NOT EXISTS procedures (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT,
    description TEXT,
    why_needed TEXT,
    recovery_time TEXT,
    covered_by_medicare INTEGER DEFAULT 1,
    coverage_notes TEXT,
    avg_cost_without_insurance REAL,
    typical_copay_medicare REAL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- Medicare Plans (your carriers)
  CREATE TABLE IF NOT EXISTS plans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    carrier TEXT NOT NULL,
    plan_name TEXT NOT NULL,
    plan_type TEXT,
    premium REAL DEFAULT 0,
    moop REAL,
    drug_deductible REAL DEFAULT 0,
    dental_benefit TEXT,
    vision_benefit TEXT,
    hearing_benefit TEXT,
    otc_allowance REAL,
    food_allowance REAL,
    transportation TEXT,
    service_area TEXT,
    star_rating REAL,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- Services (home health, DME suppliers, pharmacies, etc.)
  CREATE TABLE IF NOT EXISTS services (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT,
    description TEXT,
    address TEXT,
    city TEXT DEFAULT 'El Paso',
    state TEXT DEFAULT 'TX',
    zip TEXT,
    phone TEXT,
    website TEXT,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- Users (for personalization memory)
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT UNIQUE NOT NULL,
    name TEXT,
    memory TEXT DEFAULT '{}',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_seen DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- Chat history (optional, for future analytics)
  CREATE TABLE IF NOT EXISTS chat_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT,
    role TEXT,
    content TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// ── Seed some sample data if tables are empty ──────────

const providerCount = db.prepare('SELECT COUNT(*) as count FROM providers').get();
if (providerCount.count === 0) {
  const insertProvider = db.prepare(`
    INSERT INTO providers (name, specialty, clinic_name, address, phone, accepting_new_patients, languages, plans_accepted)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertProvider.run('Dr. Maria Garcia', 'Internal Medicine', 'El Paso Medical Group', '1234 Montana Ave, El Paso TX 79902', '(915) 555-0101', 1, 'English, Spanish', 'UnitedHealthcare, Humana, Wellcare');
  insertProvider.run('Dr. James Patel', 'Cardiology', 'West Texas Heart Center', '5678 Sunland Park Dr, El Paso TX 79912', '(915) 555-0202', 1, 'English', 'UnitedHealthcare, Humana, Alignment, Devoted');
  insertProvider.run('Dr. Ana Lopez', 'Endocrinology', 'El Paso Diabetes & Endocrine', '9012 Gateway Blvd, El Paso TX 79925', '(915) 555-0303', 1, 'English, Spanish', 'All plans');
}

const medCount = db.prepare('SELECT COUNT(*) as count FROM medications').get();
if (medCount.count === 0) {
  const insertMed = db.prepare(`
    INSERT INTO medications (name, generic_name, brand_name, drug_class, what_it_treats, common_side_effects, tier_typical, avg_monthly_cost_retail, avg_monthly_cost_medicare)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertMed.run('Eliquis', 'apixaban', 'Eliquis', 'Blood Thinner (Anticoagulant)', 'Blood clots, stroke prevention, AFib', 'Bruising, bleeding, nausea', 3, 520, 45);
  insertMed.run('Ozempic', 'semaglutide', 'Ozempic', 'GLP-1 Agonist', 'Type 2 diabetes, weight management', 'Nausea, vomiting, diarrhea', 3, 900, 60);
  insertMed.run('Metformin', 'metformin', 'Glucophage', 'Biguanide', 'Type 2 diabetes', 'Nausea, stomach upset', 1, 15, 5);
  insertMed.run('Lisinopril', 'lisinopril', 'Zestril', 'ACE Inhibitor', 'High blood pressure, heart failure', 'Dry cough, dizziness', 1, 20, 5);
  insertMed.run('Atorvastatin', 'atorvastatin', 'Lipitor', 'Statin', 'High cholesterol', 'Muscle aches, liver enzyme changes', 1, 25, 7);
}

const planCount = db.prepare('SELECT COUNT(*) as count FROM plans').get();
if (planCount.count === 0) {
  const insertPlan = db.prepare(`
    INSERT INTO plans (carrier, plan_name, plan_type, premium, moop, dental_benefit, vision_benefit, hearing_benefit, otc_allowance, star_rating)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertPlan.run('UnitedHealthcare', 'AARP Medicare Advantage Choice', 'HMO', 0, 4900, '$2,000 annual dental', '$200 eyewear', '$500 hearing aids', 75, 4.0);
  insertPlan.run('Humana', 'Gold Plus H0028', 'HMO', 0, 5900, '$1,000 annual dental', '$150 eyewear', '$500 hearing aids', 50, 4.0);
  insertPlan.run('Alignment Health', 'Alignment Advantage', 'HMO', 0, 3400, '$2,500 annual dental', '$300 eyewear', '$2,000 hearing aids', 100, 4.5);
  insertPlan.run('Devoted Health', 'Devoted Select', 'HMO', 0, 4000, '$1,500 annual dental', '$200 eyewear', '$1,000 hearing aids', 75, 4.5);
  insertPlan.run('Wellcare', 'Wellcare Value Script', 'HMO', 0, 5900, '$500 annual dental', '$100 eyewear', '$0', 25, 3.5);
}

console.log('✅ Database ready — all tables created and seeded');

module.exports = db;
