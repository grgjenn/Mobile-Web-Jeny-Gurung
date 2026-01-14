# Knowledge Hub (Demo)

## Stack
- Frontend: HTML + CSS + JavaScript (mobile-first)
- Backend: Node.js + Express
- Data: In-memory (mocked)
- API: REST (JSON)
- Auth: Mocked user roles

## Setup
1. Install dependencies:
   - `cd backend`
   - `npm install`
2. Start backend:
   - `npm start`
3. Open `http://localhost:3001` in the browser.

## Demo Accounts
- Consultant: `consultant1 / pass123`
- Knowledge Champion: `champion1 / pass123`
- Admin: `admin1 / pass123`

## Key API Endpoints (examples)
- `POST /login` => `{ userId, role, token, name }`
- `POST /resources` => create resource (Consultant)
- `GET /resources?search=keyword&project=Atlas` => search
- `PUT /resources/:id/approve` => approve (Knowledge Champion)
- `POST /feedback` => submit feedback
- `GET /leaderboard` => contribution scores
- `GET /users` => list users (Admin)

## Sample Backend Snippets

### Authentication logic
```js
app.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  const user = users.find((u) => u.username === username && u.password === password);
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });

  const token = createToken(user);
  sessions.set(token, user.id);
  return res.json({ userId: user.id, role: user.role, token, name: user.name });
});
```

### Approval logic
```js
app.put('/resources/:id/approve', authRequired, roleRequired(['Knowledge Champion']), (req, res) => {
  const resource = resources.find((r) => String(r.id) === req.params.id);
  if (!resource) return res.status(404).json({ error: 'Not found' });

  resource.status = 'Approved';
  resource.approvedBy = req.user.id;
  resource.approvedAt = new Date().toISOString();
  addNotification(resource.uploadedBy, `Your submission "${resource.title}" was approved.`);
  res.json(resource);
});
```

## Role-based Access
- Consultant: Submit Knowledge
- Knowledge Champion: Approvals
- Admin: User Management
- All users: Search, Recommendations, Leaderboard, Feedback

## Notes
- File uploads are simulated; the backend stores the file name and type.
- Data resets on server restart (in-memory).
