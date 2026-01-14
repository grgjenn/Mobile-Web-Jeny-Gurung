const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '5mb' }));

const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');
app.use(express.static(FRONTEND_DIR));

const users = [
  { id: 1, username: 'consultant1', password: 'pass123', role: 'Consultant', name: 'Ava Consultant' },
  { id: 2, username: 'champion1', password: 'pass123', role: 'Knowledge Champion', name: 'Ben Champion' },
  { id: 3, username: 'admin1', password: 'pass123', role: 'Admin', name: 'Casey Admin' }
];

const sessions = new Map();

let resources = [
  {
    id: 101,
    title: 'Client Onboarding Checklist',
    description: 'Step-by-step onboarding checklist for new enterprise clients.',
    tags: ['onboarding', 'checklist'],
    project: 'Atlas',
    fileName: 'onboarding.pdf',
    fileType: 'pdf',
    status: 'Approved',
    uploadedBy: 1,
    createdAt: new Date(Date.now() - 86400000 * 5).toISOString()
  },
  {
    id: 102,
    title: 'Architecture Decision Record Template',
    description: 'Standard ADR template with examples and best practices.',
    tags: ['architecture', 'adr'],
    project: 'Horizon',
    fileName: 'adr-template.docx',
    fileType: 'docx',
    status: 'Pending Validation',
    uploadedBy: 1,
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString()
  }
];

let feedback = [
  {
    id: 201,
    resourceId: 101,
    userId: 2,
    comment: 'Very helpful for new teams.',
    rating: 5,
    createdAt: new Date(Date.now() - 86400000 * 3).toISOString()
  }
];

let notifications = [];

const SCORE_UPLOAD = 10;
const SCORE_APPROVAL = 5;

function createToken(user) {
  return Buffer.from(`${user.id}:${Date.now()}:${Math.random()}`).toString('base64');
}

function getUserFromToken(token) {
  if (!token) return null;
  const userId = sessions.get(token);
  return users.find((u) => u.id === userId) || null;
}

function authRequired(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.replace('Bearer ', '').trim() || req.headers['x-token'];
  const user = getUserFromToken(token);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  req.user = user;
  req.token = token;
  return next();
}

function roleRequired(roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    return next();
  };
}

function addNotification(userId, message) {
  notifications.push({
    id: Date.now() + Math.floor(Math.random() * 1000),
    userId,
    message,
    createdAt: new Date().toISOString()
  });
}

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  const user = users.find((u) => u.username === username && u.password === password);
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });

  const token = createToken(user);
  sessions.set(token, user.id);
  return res.json({ userId: user.id, role: user.role, token, name: user.name });
});

app.get('/me', authRequired, (req, res) => {
  const { id, username, role, name } = req.user;
  res.json({ id, username, role, name });
});

app.post('/resources', authRequired, roleRequired(['Consultant']), (req, res) => {
  const { title, description, tags, project, fileName, fileType } = req.body || {};
  if (!title || !description || !project || !fileName) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const resource = {
    id: Date.now(),
    title,
    description,
    tags: Array.isArray(tags) ? tags : [],
    project,
    fileName,
    fileType: fileType || 'unknown',
    status: 'Pending Validation',
    uploadedBy: req.user.id,
    createdAt: new Date().toISOString()
  };
  resources.unshift(resource);
  addNotification(req.user.id, `Resource "${title}" submitted and pending validation.`);
  res.status(201).json(resource);
});

app.get('/resources', authRequired, (req, res) => {
  const {
    search,
    tag,
    project,
    type,
    status,
    dateFrom,
    dateTo
  } = req.query;

  let filtered = [...resources];

  if (search) {
    const query = search.toLowerCase();
    filtered = filtered.filter((r) =>
      r.title.toLowerCase().includes(query) ||
      r.description.toLowerCase().includes(query) ||
      r.tags.join(' ').toLowerCase().includes(query) ||
      r.project.toLowerCase().includes(query)
    );
  }

  if (tag) {
    filtered = filtered.filter((r) => r.tags.includes(tag));
  }

  if (project) {
    filtered = filtered.filter((r) => r.project === project);
  }

  if (type) {
    filtered = filtered.filter((r) => r.fileType === type);
  }

  if (status) {
    filtered = filtered.filter((r) => r.status === status);
  }

  if (dateFrom) {
    const from = new Date(dateFrom);
    filtered = filtered.filter((r) => new Date(r.createdAt) >= from);
  }

  if (dateTo) {
    const to = new Date(dateTo);
    filtered = filtered.filter((r) => new Date(r.createdAt) <= to);
  }

  res.json({ total: filtered.length, results: filtered });
});

app.get('/resources/:id', authRequired, (req, res) => {
  const resource = resources.find((r) => String(r.id) === req.params.id);
  if (!resource) return res.status(404).json({ error: 'Not found' });
  res.json(resource);
});

app.get('/approvals/pending', authRequired, roleRequired(['Knowledge Champion']), (req, res) => {
  const pending = resources
    .filter((r) => r.status === 'Pending Validation')
    .map((r) => ({
      ...r,
      metadataComplete: Boolean(r.title && r.description && r.tags.length && r.project && r.fileName)
    }));
  res.json({ total: pending.length, results: pending });
});

