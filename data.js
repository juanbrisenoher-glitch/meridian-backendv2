const express = require('express');
const router = express.Router();
const db = require('../db');

// ── Providers ──────────────────────────────────────────
router.get('/providers', (req, res) => {
  const { search, specialty, plan } = req.query;
  let query = 'SELECT * FROM providers WHERE 1=1';
  const params = [];

  if (search) {
    query += ' AND (lower(name) LIKE ? OR lower(clinic_name) LIKE ? OR lower(specialty) LIKE ?)';
    params.push(`%${search.toLowerCase()}%`, `%${search.toLowerCase()}%`, `%${search.toLowerCase()}%`);
  }
  if (specialty) {
    query += ' AND lower(specialty) LIKE ?';
    params.push(`%${specialty.toLowerCase()}%`);
  }
  if (plan) {
    query += ' AND lower(plans_accepted) LIKE ?';
    params.push(`%${plan.toLowerCase()}%`);
  }

  const providers = db.prepare(query).all(...params);
  res.json({ success: true, data: providers, count: providers.length });
});

router.post('/providers', (req, res) => {
  const { name, specialty, npi, clinic_name, address, city, state, zip, phone, accepting_new_patients, languages, plans_accepted } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });

  const result = db.prepare(`
    INSERT INTO providers (name, specialty, npi, clinic_name, address, city, state, zip, phone, accepting_new_patients, languages, plans_accepted)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(name, specialty, npi, clinic_name, address, city || 'El Paso', state || 'TX', zip, phone, accepting_new_patients ?? 1, languages, plans_accepted);

  res.json({ success: true, id: result.lastInsertRowid });
});

router.delete('/providers/:id', (req, res) => {
  db.prepare('DELETE FROM providers WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ── Medications ────────────────────────────────────────
router.get('/medications', (req, res) => {
  const { search, drug_class } = req.query;
  let query = 'SELECT * FROM medications WHERE 1=1';
  const params = [];

  if (search) {
    query += ' AND (lower(name) LIKE ? OR lower(generic_name) LIKE ? OR lower(brand_name) LIKE ? OR lower(what_it_treats) LIKE ?)';
    const s = `%${search.toLowerCase()}%`;
    params.push(s, s, s, s);
  }
  if (drug_class) {
    query += ' AND lower(drug_class) LIKE ?';
    params.push(`%${drug_class.toLowerCase()}%`);
  }

  const meds = db.prepare(query).all(...params);
  res.json({ success: true, data: meds, count: meds.length });
});

router.post('/medications', (req, res) => {
  const { name, generic_name, brand_name, drug_class, what_it_treats, common_side_effects, tier_typical, requires_prior_auth, avg_monthly_cost_retail, avg_monthly_cost_medicare, notes } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });

  const result = db.prepare(`
    INSERT INTO medications (name, generic_name, brand_name, drug_class, what_it_treats, common_side_effects, tier_typical, requires_prior_auth, avg_monthly_cost_retail, avg_monthly_cost_medicare, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(name, generic_name, brand_name, drug_class, what_it_treats, common_side_effects, tier_typical, requires_prior_auth ?? 0, avg_monthly_cost_retail, avg_monthly_cost_medicare, notes);

  res.json({ success: true, id: result.lastInsertRowid });
});

