const express = require('express');
const router = express.Router();
const { adminSupabase } = require('../lib/supabase');

// Add helper to extract userId (optional auth)
function getUserId(req) {
  try {
    const raw = req.headers.authorization?.replace('Bearer ', '');
    if (!raw) return null;
    const decoded = Buffer.from(raw, 'base64').toString('ascii');
    const [userId] = decoded.split(':');
    return userId || null;
  } catch {
    return null;
  }
}

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// All endpoints are now public

// PUBLIC: list all events
router.get('/', async (_req, res) => {
  try {
    const { data, error } = await adminSupabase
      .from('events')
      .select('*, event_collaborators(user:users(id,email))')
      .order('created_at', { ascending: false });
    
    if (error) {
      console.error('[EVENTS] list error:', error);
      return res.status(500).json({ error: 'Failed to fetch events' });
    }
    
    res.json(data || []);
  } catch (e) {
    console.error('[EVENTS] list error:', e);
    res.status(500).json({ error: 'Failed to fetch events' });
  }
});

// PUBLIC: get single event
router.get('/:id', async (req, res) => {
  try {
    const { data: event, error } = await adminSupabase
      .from('events')
      .select(`
        *,
        event_collaborators ( user:users ( id, email ) ),
        event_invitations ( id, email, status, created_at, accepted_at, invited_by )
      `)
      .eq('id', req.params.id)
      .single();
    
    if (error) {
      console.error('[EVENTS] get single error:', error);
      return res.status(500).json({ error: 'Failed to fetch event' });
    }
    
    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }
    
    res.json(event);
  } catch (e) {
    console.error('[EVENTS] get single error:', e);
    res.status(500).json({ error: 'Failed to fetch event' });
  }
});

// PUBLIC: create event
router.post('/', async (req, res) => {
  try {
    const { title, date, description, location, status = 'draft' } = req.body;
    
    // Validate required fields
    if (!title || !date || !location) {
      return res.status(400).json({ error: 'Title, date, and location are required' });
    }

    const insertRow = {
      title,
      date,
      description: description || '',
      location,
      status,
      user_id: null // Since it's public, user_id can be null
    };

    const { data: event, error } = await adminSupabase
      .from('events')
      .insert([insertRow])
      .select()
      .single();

    if (error) {
      console.error('[EVENTS] create error:', error);
      return res.status(500).json({ error: 'Failed to create event' });
    }

    res.status(201).json(event);
  } catch (e) {
    console.error('[EVENTS] create error:', e);
    res.status(500).json({ error: 'Failed to create event' });
  }
});

// PUBLIC: update event
router.put('/:id', async (req, res) => {
  try {
    const { title, date, description, location, status } = req.body;
    
    const updateData = {
      updated_at: new Date().toISOString()
    };

    // Only include fields that are provided
    if (title !== undefined) updateData.title = title;
    if (date !== undefined) updateData.date = date;
    if (description !== undefined) updateData.description = description;
    if (location !== undefined) updateData.location = location;
    if (status !== undefined) updateData.status = status;

    const { data: event, error } = await adminSupabase
      .from('events')
      .update(updateData)
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) {
      console.error('[EVENTS] update error:', error);
      return res.status(500).json({ error: 'Failed to update event' });
    }

    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }

    res.json(event);
  } catch (e) {
    console.error('[EVENTS] update error:', e);
    res.status(500).json({ error: 'Failed to update event' });
  }
});

// PUBLIC: add collaborator
router.post('/:id/collaborators', async (req, res) => {
  try {
    const { email } = req.body;
    
    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    // Check if user exists
    const { data: collaborator, error: uErr } = await adminSupabase
      .from('users')
      .select('id,email')
      .eq('email', email)
      .single();

    if (uErr || !collaborator) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Add collaborator
    const { data: collab, error } = await adminSupabase
      .from('event_collaborators')
      .insert([{ 
        event_id: req.params.id, 
        user_id: collaborator.id 
      }])
      .select('*, user:users(id,email)')
      .single();

    if (error) {
      console.error('[EVENTS] collaborator add error:', error);
      return res.status(500).json({ error: 'Failed to add collaborator' });
    }

    res.status(201).json(collab);
  } catch (e) {
    console.error('[EVENTS] collaborator add error:', e);
    res.status(500).json({ error: 'Failed to add collaborator' });
  }
});

