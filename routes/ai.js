const express = require('express');
const router = express.Router();
const OpenAI = require('openai');
const supabase = require('../lib/supabase');

if (!process.env.OPENAI_API_KEY) {
  console.warn('[AI] OPENAI_API_KEY missing. AI endpoints will return 503.');
}

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// Generate event description
router.post('/generate-description', async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return res.status(503).json({ error: 'AI not configured' });
    }

    const { eventTitle, eventType = 'general', audience = 'general audience', tone = 'professional' } = req.body || {};

    if (!eventTitle || typeof eventTitle !== 'string') {
      return res.status(400).json({ error: 'eventTitle is required' });
    }

    const completion = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo', // updated model
      messages: [
        {
          role: 'system',
          content: 'You are an expert event planner. Create concise, engaging event descriptions.'
        },
        {
          role: 'user',
          content: `Title: ${eventTitle}\nType: ${eventType}\nAudience: ${audience}\nTone: ${tone}\nGenerate a compelling description (max ~120 words).`
        }
    ],
      temperature: 0.7
    });

    const description = completion.choices?.[0]?.message?.content?.trim();
    if (!description) {
      return res.status(502).json({ error: 'Empty AI response' });
    }
    res.json({ description });
  } catch (error) {
    console.error('[AI] generate-description error:',
      error.status || error.response?.status,
      error.response?.data || error.message
    );
    res.status(500).json({ error: 'Failed to generate description' });
  }
});

// Enhance existing description
router.post('/enhance-description', async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return res.status(503).json({ error: 'AI not configured' });
    }
    const { currentDescription, improvements = 'make it more engaging and clear' } = req.body || {};
    if (!currentDescription) {
      return res.status(400).json({ error: 'currentDescription is required' });
    }

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: 'You are a professional copywriter improving event descriptions while keeping factual accuracy.' },
        { role: 'user', content: `Improve this:\n${currentDescription}\nInstructions: ${improvements}\nReturn only the improved text.` }
      ],
      max_tokens: 260,
      temperature: 0.6
    });

    const enhancedDescription = completion.choices?.[0]?.message?.content?.trim();
    if (!enhancedDescription) {
      return res.status(502).json({ error: 'Empty AI response' });
    }
    res.json({ enhancedDescription });
  } catch (error) {
    console.error('[AI] enhance-description error:',
      error.status || error.response?.status,
      error.response?.data || error.message
    );
    res.status(500).json({ error: 'Failed to enhance description' });
  }
});

module.exports = router;