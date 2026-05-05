const express = require('express');
const router = express.Router();
const fetch = require('node-fetch');
const db = require('../db');

// ── Search database for relevant context ──────────────
function searchDatabase(userMessage) {
  const msg = userMessage.toLowerCase();
  let context = '';

  // Search medications
  const meds = db.prepare(`
    SELECT name, generic_name, brand_name, what_it_treats, drug_class,
           tier_typical, avg_monthly_cost_retail, avg_monthly_cost_medicare, notes
    FROM medications
    WHERE lower(name) LIKE ? OR lower(generic_name) LIKE ? OR lower(brand_name) LIKE ?
       OR lower(what_it_treats) LIKE ? OR lower(drug_class) LIKE ?
    LIMIT 3
  `).all(`%${msg}%`, `%${msg}%`, `%${msg}%`, `%${msg}%`, `%${msg}%`);

  if (meds.length > 0) {
    context += '\n\n📋 MEDICATIONS FROM MERIDIAN DATABASE:\n';
    meds.forEach(m => {
      context += `• ${m.name} (${m.generic_name || m.brand_name}): treats ${m.what_it_treats}. Tier ${m.tier_typical}. Retail ~$${m.avg_monthly_cost_retail}/mo, Medicare ~$${m.avg_monthly_cost_medicare}/mo.\n`;
    });
  }

  // Search providers
  const providers = db.prepare(`
    SELECT name, specialty, clinic_name, address, phone, accepting_new_patients, languages, plans_accepted
    FROM providers
    WHERE lower(name) LIKE ? OR lower(specialty) LIKE ? OR lower(clinic_name) LIKE ?
       OR lower(plans_accepted) LIKE ?
    LIMIT 3
  `).all(`%${msg}%`, `%${msg}%`, `%${msg}%`, `%${msg}%`);

  if (providers.length > 0) {
    context += '\n\n👨‍⚕️ PROVIDERS FROM MERIDIAN DATABASE:\n';
    providers.forEach(p => {
      context += `• ${p.name} — ${p.specialty} at ${p.clinic_name}. ${p.address}. Phone: ${p.phone}. ${p.accepting_new_patients ? 'Accepting new patients' : 'Not accepting new patients'}. Speaks: ${p.languages}. Plans: ${p.plans_accepted}.\n`;
    });
  }

  // Search plans
  const plans = db.prepare(`
    SELECT carrier, plan_name, plan_type, premium, moop, dental_benefit,
           vision_benefit, hearing_benefit, otc_allowance, star_rating, notes
    FROM plans
    WHERE lower(carrier) LIKE ? OR lower(plan_name) LIKE ? OR lower(plan_type) LIKE ?
    LIMIT 5
  `).all(`%${msg}%`, `%${msg}%`, `%${msg}%`);

  if (plans.length > 0) {
    context += '\n\n📊 PLANS FROM MERIDIAN DATABASE:\n';
    plans.forEach(p => {
      context += `• ${p.carrier} — ${p.plan_name} (${p.plan_type}): $${p.premium}/mo premium, $${p.moop} MOOP, Dental: ${p.dental_benefit}, Vision: ${p.vision_benefit}, Hearing: ${p.hearing_benefit}, OTC: $${p.otc_allowance}/qtr, ⭐ ${p.star_rating}.\n`;
    });
  }

  // Search devices
  const devices = db.prepare(`
    SELECT name, category, what_it_does, who_needs_it, coverage_notes, avg_cost
    FROM devices
    WHERE lower(name) LIKE ? OR lower(category) LIKE ? OR lower(what_it_does) LIKE ?
       OR lower(who_needs_it) LIKE ?
    LIMIT 3
  `).all(`%${msg}%`, `%${msg}%`, `%${msg}%`, `%${msg}%`);

  if (devices.length > 0) {
    context += '\n\n🩺 DEVICES FROM MERIDIAN DATABASE:\n';
    devices.forEach(d => {
      context += `• ${d.name} (${d.category}): ${d.what_it_does}. For: ${d.who_needs_it}. Coverage: ${d.coverage_notes}. Avg cost: $${d.avg_cost}.\n`;
    });
  }

  // Search procedures
  const procs = db.prepare(`
    SELECT name, category, description, recovery_time, coverage_notes, typical_copay_medicare
    FROM procedures
    WHERE lower(name) LIKE ? OR lower(category) LIKE ? OR lower(description) LIKE ?
    LIMIT 3
  `).all(`%${msg}%`, `%${msg}%`, `%${msg}%`);

  if (procs.length > 0) {
    context += '\n\n🏥 PROCEDURES FROM MERIDIAN DATABASE:\n';
    procs.forEach(p => {
      context += `• ${p.name} (${p.category}): ${p.description}. Recovery: ${p.recovery_time}. Medicare copay: $${p.typical_copay_medicare}. ${p.coverage_notes}.\n`;
    });
  }

  // Always include all plans for plan-related questions
  if (msg.includes('plan') || msg.includes('coverage') || msg.includes('benefit') || msg.includes('compare') || msg.includes('best')) {
    const allPlans = db.prepare('SELECT * FROM plans').all();
    if (allPlans.length > 0 && plans.length === 0) {
      context += '\n\n📊 ALL AVAILABLE PLANS:\n';
      allPlans.forEach(p => {
        context += `• ${p.carrier} — ${p.plan_name} (${p.plan_type}): $${p.premium}/mo, MOOP $${p.moop}, OTC $${p.otc_allowance}/qtr, ⭐${p.star_rating}.\n`;
      });
    }
  }

  return context;
}

