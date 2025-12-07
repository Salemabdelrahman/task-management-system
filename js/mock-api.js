/*
 * Mock API Layer for Demo Mode
 * Intercepts axios requests and serves data from localStorage
 */
(function () {
  const DEMO_MODE = true; // force demo for GH Pages

  // expose flag globally if needed
  window.DEMO_MODE = DEMO_MODE;

  if (!DEMO_MODE) return;

  const LS_KEYS = {
    USERS: 'demo_users',
    TASKS: 'demo_tasks',
    FILES: 'demo_files',
    NOTIFS: 'demo_notifications',
    TOKENS: 'demo_tokens', // token -> userId mapping
  };

  function lsGet(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function lsSet(key, val) {
    localStorage.setItem(key, JSON.stringify(val));
  }

  // Seed demo data if empty
  (function seed() {
    const seeded = lsGet('demo_seeded', false);
    if (seeded) return;

    const users = [
      { id: 'u-admin', name: 'مدير النظام', email: 'admin@example.com', role: 'admin' },
      { id: 'u-user1', name: 'موظف تجريبي', email: 'user@example.com', role: 'user' },
      { id: 'u-view', name: 'مشاهد', email: 'viewer@example.com', role: 'viewer' },
    ];

    const tasks = [
      {
        id: 't-1',
        title: 'إعداد البنية الأساسية',
        description: 'تهيئة المشروع وضبط الإعدادات',
        status: 'in_progress',
        priority: 'high',
        dueDate: new Date(Date.now() + 3*86400000).toISOString(),
        assignees: [ { id: 'u-user1', name: 'أحمد علي', email: 'ahmed@example.com' } ],
        createdAt: new Date().toISOString(),
      },
      {
        id: 't-2',
        title: 'تصميم الواجهة',
        description: 'بناء واجهة المستخدم الرئيسية',
        status: 'done',
        priority: 'medium',
        dueDate: new Date(Date.now() - 1*86400000).toISOString(),
        assignees: [],
        createdAt: new Date().toISOString(),
      }
    ];

    const files = [];
    const notifs = [
      { id: 'n-1', title: 'مرحبا بك', body: 'هذا عرض توضيحي بدون خادم', read: false, createdAt: new Date().toISOString() },
    ];

    lsSet(LS_KEYS.USERS, users);
    lsSet(LS_KEYS.TASKS, tasks);
    lsSet(LS_KEYS.FILES, files);
    lsSet(LS_KEYS.NOTIFS, notifs);
    lsSet(LS_KEYS.TOKENS, {});
    localStorage.setItem('demo_seeded', 'true');
  })();

  function buildResponse(config, data, status = 200, headers = { 'Content-Type': 'application/json' }) {
    return Promise.resolve({
      data,
      status,
      statusText: String(status),
      headers,
      config,
      request: null,
    });
  }

  function parseURL(url) {
    try {
      // handle absolute or relative
      const u = new URL(url, window.location.origin);
      return u.pathname.replace(/\/$/, '');
    } catch (_) {
      return url;
    }
  }

  function getAuthUser(config) {
    // أولاً: حاول استخدام توكن Bearer كما في النظام الأصلي
    try {
      const authHeader = (config.headers && (config.headers.Authorization || config.headers.authorization)) || '';
      const token = typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7)
        : null;

      if (token) {
        const map = lsGet(LS_KEYS.TOKENS, {});
        const userId = map[token];
        if (userId) {
          const users = lsGet(LS_KEYS.USERS, []);
          const byToken = users.find(u => (u._id || u.id) === userId);
          if (byToken) return byToken;
        }
      }
    } catch (_) {
      // تجاهل أي خطأ هنا وسنحاول fallback
    }

    // ثانياً: Fallback إلى المستخدم المخزن في user_data (frontend auth)
    try {
      const rawUser = localStorage.getItem('user_data');
      if (rawUser) {
        const parsed = JSON.parse(rawUser);
        if (parsed && parsed.email && parsed.role) {
          return parsed;
        }
      }
    } catch (_) {}

    return null;
  }

  function randomToken(userId) {
    return 'demo-token-' + userId + '-' + Math.random().toString(36).slice(2);
  }

  function genId(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  }

  function ensureArray(key) {
    const arr = lsGet(key, []);
    return Array.isArray(arr) ? arr : [];
  }

  function saveArray(key, arr) {
    lsSet(key, Array.isArray(arr) ? arr : []);
  }

  function toDataURL(file) {
    return new Promise((resolve, reject) => {
      try {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      } catch (e) {
        reject(e);
      }
    });
  }

  function dataURLToBlob(dataUrl) {
    try {
      const parts = dataUrl.split(',');
      const header = parts[0];
      const base64 = parts[1];
      const mime = header.match(/data:(.*);base64/)[1] || 'application/octet-stream';
      const bytes = atob(base64);
      const len = bytes.length;
      const arr = new Uint8Array(len);
      for (let i = 0; i < len; i++) arr[i] = bytes.charCodeAt(i);
      return new Blob([arr], { type: mime });
    } catch (e) {
      return new Blob([]);
    }
  }

  async function handleMock(config) {
    const method = (config.method || 'get').toLowerCase();
    const path = parseURL(config.url || '')
      .replace(/^(https?:\/\/[^/]+)?/, '')
      .replace(/\/$/, '');

    // Only intercept paths that look like API endpoints used by the app
    const isApiPath = path.includes('/auth') || path.includes('/users') || path.includes('/tasks') || path.includes('/files') || path.includes('/notifications') || path.includes('/reports');
    if (!isApiPath) {
      // Not our API -> allow network fail gracefully
      return buildResponse(config, {}, 200);
    }

    // ROUTES
    // Auth: POST /auth/login
    if (method === 'post' && path.endsWith('/auth/login')) {
      const body = config.data ? JSON.parse(config.data) : {};
      const { email, password } = body;
      const users = lsGet(LS_KEYS.USERS, []);
      const u = users.find(x => x.email === email);
      if (!u || !password) {
        return buildResponse(config, { message: 'Invalid credentials' }, 401);
      }
      const token = randomToken(u.id);
      const map = lsGet(LS_KEYS.TOKENS, {});
      map[token] = u.id;
      lsSet(LS_KEYS.TOKENS, map);
      return buildResponse(config, { token, user: u }, 200);
    }

    // GET /auth/me
    if (method === 'get' && path.endsWith('/auth/me')) {
      const u = getAuthUser(config);
      if (!u) return buildResponse(config, { message: 'Unauthorized' }, 401);
      return buildResponse(config, u, 200);
    }

    // POST /auth/logout
    if (method === 'post' && path.endsWith('/auth/logout')) {
      return buildResponse(config, { success: true }, 200);
    }

    // GET /users
    if (method === 'get' && path.endsWith('/users')) {
      const current = getAuthUser(config);
      if (!current) return buildResponse(config, { message: 'Unauthorized' }, 401);
      // mimic 403 for non-admin like original code handles
      if (current.role !== 'admin') return buildResponse(config, { message: 'Forbidden' }, 403);
      return buildResponse(config, lsGet(LS_KEYS.USERS, []), 200);
    }

    // POST /users (create)
    if (method === 'post' && path.endsWith('/users')) {
      const current = getAuthUser(config);
      if (!current) return buildResponse(config, { message: 'Unauthorized' }, 401);
      if (current.role !== 'admin') return buildResponse(config, { message: 'Forbidden' }, 403);
      let payload = config.data;
      try { if (typeof payload === 'string') payload = JSON.parse(payload); } catch(_) {}
      const { name, email, password, role } = payload || {};
      if (!name || !email || !role) return buildResponse(config, { message: 'Validation Error' }, 422);
      const users = ensureArray(LS_KEYS.USERS);
      if (users.some(u => u.email === email)) return buildResponse(config, { message: 'Email already exists' }, 422);
      const user = { id: genId('u'), name, email, role };
      users.push(user);
      saveArray(LS_KEYS.USERS, users);
      return buildResponse(config, user, 201);
    }

    // PUT /users/:id
    if (method === 'put' && /\/users\/.+/.test(path)) {
      const current = getAuthUser(config);
      if (!current) return buildResponse(config, { message: 'Unauthorized' }, 401);
      if (current.role !== 'admin') return buildResponse(config, { message: 'Forbidden' }, 403);
      const id = path.split('/').pop();
      let payload = config.data;
      try { if (typeof payload === 'string') payload = JSON.parse(payload); } catch(_) {}
      const users = ensureArray(LS_KEYS.USERS);
      const idx = users.findIndex(u => (u._id || u.id) === id);
      if (idx === -1) return buildResponse(config, { message: 'Not Found' }, 404);
      users[idx] = { ...users[idx], ...payload, id: users[idx].id || id };
      saveArray(LS_KEYS.USERS, users);
      return buildResponse(config, users[idx], 200);
    }

    // DELETE /users/:id
    if (method === 'delete' && /\/users\/.+/.test(path)) {
      const current = getAuthUser(config);
      if (!current) return buildResponse(config, { message: 'Unauthorized' }, 401);
      if (current.role !== 'admin') return buildResponse(config, { message: 'Forbidden' }, 403);
      const id = path.split('/').pop();
      let users = ensureArray(LS_KEYS.USERS);
      users = users.filter(u => (u._id || u.id) !== id);
      saveArray(LS_KEYS.USERS, users);
      return buildResponse(config, { success: true }, 200);
    }

    // GET /tasks
    if (method === 'get' && path.endsWith('/tasks')) {
      const current = getAuthUser(config);
      if (!current) return buildResponse(config, { message: 'Unauthorized' }, 401);
      return buildResponse(config, lsGet(LS_KEYS.TASKS, []), 200);
    }

    // GET /tasks/:id
    if (method === 'get' && /\/tasks\/.+/.test(path)) {
      const current = getAuthUser(config);
      if (!current) return buildResponse(config, { message: 'Unauthorized' }, 401);
      const id = path.split('/').pop();
      const tasks = ensureArray(LS_KEYS.TASKS);
      const t = tasks.find(x => (x._id || x.id) === id);
      if (!t) return buildResponse(config, { message: 'Not Found' }, 404);
      return buildResponse(config, t, 200);
    }

    // POST /tasks
    if (method === 'post' && path.endsWith('/tasks')) {
      const current = getAuthUser(config);
      if (!current) return buildResponse(config, { message: 'Unauthorized' }, 401);
      if (current.role !== 'admin') return buildResponse(config, { message: 'Forbidden' }, 403);
      let payload = config.data;
      try { if (typeof payload === 'string') payload = JSON.parse(payload); } catch(_) {}
      const { title, description, priority, dueDate, assignees } = payload || {};
      if (!title) return buildResponse(config, { message: 'Validation Error' }, 422);
      const tasks = ensureArray(LS_KEYS.TASKS);
      const task = {
        id: genId('t'),
        title,
        description: description || '',
        priority: priority || 'medium',
        status: 'in_progress',
        dueDate: dueDate || new Date().toISOString(),
        assignees: Array.isArray(assignees) ? assignees.map(id => {
          const u = ensureArray(LS_KEYS.USERS).find(x => (x._id || x.id) === id);
          return u ? { id: u.id || u._id, name: u.name, email: u.email } : null;
        }).filter(Boolean) : [],
        comments: [],
        files: [],
        createdAt: new Date().toISOString(),
      };
      tasks.push(task);
      saveArray(LS_KEYS.TASKS, tasks);
      return buildResponse(config, task, 201);
    }

    // PUT /tasks/:id
    if (method === 'put' && /\/tasks\/.+/.test(path)) {
      const current = getAuthUser(config);
      if (!current) return buildResponse(config, { message: 'Unauthorized' }, 401);
      if (current.role !== 'admin') return buildResponse(config, { message: 'Forbidden' }, 403);
      const id = path.split('/').pop();
      let payload = config.data;
      try { if (typeof payload === 'string') payload = JSON.parse(payload); } catch(_) {}
      const tasks = ensureArray(LS_KEYS.TASKS);
      const idx = tasks.findIndex(t => (t._id || t.id) === id);
      if (idx === -1) return buildResponse(config, { message: 'Not Found' }, 404);
      tasks[idx] = { ...tasks[idx], ...payload, id: tasks[idx].id || id };
      saveArray(LS_KEYS.TASKS, tasks);
      return buildResponse(config, tasks[idx], 200);
    }

    // DELETE /tasks/:id
    if (method === 'delete' && /\/tasks\/.+/.test(path)) {
      const current = getAuthUser(config);
      if (!current) return buildResponse(config, { message: 'Unauthorized' }, 401);
      if (current.role !== 'admin') return buildResponse(config, { message: 'Forbidden' }, 403);
      const id = path.split('/').pop();
      let tasks = ensureArray(LS_KEYS.TASKS);
      tasks = tasks.filter(t => (t._id || t.id) !== id);
      saveArray(LS_KEYS.TASKS, tasks);
      return buildResponse(config, { success: true }, 200);
    }

    // POST /tasks/:id/comments
    if (method === 'post' && /\/tasks\/.+\/comments$/.test(path)) {
      const current = getAuthUser(config);
      if (!current) return buildResponse(config, { message: 'Unauthorized' }, 401);
      const id = path.split('/')[path.split('/').length - 2];
      let payload = config.data;
      try { if (typeof payload === 'string') payload = JSON.parse(payload); } catch(_) {}
      const text = payload && payload.text ? String(payload.text).trim() : '';
      if (!text) return buildResponse(config, { message: 'Validation Error' }, 422);
      const tasks = ensureArray(LS_KEYS.TASKS);
      const idx = tasks.findIndex(t => (t._id || t.id) === id);
      if (idx === -1) return buildResponse(config, { message: 'Not Found' }, 404);
      const comment = { id: genId('c'), text, author: current.name || current.email, timestamp: new Date().toISOString() };
      tasks[idx].comments = Array.isArray(tasks[idx].comments) ? tasks[idx].comments : [];
      tasks[idx].comments.push(comment);
      saveArray(LS_KEYS.TASKS, tasks);
      return buildResponse(config, comment, 201);
    }

    // POST /tasks/:id/assign
    if (method === 'post' && /\/tasks\/.+\/assign$/.test(path)) {
      const current = getAuthUser(config);
      if (!current) return buildResponse(config, { message: 'Unauthorized' }, 401);
      if (current.role !== 'admin') return buildResponse(config, { message: 'Forbidden' }, 403);
      const id = path.split('/')[path.split('/').length - 2];
      const tasks = ensureArray(LS_KEYS.TASKS);
      const users = ensureArray(LS_KEYS.USERS);
      const idx = tasks.findIndex(t => (t._id || t.id) === id);
      if (idx === -1) return buildResponse(config, { message: 'Not Found' }, 404);
      // simple assign current user if not provided
      let payload = config.data;
      try { if (typeof payload === 'string') payload = JSON.parse(payload); } catch(_) {}
      const userId = payload && payload.userId ? payload.userId : current.id;
      const u = users.find(x => (x._id || x.id) === userId) || current;
      const assignees = Array.isArray(tasks[idx].assignees) ? tasks[idx].assignees : [];
      if (!assignees.some(a => a.id === (u.id || u._id))) {
        assignees.push({ id: u.id || u._id, name: u.name, email: u.email });
      }
      tasks[idx].assignees = assignees;
      saveArray(LS_KEYS.TASKS, tasks);
      return buildResponse(config, tasks[idx], 200);
    }

    // POST /tasks/:id/unassign
    if (method === 'post' && /\/tasks\/.+\/unassign$/.test(path)) {
      const current = getAuthUser(config);
      if (!current) return buildResponse(config, { message: 'Unauthorized' }, 401);
      const id = path.split('/')[path.split('/').length - 2];
      const tasks = ensureArray(LS_KEYS.TASKS);
      const idx = tasks.findIndex(t => (t._id || t.id) === id);
      if (idx === -1) return buildResponse(config, { message: 'Not Found' }, 404);
      let payload = config.data;
      try { if (typeof payload === 'string') payload = JSON.parse(payload); } catch(_) {}
      const userId = payload && payload.userId ? payload.userId : current.id;
      tasks[idx].assignees = (tasks[idx].assignees || []).filter(a => a.id !== userId);
      saveArray(LS_KEYS.TASKS, tasks);
      return buildResponse(config, tasks[idx], 200);
    }

    // POST /tasks/:id/submit
    if (method === 'post' && /\/tasks\/.+\/submit$/.test(path)) {
      const current = getAuthUser(config);
      if (!current) return buildResponse(config, { message: 'Unauthorized' }, 401);
      const id = path.split('/')[path.split('/').length - 2];
      const tasks = ensureArray(LS_KEYS.TASKS);
      const idx = tasks.findIndex(t => (t._id || t.id) === id);
      if (idx === -1) return buildResponse(config, { message: 'Not Found' }, 404);
      tasks[idx].submitted = true;
      tasks[idx].status = tasks[idx].status || 'done';
      saveArray(LS_KEYS.TASKS, tasks);
      return buildResponse(config, tasks[idx], 200);
    }

    // Files listing minimal
    if (method === 'get' && path.endsWith('/files')) {
      const current = getAuthUser(config);
      if (!current) return buildResponse(config, { message: 'Unauthorized' }, 401);
      return buildResponse(config, lsGet(LS_KEYS.FILES, []), 200);
    }

    // POST /files/upload
    if (method === 'post' && path.endsWith('/files/upload')) {
      const current = getAuthUser(config);
      if (!current) return buildResponse(config, { message: 'Unauthorized' }, 401);
      if (current.role === 'viewer') return buildResponse(config, { message: 'Forbidden' }, 403);
      const data = config.data;
      let fileObj = null, name = '', description = '';
      if (data instanceof FormData) {
        fileObj = data.get('file');
        name = data.get('name') || (fileObj && fileObj.name) || 'file';
        description = data.get('description') || '';
      } else {
        try {
          const parsed = typeof data === 'string' ? JSON.parse(data) : data;
          fileObj = parsed && parsed.file;
          name = (parsed && parsed.name) || 'file';
          description = (parsed && parsed.description) || '';
        } catch (_) {}
      }
      const files = ensureArray(LS_KEYS.FILES);
      const id = genId('f');
      let dataUrl = '';
      try {
        if (fileObj instanceof File) {
          dataUrl = await toDataURL(fileObj);
        }
      } catch (_) {}
      const meta = {
        id,
        name,
        originalName: (fileObj && fileObj.name) || name,
        description,
        size: (fileObj && fileObj.size) || (dataUrl ? dataURLToBlob(dataUrl).size : 0),
        uploadedBy: { name: current.name || current.email },
        url: dataUrl || '',
        createdAt: new Date().toISOString()
      };
      files.push(meta);
      saveArray(LS_KEYS.FILES, files);
      return buildResponse(config, meta, 201);
    }

    // GET /files/:id -> blob
    if (method === 'get' && /\/files\/.+/.test(path)) {
      const current = getAuthUser(config);
      if (!current) return buildResponse(config, { message: 'Unauthorized' }, 401);
      const id = path.split('/').pop();
      const files = ensureArray(LS_KEYS.FILES);
      const f = files.find(x => (x._id || x.id) === id);
      if (!f) return buildResponse(config, { message: 'Not Found' }, 404);
      if (config.responseType === 'blob' && f.url) {
        const blob = dataURLToBlob(f.url);
        return buildResponse(config, blob, 200, { 'Content-Type': blob.type || 'application/octet-stream' });
      }
      return buildResponse(config, f, 200);
    }

    // DELETE /files/:id
    if (method === 'delete' && /\/files\/.+/.test(path)) {
      const current = getAuthUser(config);
      if (!current) return buildResponse(config, { message: 'Unauthorized' }, 401);
      if (current.role === 'viewer') return buildResponse(config, { message: 'Forbidden' }, 403);
      const id = path.split('/').pop();
      let files = ensureArray(LS_KEYS.FILES);
      files = files.filter(f => (f._id || f.id) !== id);
      saveArray(LS_KEYS.FILES, files);
      return buildResponse(config, { success: true }, 200);
    }

    // Notifications minimal
    if (method === 'get' && path.endsWith('/notifications')) {
      const current = getAuthUser(config);
      if (!current) return buildResponse(config, { message: 'Unauthorized' }, 401);
      const items = lsGet(LS_KEYS.NOTIFS, []);
      // notifications.js expects {data: [...]} shape
      return buildResponse(config, { data: items }, 200);
    }

    // PUT /notifications/:id -> mark as read
    if (method === 'put' && /\/notifications\/.+/.test(path) && !path.endsWith('/mark-all-read')) {
      const current = getAuthUser(config);
      if (!current) return buildResponse(config, { message: 'Unauthorized' }, 401);
      const id = path.split('/').pop();
      const items = ensureArray(LS_KEYS.NOTIFS);
      const idx = items.findIndex(n => (n._id || n.id) === id);
      if (idx === -1) return buildResponse(config, { message: 'Not Found' }, 404);
      items[idx].read = true;
      items[idx].read_at = new Date().toISOString();
      saveArray(LS_KEYS.NOTIFS, items);
      return buildResponse(config, items[idx], 200);
    }

    // PUT /notifications/mark-all-read
    if (method === 'put' && path.endsWith('/notifications/mark-all-read')) {
      const current = getAuthUser(config);
      if (!current) return buildResponse(config, { message: 'Unauthorized' }, 401);
      const items = ensureArray(LS_KEYS.NOTIFS).map(n => ({ ...n, read: true, read_at: n.read_at || new Date().toISOString() }));
      saveArray(LS_KEYS.NOTIFS, items);
      return buildResponse(config, { success: true }, 200);
    }

    // Default OK
    return buildResponse(config, {}, 200);
  }

  // Hard intercept: custom axios adapter to avoid any real network calls in DEMO_MODE
  function mockAdapter(config) {
    return handleMock(config);
  }

  if (DEMO_MODE) {
    // Enforce adapter on global defaults (support array in axios v1)
    try {
      if (Array.isArray(axios.defaults.adapter)) {
        axios.defaults.adapter = [mockAdapter];
      } else {
        axios.defaults.adapter = mockAdapter;
      }
    } catch (_) {}

    // Patch top-level axios.request
    const realRequest = axios.request ? axios.request.bind(axios) : null;
    if (realRequest) {
      axios.request = function (config) {
        try {
          if (config && typeof config.url === 'string') {
            return handleMock(config);
          }
        } catch (e) {}
        return realRequest(config);
      };
    }

    // Patch Axios prototype (instances created internally)
    if (axios.Axios && axios.Axios.prototype && typeof axios.Axios.prototype.request === 'function') {
      const protoRequest = axios.Axios.prototype.request;
      axios.Axios.prototype.request = function (config) {
        try {
          if (config && typeof config.url === 'string') {
            return handleMock(config);
          }
        } catch (e) {}
        return protoRequest.call(this, config);
      };
    }

    // Patch axios.create to force adapter on new instances
    if (typeof axios.create === 'function') {
      const realCreate = axios.create.bind(axios);
      axios.create = function (defaults) {
        const instance = realCreate(defaults || {});
        try {
          if (Array.isArray(instance.defaults.adapter)) {
            instance.defaults.adapter = [mockAdapter];
          } else {
            instance.defaults.adapter = mockAdapter;
          }
        } catch (_) {}
        // Also patch instance.request
        if (instance && typeof instance.request === 'function') {
          const instReq = instance.request.bind(instance);
          instance.request = function (config) {
            try {
              if (config && typeof config.url === 'string') {
                return handleMock(config);
              }
            } catch (e) {}
            return instReq(config);
          };
        }
        return instance;
      };
    }

    // Enforce per-request adapter through a request interceptor (last line of defense)
    try {
      axios.interceptors.request.use(function (config) {
        try {
          // Always route through mock adapter
          if (Array.isArray(config.adapter)) {
            config.adapter = [mockAdapter];
          } else {
            config.adapter = mockAdapter;
          }
        } catch (_) {}
        return config;
      });
    } catch (_) {}
  }
})();
