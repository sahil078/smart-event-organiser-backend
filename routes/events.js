const express = require('express');
const router = express.Router();
const { adminSupabase } = require('../lib/supabase');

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
      .select('*, event_collaborators(user:users(id,email))')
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

module.exports = router;