// NEW: list invitations for an event
router.get('/:id/invitations', async (req, res) => {
  try {
    const { data, error } = await adminSupabase
      .from('event_invitations')
      .select('*')
      .eq('event_id', req.params.id)
      .order('created_at', { ascending: false });
    if (error) return res.status(500).json({ error: 'Failed to fetch invitations' });
    res.json(data || []);
  } catch (e) {
    console.error('[INVITES] list error:', e);
    res.status(500).json({ error: 'Failed to fetch invitations' });
  }
});

// NEW: create invitation
router.post('/:id/invitations', async (req, res) => {
  try {
    const userId = getUserId(req); // optional (can enforce later)
    const { email } = req.body || {};
    if (!isValidEmail(email)) {
      return res.status(422).json({ error: 'Invalid email' });
    }

    // Check duplicate collaborator
    const { data: existingCollab } = await adminSupabase
      .from('event_collaborators')
      .select('id, user:users(email)')
      .eq('event_id', req.params.id);

    if (existingCollab?.some(c => c.user?.email === email)) {
      return res.status(409).json({ error: 'Already a collaborator' });
    }

    // Prevent duplicate pending invite
    const { data: dupPending } = await adminSupabase
      .from('event_invitations')
      .select('id')
      .eq('event_id', req.params.id)
      .eq('email', email)
      .eq('status', 'pending')
      .maybeSingle();

    if (dupPending) {
      return res.status(409).json({ error: 'Invitation already pending' });
    }

    const insertRow = {
      event_id: req.params.id,
      email,
      invited_by: userId,
      status: 'pending'
    };

    const { data: invite, error } = await adminSupabase
      .from('event_invitations')
      .insert([insertRow])
      .select()
      .single();

    if (error) {
      console.error('[INVITES] create error:', error);
      return res.status(500).json({ error: 'Failed to create invitation' });
    }

    console.log(`[EMAIL] Simulated invite: to=${email} event=${req.params.id}`);

    res.status(201).json(invite);
  } catch (e) {
    console.error('[INVITES] create error:', e);
    res.status(500).json({ error: 'Failed to create invitation' });
  }
});

// ACCEPT invitation (creates collaborator)
router.post('/:eventId/invitations/:inviteId/accept', async (req, res) => {
  try {
    const authedUser = getUserId(req);

    // Load invite
    const { data: invite, error: invErr } = await adminSupabase
      .from('event_invitations')
      .select('*')
      .eq('id', req.params.inviteId)
      .eq('event_id', req.params.eventId)
      .single();

    if (invErr || !invite) {
      return res.status(404).json({ error: 'Invitation not found' });
    }
    if (invite.status !== 'pending') {
      return res.status(409).json({ error: 'Invitation already processed' });
    }

    // Load user by auth or email
    let targetUserId = authedUser;
    if (!targetUserId) {
      // Try find user by invite email
      const { data: userRow } = await adminSupabase
        .from('users')
        .select('id')
        .eq('email', invite.email)
        .maybeSingle();
      targetUserId = userRow?.id || null;
    }

    if (!targetUserId) {
      return res.status(400).json({ error: 'User must log in first' });
    }

    // Ensure the email of invite matches authed user's email (safety)
    const { data: authUser } = await adminSupabase
      .from('users')
      .select('email')
      .eq('id', targetUserId)
      .single();

    if (!authUser || authUser.email.toLowerCase() !== invite.email.toLowerCase()) {
      return res.status(403).json({ error: 'Not allowed to accept this invite' });
    }

    // Insert collaborator (idempotent)
    const { error: collabErr } = await adminSupabase
      .from('event_collaborators')
      .insert([{ event_id: invite.event_id, user_id: targetUserId }]);

    if (collabErr && !/duplicate/i.test(collabErr.message)) {
      console.error('[INVITES] collab insert error:', collabErr);
      return res.status(500).json({ error: 'Failed to add collaborator' });
    }

    // Update invitation
    const { data: updated, error: updErr } = await adminSupabase
      .from('event_invitations')
      .update({
        status: 'accepted',
        accepted_at: new Date().toISOString()
      })
      .eq('id', invite.id)
      .select()
      .single();

    if (updErr) {
      return res.status(500).json({ error: 'Failed to update invitation' });
    }

    res.json({ invitation: updated });
  } catch (e) {
    console.error('[INVITES] accept error:', e);
    res.status(500).json({ error: 'Failed to accept invitation' });
  }
});

module.exports = router;