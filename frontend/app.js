const state = {
  token: null,
  user: null,
  usersCache: [],
  resourcesCache: []
};

const loginSection = document.getElementById('loginSection');
const dashboardSection = document.getElementById('dashboardSection');
const submitSection = document.getElementById('submitSection');
const searchSection = document.getElementById('searchSection');
const approvalsSection = document.getElementById('approvalsSection');
const recommendationsSection = document.getElementById('recommendationsSection');
const feedbackSection = document.getElementById('feedbackSection');
const leaderboardSection = document.getElementById('leaderboardSection');
const adminSection = document.getElementById('adminSection');

const loginForm = document.getElementById('loginForm');
const loginError = document.getElementById('loginError');
const welcomeMessage = document.getElementById('welcomeMessage');
const userName = document.getElementById('userName');
const userRole = document.getElementById('userRole');
const logoutBtn = document.getElementById('logoutBtn');
const notificationsList = document.getElementById('notificationsList');
const submitForm = document.getElementById('submitForm');
const submitStatus = document.getElementById('submitStatus');
const searchForm = document.getElementById('searchForm');
const searchResults = document.getElementById('searchResults');
const aiRecommendation = document.getElementById('aiRecommendation');
const approvalsList = document.getElementById('approvalsList');
const recommendationResources = document.getElementById('recommendationResources');
const recommendationExperts = document.getElementById('recommendationExperts');
const feedbackForm = document.getElementById('feedbackForm');
const feedbackResource = document.getElementById('feedbackResource');
const feedbackList = document.getElementById('feedbackList');
const leaderboardList = document.getElementById('leaderboardList');
const userForm = document.getElementById('userForm');
const userList = document.getElementById('userList');
const userSubmitBtn = document.getElementById('userSubmitBtn');

const sections = [
  dashboardSection,
  submitSection,
  searchSection,
  approvalsSection,
  recommendationsSection,
  feedbackSection,
  leaderboardSection,
  adminSection
];

function api(path, options = {}) {
  const headers = options.headers || {};
  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }
  return fetch(path, { ...options, headers }).then(async (res) => {
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw data;
    return data;
  });
}

function showSection(section) {
  const required = section.getAttribute('data-role');
  if (required && state.user?.role !== required) return;
  sections.forEach((item) => {
    item.hidden = item !== section;
  });
}

function setRoleVisibility(role) {
  document.querySelectorAll('[data-role]').forEach((el) => {
    const required = el.getAttribute('data-role');
    el.hidden = required !== role;
  });
  document.querySelectorAll('[data-target]').forEach((el) => {
    const required = el.getAttribute('data-role');
    if (required) {
      el.hidden = required !== role;
    }
  });
}

function setLoggedOut() {
  state.token = null;
  state.user = null;
  loginSection.hidden = false;
  dashboardSection.hidden = true;
  sections.forEach((section) => (section.hidden = true));
  userName.textContent = 'Guest';
  userRole.textContent = 'Not signed in';
}

function setLoggedIn(user) {
  state.user = user;
  loginSection.hidden = true;
  dashboardSection.hidden = false;
  welcomeMessage.textContent = `Welcome, ${user.name}`;
  userName.textContent = user.name;
  userRole.textContent = user.role;
  setRoleVisibility(user.role);
  showSection(dashboardSection);
  loadDashboard();
  loadSearch();
  loadRecommendations();
  loadLeaderboard();
  loadFeedbackResources();
  if (user.role === 'Knowledge Champion') {
    loadApprovals();
  }
  if (user.role === 'Admin') {
    loadUsers();
  }
}

async function loadDashboard() {
  notificationsList.innerHTML = '';
  try {
    const data = await api(`/notifications/${state.user.id}`);
    if (!data.results.length) {
      notificationsList.innerHTML = '<li class="list-item">No notifications yet.</li>';
      return;
    }
    data.results.forEach((note) => {
      const item = document.createElement('li');
      item.className = 'list-item';
      item.textContent = `${new Date(note.createdAt).toLocaleString()} - ${note.message}`;
      notificationsList.appendChild(item);
    });
  } catch (err) {
    notificationsList.innerHTML = '<li class="list-item">Unable to load notifications.</li>';
  }
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  loginError.textContent = '';
  const formData = new FormData(loginForm);
  try {
    const data = await api('/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: formData.get('username'),
        password: formData.get('password')
      })
    });
    state.token = data.token;
    setLoggedIn({ id: data.userId, role: data.role, name: data.name });
  } catch (err) {
    loginError.textContent = err.error || 'Login failed';
  }
});

logoutBtn.addEventListener('click', () => {
  setLoggedOut();
});

submitForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  submitStatus.textContent = '';
  const formData = new FormData(submitForm);
  const file = formData.get('file');
  let fileType = 'pdf';
  if (file && file.name) {
    const ext = file.name.split('.').pop().toLowerCase();
    fileType = file.type && file.type.startsWith('image') ? 'image' : ext;
  }
  try {
    const data = await api('/resources', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: formData.get('title'),
        description: formData.get('description'),
        tags: String(formData.get('tags') || '')
          .split(',')
          .map((tag) => tag.trim())
          .filter(Boolean),
        project: formData.get('project'),
        fileName: file ? file.name : 'demo.pdf',
        fileType
      })
    });
    submitStatus.textContent = `Submitted: "${data.title}". Status: ${data.status}`;
    submitForm.reset();
    loadDashboard();
    loadSearch();
    loadLeaderboard();
  } catch (err) {
    submitStatus.textContent = err.error || 'Submission failed.';
  }
});

searchForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  await loadSearch();
});

async function loadSearch() {
  const formData = new FormData(searchForm);
  const params = new URLSearchParams();
  ['search', 'tag', 'project', 'type', 'status', 'dateFrom', 'dateTo'].forEach((key) => {
    const value = formData.get(key);
    if (value) params.append(key, value);
  });

  try {
    const data = await api(`/resources?${params.toString()}`);
    state.resourcesCache = data.results;
    renderSearchResults(data.results);
  } catch (err) {
    searchResults.innerHTML = '<div class="list-item">Unable to load resources.</div>';
  }
}

function renderSearchResults(results) {
  searchResults.innerHTML = '';
  aiRecommendation.textContent = '';
  if (!results.length) {
    searchResults.innerHTML = '<div class="list-item">No results found.</div>';
    aiRecommendation.textContent = 'AI Recommendation: Try searching by project name or upload a new resource.';
    return;
  }

  results.forEach((resource) => {
    const item = document.createElement('div');
    item.className = 'list-item';
    item.innerHTML = `
      <strong>${resource.title}</strong>
      <span>${resource.description}</span>
      <span class="badge">${resource.status}</span>
      <span class="hint">File: ${resource.fileName}</span>
    `;
    searchResults.appendChild(item);
  });
}

async function loadApprovals() {
  approvalsList.innerHTML = '';
  try {
    const data = await api('/approvals/pending');
    if (!data.results.length) {
      approvalsList.innerHTML = '<div class="list-item">No pending submissions.</div>';
      return;
    }
    data.results.forEach((resource) => {
      const item = document.createElement('div');
      item.className = 'list-item';
      item.innerHTML = `
        <strong>${resource.title}</strong>
        <span>Uploaded by: ${resource.uploadedBy}</span>
        <span class="badge">Metadata complete: ${resource.metadataComplete ? 'Yes' : 'No'}</span>
        <span class="hint">File: ${resource.fileName}</span>
        <div class="button-row">
          <button data-action="approve">Approve</button>
          <button class="ghost" data-action="reject">Reject</button>
          <button class="ghost" data-action="revision">Request Revision</button>
        </div>
      `;
      item.querySelectorAll('button').forEach((btn) => {
        btn.addEventListener('click', () => handleApproval(resource.id, btn.dataset.action));
      });
      approvalsList.appendChild(item);
    });
  } catch (err) {
    approvalsList.innerHTML = '<div class="list-item">Unable to load approvals.</div>';
  }
}

async function handleApproval(resourceId, action) {
  try {
    if (action === 'approve') {
      await api(`/resources/${resourceId}/approve`, { method: 'PUT' });
    } else if (action === 'reject') {
      await api(`/resources/${resourceId}/reject`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Needs more detail.' })
      });
    } else {
      await api(`/resources/${resourceId}/revision`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: 'Please attach more screenshots.' })
      });
    }
    await loadApprovals();
    await loadDashboard();
    await loadSearch();
    await loadLeaderboard();
  } catch (err) {
    approvalsList.insertAdjacentHTML('beforeend', '<div class="list-item">Action failed.</div>');
  }
}

async function loadRecommendations() {
  recommendationResources.innerHTML = '';
  recommendationExperts.innerHTML = '';
  try {
    const data = await api(`/recommendations/${state.user.id}`);
    data.recommendedResources.forEach((resource) => {
      const item = document.createElement('li');
      item.className = 'list-item';
      item.innerHTML = `<strong>${resource.title}</strong><span>${resource.project}</span>`;
      recommendationResources.appendChild(item);
    });

    data.recommendedExperts.forEach((expert) => {
      const item = document.createElement('li');
      item.className = 'list-item';
      item.innerHTML = `<strong>${expert.name}</strong><span>Uploads: ${expert.uploads}</span>`;
      recommendationExperts.appendChild(item);
    });
  } catch (err) {
    recommendationResources.innerHTML = '<li class="list-item">Unable to load recommendations.</li>';
  }
}

feedbackForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const resourceId = feedbackResource.value;
  const rating = document.getElementById('feedbackRating').value;
  const comment = document.getElementById('feedbackComment').value;
  try {
    await api('/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resourceId, rating, comment })
    });
    feedbackForm.reset();
    await loadFeedbackList(resourceId);
  } catch (err) {
    feedbackList.innerHTML = '<div class="list-item">Unable to submit feedback.</div>';
  }
});

async function loadFeedbackResources() {
  try {
    const data = await api('/resources');
    state.resourcesCache = data.results;
    feedbackResource.innerHTML = '';
    data.results.forEach((resource) => {
      const option = document.createElement('option');
      option.value = resource.id;
      option.textContent = resource.title;
      feedbackResource.appendChild(option);
    });
    if (data.results[0]) {
      await loadFeedbackList(data.results[0].id);
    }
  } catch (err) {
    feedbackResource.innerHTML = '<option value="">No resources available</option>';
  }
}

feedbackResource.addEventListener('change', () => {
  loadFeedbackList(feedbackResource.value);
});

async function loadFeedbackList(resourceId) {
  feedbackList.innerHTML = '';
  try {
    const data = await api(`/feedback?resourceId=${resourceId}`);
    if (!data.results.length) {
      feedbackList.innerHTML = '<div class="list-item">No feedback yet.</div>';
      return;
    }
    data.results.forEach((item) => {
      const element = document.createElement('div');
      element.className = 'list-item';
      element.innerHTML = `<strong>Rating: ${item.rating}</strong><span>${item.comment}</span>`;
      feedbackList.appendChild(element);
    });
  } catch (err) {
    feedbackList.innerHTML = '<div class="list-item">Unable to load feedback.</div>';
  }
}

async function loadLeaderboard() {
  leaderboardList.innerHTML = '';
  try {
    const data = await api('/leaderboard');
    data.results.forEach((entry) => {
      const item = document.createElement('div');
      item.className = 'list-item';
      item.innerHTML = `
        <strong>${entry.name}</strong>
        <span class="badge">${entry.points} pts</span>
        <span class="hint">Uploads: ${entry.uploads} | Approvals: ${entry.approvals}</span>
      `;
      leaderboardList.appendChild(item);
    });
  } catch (err) {
    leaderboardList.innerHTML = '<div class="list-item">Unable to load leaderboard.</div>';
  }
}

userForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const payload = {
    name: document.getElementById('userName').value,
    username: document.getElementById('userUsername').value,
    password: document.getElementById('userPassword').value,
    role: document.getElementById('userRoleSelect').value
  };
  try {
    await api('/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    userForm.reset();
    await loadUsers();
  } catch (err) {
    userList.innerHTML = '<div class="list-item">Unable to add user.</div>';
  }
});

async function loadUsers() {
  userList.innerHTML = '';
  try {
    const data = await api('/users');
    state.usersCache = data.results;
    data.results.forEach((user) => {
      const item = document.createElement('div');
      item.className = 'list-item';
      item.innerHTML = `
        <strong>${user.name}</strong>
        <span>${user.username} - ${user.role}</span>
        <div class="button-row">
          <button class="ghost" data-action="delete">Delete</button>
        </div>
      `;
      item.querySelector('button').addEventListener('click', () => handleDeleteUser(user.id));
      userList.appendChild(item);
    });
  } catch (err) {
    userList.innerHTML = '<div class="list-item">Unable to load users.</div>';
  }
}

async function handleDeleteUser(userId) {
  try {
    await api(`/users/${userId}`, { method: 'DELETE' });
    await loadUsers();
  } catch (err) {
    userList.insertAdjacentHTML('beforeend', '<div class="list-item">Delete failed.</div>');
  }
}

document.querySelectorAll('.link-btn').forEach((button) => {
  button.addEventListener('click', () => {
    const target = button.getAttribute('data-target');
    const section = document.getElementById(target);
    if (section) showSection(section);
  });
});

function setupSliders() {
  document.querySelectorAll('[data-slider]').forEach((track) => {
    const panel = track.closest('.panel');
    if (!panel) return;
    const prev = panel.querySelector('[data-slide="prev"]');
    const next = panel.querySelector('[data-slide="next"]');
    const card = track.querySelector('.slider-card');
    const step = card ? card.getBoundingClientRect().width + 16 : 260;

    if (prev) {
      prev.addEventListener('click', () => {
        track.scrollBy({ left: -step, behavior: 'smooth' });
      });
    }
    if (next) {
      next.addEventListener('click', () => {
        track.scrollBy({ left: step, behavior: 'smooth' });
      });
    }
  });
}

setupSliders();
setLoggedOut();
