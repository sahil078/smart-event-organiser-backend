const request = require('supertest');
const app = require('../index');

describe('Event API Tests', () => {
  let authToken;
  let eventId;

  beforeAll(async () => {
    // Setup test user and get token
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'test@example.com' });
    
    authToken = res.body.token;
  });

  test('Create event', async () => {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Test Event',
        date: '2024-12-31T20:00:00Z',
        description: 'Test description',
        location: 'Test Location'
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.title).toBe('Test Event');
    eventId = res.body.id;
  });

  test('Get events', async () => {
    const res = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test('AI description generation', async () => {
    const res = await request(app)
      .post('/api/ai/generate-description')
      .send({
        eventTitle: 'Tech Conference 2024',
        eventType: 'conference',
        audience: 'developers and tech enthusiasts'
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.description).toBeDefined();
  });
});