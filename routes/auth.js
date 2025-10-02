const express = require('express');
const router = express.Router();
const { supabase } = require('../lib/supabase');

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Simple token-based auth
router.post('/login', async (req, res) => {
  try {
    console.log('[AUTH] /login body:', req.body);
    const { email } = req.body || {};

    if (!isValidEmail(email)) {
      return res.status(422).json({ error: 'Invalid email' });
    }

    // Try find existing user
    const { data: existing, error: findErr } = await supabase
      .from('users')
      .select('*')
      .eq('email', email)
      .maybeSingle();

    let user = existing;

    if (!user) {
      const { data: created, error: createErr } = await supabase
        .from('users')
        .insert([{ email, last_login: new Date().toISOString() }])
        .select()
        .single();

      if (createErr) {
        console.error('[AUTH] create user error:', createErr);
        return res.status(500).json({ error: 'Failed to create user' });
      }
      user = created;
    } else {
      // Update last_login (ignore failure)
      await supabase
        .from('users')
        .update({ last_login: new Date().toISOString() })
        .eq('id', user.id);
    }

    const token = Buffer.from(`${user.id}:${email}`).toString('base64');
    res.json({ token, user });
  } catch (error) {
    console.error('[AUTH] /login unexpected error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/verify', async (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) return res.status(401).json({ error: 'No token provided' });

    const decoded = Buffer.from(token, 'base64').toString('ascii');
    const [userId] = decoded.split(':');

    const { data: user, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single();

    if (error || !user) return res.status(401).json({ error: 'Invalid token' });

    res.json({ user });
  } catch (error) {
    console.error('[AUTH] /verify error:', error);
    res.status(401).json({ error: 'Invalid token' });
  }
});

// Public list (no token needed now that RLS disabled)
router.get('/', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('events')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) return res.status(500).json({ error: error.message });
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: 'Server error' });
}
});

module.exports = router;