router.delete('/medications/:id', (req, res) => {
  db.prepare('DELETE FROM medications WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ── Plans ──────────────────────────────────────────────
router.get('/plans', (req, res) => {
  const { carrier, plan_type } = req.query;
  let query = 'SELECT * FROM plans WHERE 1=1';
  const params = [];

  if (carrier) { query += ' AND lower(carrier) LIKE ?'; params.push(`%${carrier.toLowerCase()}%`); }
  if (plan_type) { query += ' AND lower(plan_type) LIKE ?'; params.push(`%${plan_type.toLowerCase()}%`); }

  const plans = db.prepare(query).all(...params);
  res.json({ success: true, data: plans, count: plans.length });
});

router.post('/plans', (req, res) => {
  const { carrier, plan_name, plan_type, premium, moop, drug_deductible, dental_benefit, vision_benefit, hearing_benefit, otc_allowance, food_allowance, transportation, service_area, star_rating, notes } = req.body;
  if (!carrier || !plan_name) return res.status(400).json({ error: 'carrier and plan_name are required' });

  const result = db.prepare(`
    INSERT INTO plans (carrier, plan_name, plan_type, premium, moop, drug_deductible, dental_benefit, vision_benefit, hearing_benefit, otc_allowance, food_allowance, transportation, service_area, star_rating, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(carrier, plan_name, plan_type, premium ?? 0, moop, drug_deductible ?? 0, dental_benefit, vision_benefit, hearing_benefit, otc_allowance, food_allowance, transportation, service_area, star_rating, notes);

  res.json({ success: true, id: result.lastInsertRowid });
});

router.delete('/plans/:id', (req, res) => {
  db.prepare('DELETE FROM plans WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ── Devices ────────────────────────────────────────────
router.get('/devices', (req, res) => {
  const { search } = req.query;
  let query = 'SELECT * FROM devices WHERE 1=1';
  const params = [];
  if (search) {
    query += ' AND (lower(name) LIKE ? OR lower(category) LIKE ? OR lower(what_it_does) LIKE ?)';
    const s = `%${search.toLowerCase()}%`;
    params.push(s, s, s);
  }
  res.json({ success: true, data: db.prepare(query).all(...params) });
});

router.post('/devices', (req, res) => {
  const { name, category, what_it_does, who_needs_it, covered_by_medicare, coverage_notes, avg_cost, brands } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });
  const result = db.prepare(`
    INSERT INTO devices (name, category, what_it_does, who_needs_it, covered_by_medicare, coverage_notes, avg_cost, brands)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(name, category, what_it_does, who_needs_it, covered_by_medicare ?? 1, coverage_notes, avg_cost, brands);
  res.json({ success: true, id: result.lastInsertRowid });
});

// ── Procedures ─────────────────────────────────────────
router.get('/procedures', (req, res) => {
  const { search } = req.query;
  let query = 'SELECT * FROM procedures WHERE 1=1';
  const params = [];
  if (search) {
    query += ' AND (lower(name) LIKE ? OR lower(category) LIKE ? OR lower(description) LIKE ?)';
    const s = `%${search.toLowerCase()}%`;
    params.push(s, s, s);
  }
  res.json({ success: true, data: db.prepare(query).all(...params) });
});

router.post('/procedures', (req, res) => {
  const { name, category, description, why_needed, recovery_time, covered_by_medicare, coverage_notes, avg_cost_without_insurance, typical_copay_medicare } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });
  const result = db.prepare(`
    INSERT INTO procedures (name, category, description, why_needed, recovery_time, covered_by_medicare, coverage_notes, avg_cost_without_insurance, typical_copay_medicare)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(name, category, description, why_needed, recovery_time, covered_by_medicare ?? 1, coverage_notes, avg_cost_without_insurance, typical_copay_medicare);
  res.json({ success: true, id: result.lastInsertRowid });
});

// ── Services ───────────────────────────────────────────
router.get('/services', (req, res) => {
  const { search, type } = req.query;
  let query = 'SELECT * FROM services WHERE 1=1';
  const params = [];
  if (search) {
    query += ' AND (lower(name) LIKE ? OR lower(description) LIKE ?)';
    params.push(`%${search.toLowerCase()}%`, `%${search.toLowerCase()}%`);
  }
  if (type) { query += ' AND lower(type) LIKE ?'; params.push(`%${type.toLowerCase()}%`); }
  res.json({ success: true, data: db.prepare(query).all(...params) });
});

router.post('/services', (req, res) => {
  const { name, type, description, address, city, state, zip, phone, website, notes } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });
  const result = db.prepare(`
    INSERT INTO services (name, type, description, address, city, state, zip, phone, website, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(name, type, description, address, city || 'El Paso', state || 'TX', zip, phone, website, notes);
  res.json({ success: true, id: result.lastInsertRowid });
});

// ── Stats (dashboard) ──────────────────────────────────
router.get('/stats', (req, res) => {
  res.json({
    success: true,
    data: {
      providers:  db.prepare('SELECT COUNT(*) as count FROM providers').get().count,
      medications: db.prepare('SELECT COUNT(*) as count FROM medications').get().count,
      plans:      db.prepare('SELECT COUNT(*) as count FROM plans').get().count,
      devices:    db.prepare('SELECT COUNT(*) as count FROM devices').get().count,
      procedures: db.prepare('SELECT COUNT(*) as count FROM procedures').get().count,
      services:   db.prepare('SELECT COUNT(*) as count FROM services').get().count,
      users:      db.prepare('SELECT COUNT(*) as count FROM users').get().count,
    }
  });
});

module.exports = router;