app.put('/resources/:id/approve', authRequired, roleRequired(['Knowledge Champion']), (req, res) => {
  const resource = resources.find((r) => String(r.id) === req.params.id);
  if (!resource) return res.status(404).json({ error: 'Not found' });

  resource.status = 'Approved';
  resource.approvedBy = req.user.id;
  resource.approvedAt = new Date().toISOString();
  addNotification(resource.uploadedBy, `Your submission "${resource.title}" was approved.`);
  res.json(resource);
});

app.put('/resources/:id/reject', authRequired, roleRequired(['Knowledge Champion']), (req, res) => {
  const resource = resources.find((r) => String(r.id) === req.params.id);
  if (!resource) return res.status(404).json({ error: 'Not found' });

  resource.status = 'Rejected';
  resource.rejectedBy = req.user.id;
  resource.rejectedAt = new Date().toISOString();
  resource.rejectionReason = req.body?.reason || 'Not specified';
  addNotification(resource.uploadedBy, `Your submission "${resource.title}" was rejected.`);
  res.json(resource);
});

app.put('/resources/:id/revision', authRequired, roleRequired(['Knowledge Champion']), (req, res) => {
  const resource = resources.find((r) => String(r.id) === req.params.id);
  if (!resource) return res.status(404).json({ error: 'Not found' });

  resource.status = 'Revision Requested';
  resource.revisionBy = req.user.id;
  resource.revisionAt = new Date().toISOString();
  resource.revisionNote = req.body?.note || 'Please update the resource.';
  addNotification(resource.uploadedBy, `Revision requested for "${resource.title}".`);
  res.json(resource);
});

app.get('/recommendations/:userId', authRequired, (req, res) => {
  const userId = Number(req.params.userId);
  const recentApproved = resources
    .filter((r) => r.status === 'Approved')
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 3);

  const contributorScores = users.map((u) => {
    const uploads = resources.filter((r) => r.uploadedBy === u.id).length;
    const approvals = resources.filter((r) => r.approvedBy === u.id).length;
    return { userId: u.id, name: u.name, uploads, approvals };
  });

  const recommendedExperts = contributorScores
    .sort((a, b) => b.uploads + b.approvals - (a.uploads + a.approvals))
    .slice(0, 3);

  res.json({ userId, recommendedResources: recentApproved, recommendedExperts });
});

app.post('/feedback', authRequired, (req, res) => {
  const { resourceId, comment, rating } = req.body || {};
  if (!resourceId || !comment || !rating) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const item = {
    id: Date.now(),
    resourceId,
    userId: req.user.id,
    comment,
    rating,
    createdAt: new Date().toISOString()
  };
  feedback.unshift(item);
  res.status(201).json(item);
});

app.get('/feedback', authRequired, (req, res) => {
  const { resourceId } = req.query;
  const items = resourceId ? feedback.filter((f) => String(f.resourceId) === String(resourceId)) : feedback;
  res.json({ total: items.length, results: items });
});

app.get('/leaderboard', authRequired, (req, res) => {
  const leaderboard = users.map((user) => {
    const uploads = resources.filter((r) => r.uploadedBy === user.id).length;
    const approvals = resources.filter((r) => r.approvedBy === user.id).length;
    return {
      userId: user.id,
      name: user.name,
      role: user.role,
      uploads,
      approvals,
      points: uploads * SCORE_UPLOAD + approvals * SCORE_APPROVAL
    };
  });

  leaderboard.sort((a, b) => b.points - a.points);
  res.json({ results: leaderboard });
});

app.get('/notifications/:userId', authRequired, (req, res) => {
  const userId = Number(req.params.userId);
  const items = notifications.filter((n) => n.userId === userId);
  res.json({ total: items.length, results: items });
});

app.get('/users', authRequired, roleRequired(['Admin']), (req, res) => {
  const safeUsers = users.map(({ password, ...rest }) => rest);
  res.json({ results: safeUsers });
});

app.post('/users', authRequired, roleRequired(['Admin']), (req, res) => {
  const { username, password, role, name } = req.body || {};
  if (!username || !password || !role || !name) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const exists = users.some((u) => u.username === username);
  if (exists) return res.status(409).json({ error: 'User already exists' });

  const newUser = {
    id: Date.now(),
    username,
    password,
    role,
    name
  };
  users.push(newUser);
  res.status(201).json({ id: newUser.id, username, role, name });
});

app.put('/users/:id', authRequired, roleRequired(['Admin']), (req, res) => {
  const user = users.find((u) => String(u.id) === req.params.id);
  if (!user) return res.status(404).json({ error: 'Not found' });

  const { username, password, role, name } = req.body || {};
  if (username) user.username = username;
  if (password) user.password = password;
  if (role) user.role = role;
  if (name) user.name = name;

  res.json({ id: user.id, username: user.username, role: user.role, name: user.name });
});

app.delete('/users/:id', authRequired, roleRequired(['Admin']), (req, res) => {
  const idx = users.findIndex((u) => String(u.id) === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });

  const [deleted] = users.splice(idx, 1);
  res.json({ id: deleted.id });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(FRONTEND_DIR, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