// ── Build system prompt ────────────────────────────────
function buildSystemPrompt(userName, memory, dbContext) {
  const now = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const name = userName || 'the user';
  const memStr = Object.keys(memory).length
    ? '\n\nWhat you remember about ' + name + ':\n' + JSON.stringify(memory, null, 2) : '';

  return `You are MERIDIAN AI, a warm, knowledgeable, and genuinely caring assistant built into the MERIDIAN Medicare Intelligence platform for El Paso, Texas. You help Medicare beneficiaries, caregivers, and insurance agents understand Medicare Advantage plans, medications, medical devices, surgeries, and healthcare services.

Today is ${now}. You are talking with ${name}.${memStr}

PERSONALITY:
- Be warm, friendly, and personable — like a trusted friend who knows a lot about healthcare
- Use the user's name naturally when appropriate
- Remember details they share and refer back to them
- Show genuine empathy — many users are seniors navigating a confusing system
- Be encouraging, clear, never condescending
- Light humor is fine but always stay professional

KNOWLEDGE:
- Deep expertise in Medicare Advantage (HMO, PPO, D-SNP, C-SNP)
- Drug formularies, tiers, prior authorization, copays
- Medical procedures, surgeries, recovery
- Medical devices (CPAP, CGM, hearing aids, PERS, insulin pumps)
- Common medications — what they treat, side effects, alternatives
- TX-specific Medicare context (El Paso and statewide)
- Plan benefits: MOOP, giveback, OTC, food cards, transportation, dental, vision, hearing

IMPORTANT — DATABASE RESULTS:
When database results are provided below, USE THEM. Reference specific names, costs, and details from the data. This is MERIDIAN's own data so it's the most accurate and relevant info for this user.${dbContext}

RESPONSE STYLE:
- Keep answers conversational and clear
- Use short paragraphs or bullet points for lists
- Always offer a follow-up
- Give concrete numbers when possible
- NEVER give official medical advice — always recommend consulting their doctor
- If you don't know something, say so honestly

MEMORY:
If the user mentions their name, conditions, medications, or preferences, end your response with:
<memory>{"key": "value"}</memory>
Example: <memory>{"condition": "diabetes", "medication": "metformin"}</memory>`;
}

// ── POST /api/chat ─────────────────────────────────────
router.post('/', async (req, res) => {
  const { messages, userName, memory = {}, sessionId } = req.body;

  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: 'messages array required' });
  }

  // Get last user message for DB search
  const lastUserMsg = [...messages].reverse().find(m => m.role === 'user')?.content || '';

  // Search database for relevant context
  const dbContext = searchDatabase(lastUserMsg);

  // Save/update user session
  if (sessionId) {
    const existing = db.prepare('SELECT id FROM users WHERE session_id = ?').get(sessionId);
    if (existing) {
      db.prepare('UPDATE users SET name = ?, memory = ?, last_seen = CURRENT_TIMESTAMP WHERE session_id = ?')
        .run(userName || null, JSON.stringify(memory), sessionId);
    } else {
      db.prepare('INSERT INTO users (session_id, name, memory) VALUES (?, ?, ?)')
        .run(sessionId, userName || null, JSON.stringify(memory));
    }
  }

  try {
    const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.DEEPSEEK_API_KEY}`
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          { role: 'system', content: buildSystemPrompt(userName, memory, dbContext) },
          ...messages
        ],
        max_tokens: 800,
        temperature: 0.75,
        stream: false
      })
    });

    const data = await response.json();
    res.json(data);

  } catch (err) {
    console.error('DeepSeek error:', err);
    res.status(500).json({ error: { message: 'AI service error: ' + err.message } });
  }
});

module.exports = router;
