// Налаштування входу адміністратора
const ADMIN_LOGIN = 'Music Lab';
// SHA-256 хеш пароля для локальної перевірки
const ADMIN_PASS_HASH = 'fb25e1ca518558d67114621accf6c42d946e8bb16ac20a3f3fa289f810bba125';

let currentTab = 'home';
let postsData = [];
let surveyData = [];

const CATEGORY_LABELS = {
  bands: 'Гурти та виконавці',
  platforms: 'Платформи',
  research: 'Аналітика'
};

// Ініціалізація при завантаженні сторінки
document.addEventListener('DOMContentLoaded', async () => {
  checkAdminStatus();
  await loadInitialData();
  renderPosts();
  renderSurveyStats();
  renderAdminPostsList();
});

// Завантаження даних із data/posts.json та data/surveys.json
async function loadInitialData() {
  try {
    const postsRes = await fetch('data/posts.json?t=' + Date.now());
    if (postsRes.ok) {
      postsData = await postsRes.json();
    }
  } catch (e) {
    console.warn('Не вдалося завантажити posts.json', e);
  }

  try {
    const surveyRes = await fetch('data/surveys.json?t=' + Date.now());
    if (surveyRes.ok) {
      surveyData = await surveyRes.json();
    }
  } catch (e) {
    console.warn('Не вдалося завантажити surveys.json', e);
  }

  const localVotes = JSON.parse(localStorage.getItem('ua_music_local_surveys') || '[]');
  if (localVotes.length > 0) {
    surveyData = [...surveyData, ...localVotes];
  }
}

// Навігація між вкладками
function switchTab(tab) {
  currentTab = tab;

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });

  const hero = document.getElementById('heroBanner');
  const feedView = document.getElementById('feedView');
  const surveyView = document.getElementById('surveyView');
  const adminView = document.getElementById('adminView');

  hero.classList.toggle('hidden', tab !== 'home');
  feedView.classList.add('hidden');
  surveyView.classList.add('hidden');
  adminView.classList.add('hidden');

  if (tab === 'home' || tab === 'bands' || tab === 'platforms') {
    feedView.classList.remove('hidden');
    const titleEl = document.getElementById('feedTitle');
    const subEl = document.getElementById('feedSubtitle');

    if (tab === 'home') {
      titleEl.textContent = 'Останні публікації та аналітика';
      subEl.textContent = 'Кейси українських виконавців, порівняння платформ та медіатренди';
    } else if (tab === 'bands') {
      titleEl.textContent = 'Українські гурти та виконавці';
      subEl.textContent = 'Огляди артистів, історії успіху та стратегії просування (2022–2026)';
    } else if (tab === 'platforms') {
      titleEl.textContent = 'Стрімінгові платформи та алгоритми';
      subEl.textContent = 'Аналіз YouTube, YouTube Music, Spotify, Shorts та рекомендаційних систем';
    }
    renderPosts();
  } else if (tab === 'survey') {
    surveyView.classList.remove('hidden');
    renderSurveyStats();
  } else if (tab === 'admin') {
    adminView.classList.remove('hidden');
    checkAdminStatus();
  }
}

// Рендер карток постів
function renderPosts() {
  const grid = document.getElementById('postsGrid');
  const query = (document.getElementById('searchInput')?.value || '').toLowerCase().trim();

  const filtered = postsData.filter(post => {
    const matchesTab = currentTab === 'home' || post.category === currentTab;
    const matchesQuery = !query ||
      post.title.toLowerCase().includes(query) ||
      post.excerpt.toLowerCase().includes(query) ||
      (post.tags || []).some(t => t.toLowerCase().includes(query));
    return matchesTab && matchesQuery;
  });

  if (filtered.length === 0) {
    grid.innerHTML = '<div class="card muted">За вашим запитом публікацій поки не знайдено.</div>';
    return;
  }

  grid.innerHTML = filtered.map(post => `
    <article class="post-card" onclick="openPostModal('${post.id}')">
      <div>
        <div class="post-meta">
          <span class="cat-badge cat-${post.category}">${CATEGORY_LABELS[post.category] || 'Матеріал'}</span>
          <span class="muted">${post.date}</span>
        </div>
        <h3>${escapeHtml(post.title)}</h3>
        <p>${escapeHtml(post.excerpt)}</p>
      </div>
      <div class="post-tags">
        ${(post.tags || []).map(tag => `<span class="tag">#${escapeHtml(tag)}</span>`).join('')}
      </div>
    </article>
  `).join('');
}

// Відкриття повної статті у модальному вікні
function openPostModal(id) {
  const post = postsData.find(p => p.id === id);
  if (!post) return;

  const ytEmbed = getYoutubeEmbedUrl(post.youtubeUrl);

  document.getElementById('modalBody').innerHTML = `
    <div class="post-meta" style="margin-right: 36px;">
      <span class="cat-badge cat-${post.category}">${CATEGORY_LABELS[post.category] || 'Матеріал'}</span>
      <span class="muted">${post.date}</span>
    </div>
    <h2 style="font-size: 24px; margin-bottom: 12px;">${escapeHtml(post.title)}</h2>
    <div class="post-tags" style="margin-bottom: 16px;">
      ${(post.tags || []).map(tag => `<span class="tag">#${escapeHtml(tag)}</span>`).join('')}
    </div>
    ${ytEmbed ? `<div class="video-embed"><iframe src="${ytEmbed}" allowfullscreen></iframe></div>` : ''}
    <div class="article-body">${escapeHtml(post.content)}</div>
  `;

  document.getElementById('postModal').classList.remove('hidden');
}

function closePostModal() {
  document.getElementById('postModal').classList.add('hidden');
  document.getElementById('modalBody').innerHTML = '';
}

function closeModalOnBackdrop(e) {
  if (e.target.id === 'postModal') closePostModal();
}

function getYoutubeEmbedUrl(url) {
  if (!url) return null;
  const regExp = /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
  const match = url.match(regExp);
  return match ? `https://www.youtube.com/embed/${match[1]}` : null;
}

// ================= АНКЕТУВАННЯ =================

async function submitSurvey(e) {
  e.preventDefault();
  const form = e.target;
  const formData = new FormData(form);

  const entry = {
    id: 'srv_' + Date.now(),
    date: new Date().toISOString().split('T')[0],
    age: formData.get('age'),
    platform: formData.get('platform'),
    discovery: formData.get('discovery'),
    share: formData.get('share'),
    favoriteArtists: (formData.get('favoriteArtists') || '').trim()
  };

  surveyData.push(entry);

  const localVotes = JSON.parse(localStorage.getItem('ua_music_local_surveys') || '[]');
  localVotes.push(entry);
  localStorage.setItem('ua_music_local_surveys', JSON.stringify(localVotes));

  const auth = getGithubAuth();
  if (auth) {
    try {
      await updateGithubJsonFile(
        auth,
        'data/surveys.json',
        surveyData,
        `Додано нову відповідь анкетування (${entry.date})`
      );
    } catch (err) {
      console.warn('Не вдалося автоматично закомітити анкету:', err);
    }
  }

  form.reset();
  document.getElementById('surveySuccessMsg').classList.remove('hidden');
  renderSurveyStats();
}

function renderSurveyStats() {
  const total = surveyData.length;
  document.getElementById('totalResponsesBadge').textContent = `${total} відповідей`;

  const container = document.getElementById('surveyStatsContainer');
  if (total === 0) {
    container.innerHTML = '<p class="muted">Поки що немає відповідей. Станьте першим респондентом!</p>';
    return;
  }

  const metrics = [
    { key: 'platform', title: 'Основна музична платформа' },
    { key: 'discovery', title: 'Джерело відкриття нових треків' },
    { key: 'share', title: 'Частка україномовної музики в плейлисті' }
  ];

  container.innerHTML = metrics.map(m => {
    const counts = {};
    surveyData.forEach(item => {
      const val = item[m.key];
      if (val) counts[val] = (counts[val] || 0) + 1;
    });

    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);

    return `
      <div>
        <div class="stat-group-title">${m.title}</div>
        ${sorted.map(([label, count]) => {
          const pct = Math.round((count / total) * 100);
          return `
            <div class="bar-row">
              <div class="bar-label">
                <span>${escapeHtml(label)}</span>
                <span><b>${pct}%</b> (${count})</span>
              </div>
              <div class="bar-track">
                <div class="bar-fill" style="width: ${pct}%"></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }).join('');

  const artistsCloud = document.getElementById('artistsCloud');
  const artists = [];
  surveyData.forEach(s => {
    if (s.favoriteArtists) {
      s.favoriteArtists.split(',').map(a => a.trim()).filter(Boolean).forEach(a => artists.push(a));
    }
  });

  if (artists.length === 0) {
    artistsCloud.innerHTML = '<span class="muted small">Ще не вказано виконавців</span>';
  } else {
    const uniqueArtists = [...new Set(artists)];
    artistsCloud.innerHTML = uniqueArtists.map(a => `<span class="tag">${escapeHtml(a)}</span>`).join('');
  }
}

// ================= КРИПТОГРАФІЯ (ШИФРУВАННЯ ТОКЕНА ПАРОЛЕМ) =================

async function sha256Hex(text) {
  const data = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function deriveAesKey(password, salt) {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptPayload(payloadObj, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(password, salt);
  const encoded = new TextEncoder().encode(JSON.stringify(payloadObj));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);

  return {
    salt: btoa(String.fromCharCode(...salt)),
    iv: btoa(String.fromCharCode(...iv)),
    data: btoa(String.fromCharCode(...new Uint8Array(ciphertext)))
  };
}

async function decryptPayload(encryptedObj, password) {
  const salt = Uint8Array.from(atob(encryptedObj.salt), c => c.charCodeAt(0));
  const iv = Uint8Array.from(atob(encryptedObj.iv), c => c.charCodeAt(0));
  const data = Uint8Array.from(atob(encryptedObj.data), c => c.charCodeAt(0));
  const key = await deriveAesKey(password, salt);
  const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data);
  return JSON.parse(new TextDecoder().decode(decrypted));
}

// ================= АВТОРИЗАЦІЯ ЗА ЛОГІНОМ І ПАРОЛЕМ =================

function getGithubAuth() {
  const raw = localStorage.getItem('ua_music_gh_auth');
  return raw ? JSON.parse(raw) : null;
}

function checkAdminStatus() {
  const auth = getGithubAuth();
  const dot = document.getElementById('adminStatusDot');
  const loginCard = document.getElementById('adminLoginCard');
  const dashboard = document.getElementById('adminDashboard');

  if (auth && auth.token) {
    dot.classList.add('online');
    loginCard.classList.add('hidden');
    dashboard.classList.remove('hidden');
    document.getElementById('connectedRepoLabel').textContent = `${auth.owner}/${auth.repo} (${auth.branch})`;
    renderAdminPostsList();
  } else {
    dot.classList.remove('online');
    loginCard.classList.remove('hidden');
    dashboard.classList.add('hidden');
  }
}

async function handleAdminLogin(e) {
  e.preventDefault();
  const username = document.getElementById('loginUsername').value.trim();
  const password = document.getElementById('loginPassword').value;
  const errEl = document.getElementById('loginErrorMsg');
  const setupBox = document.getElementById('tokenSetupBox');

  errEl.classList.add('hidden');

  const passHash = await sha256Hex(password);
  if (username !== ADMIN_LOGIN || passHash !== ADMIN_PASS_HASH) {
    errEl.textContent = 'Невірний логін або пароль.';
    errEl.classList.remove('hidden');
    return;
  }

  // Пароль вірний! Пробуємо завантажити зашифрований токен із data/auth.json
  try {
    const authRes = await fetch('data/auth.json?t=' + Date.now());
    if (authRes.ok) {
      const encryptedObj = await authRes.json();
      if (encryptedObj && encryptedObj.data) {
        const decryptedAuth = await decryptPayload(encryptedObj, password);
        localStorage.setItem('ua_music_gh_auth', JSON.stringify(decryptedAuth));
        checkAdminStatus();
        return;
      }
    }
  } catch (err) {
    console.warn('Не вдалося розшифрувати data/auth.json:', err);
  }

  // Якщо data/auth.json ще не створено (перший вхід), відкриваємо форму прив'язки токена
  sessionStorage.setItem('temp_admin_pass', password);
  setupBox.classList.remove('hidden');
  errEl.className = 'alert alert-success';
  errEl.textContent = 'Логін і пароль підтверджено! Залишився один крок нижче — прив\'язати токен GitHub (один раз).';
  errEl.classList.remove('hidden');
}

async function setupEncryptedToken(e) {
  e.preventDefault();
  const btn = document.getElementById('setupBtn');
  const errEl = document.getElementById('loginErrorMsg');
  const password = sessionStorage.getItem('temp_admin_pass');

  if (!password) {
    alert('Сесія застаріла. Введіть логін і пароль ще раз.');
    return;
  }

  const auth = {
    owner: document.getElementById('setupOwner').value.trim(),
    repo: document.getElementById('setupRepo').value.trim(),
    branch: document.getElementById('setupBranch').value.trim() || 'main',
    token: document.getElementById('setupToken').value.trim()
  };

  btn.disabled = true;
  btn.textContent = 'Шифруємо та зберігаємо в репозиторій...';

  try {
    const encryptedObj = await encryptPayload(auth, password);
    await updateGithubJsonFile(
      auth,
      'data/auth.json',
      encryptedObj,
      'Налаштовано зашифрований доступ адміністратора'
    );

    localStorage.setItem('ua_music_gh_auth', JSON.stringify(auth));
    sessionStorage.removeItem('temp_admin_pass');
    document.getElementById('tokenSetupBox').classList.add('hidden');
    checkAdminStatus();
  } catch (err) {
    errEl.className = 'alert alert-error';
    errEl.textContent = 'Помилка підключення до GitHub: ' + err.message;
    errEl.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Зашифрувати токен і зберегти в GitHub';
  }
}

function logoutGithub() {
  localStorage.removeItem('ua_music_gh_auth');
  checkAdminStatus();
}

// Універсальна функція оновлення JSON-файлу в репозиторії через GitHub REST API
async function updateGithubJsonFile(auth, filePath, newJsonObject, commitMessage) {
  const apiUrl = `https://api.github.com/repos/${auth.owner}/${auth.repo}/contents/${filePath}`;

  let sha = null;
  const getRes = await fetch(`${apiUrl}?ref=${auth.branch}`, {
    headers: {
      'Authorization': `Bearer ${auth.token}`,
      'Accept': 'application/vnd.github+json'
    }
  });

  if (getRes.ok) {
    const fileInfo = await getRes.json();
    sha = fileInfo.sha;
  } else if (getRes.status !== 404) {
    const errData = await getRes.json();
    throw new Error(errData.message || 'Помилка доступу до GitHub API');
  }

  const jsonString = JSON.stringify(newJsonObject, null, 2);
  const base64Content = btoa(unescape(encodeURIComponent(jsonString)));

  const body = {
    message: commitMessage,
    content: base64Content,
    branch: auth.branch
  };
  if (sha) body.sha = sha;

  const putRes = await fetch(apiUrl, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${auth.token}`,
      'Accept': 'application/vnd.github+json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });

  if (!putRes.ok) {
    const errData = await putRes.json();
    throw new Error(errData.message || 'Не вдалося зберегти файл у репозиторій');
  }

  return await putRes.json();
}

// Публікація нового поста
async function publishPostToGithub(e) {
  e.preventDefault();
  const auth = getGithubAuth();
  if (!auth) return;

  const btn = document.getElementById('publishBtn');
  const statusEl = document.getElementById('publishStatus');

  btn.disabled = true;
  btn.textContent = 'Зберігаємо коміт у GitHub...';
  statusEl.classList.add('hidden');

  const newPost = {
    id: 'post_' + Date.now(),
    category: document.getElementById('postCategory').value,
    title: document.getElementById('postTitle').value.trim(),
    excerpt: document.getElementById('postExcerpt').value.trim(),
    youtubeUrl: document.getElementById('postYoutube').value.trim(),
    tags: document.getElementById('postTags').value
      .split(',')
      .map(t => t.trim())
      .filter(Boolean),
    content: document.getElementById('postContent').value.trim(),
    date: new Date().toISOString().split('T')[0]
  };

  const updatedPosts = [newPost, ...postsData];

  try {
    await updateGithubJsonFile(
      auth,
      'data/posts.json',
      updatedPosts,
      `Новий пост у блозі: ${newPost.title}`
    );

    postsData = updatedPosts;
    document.getElementById('newPostForm').reset();
    renderPosts();
    renderAdminPostsList();

    statusEl.className = 'alert alert-success';
    statusEl.textContent = 'Готово! Статтю збережено в GitHub. Через ~30 секунд GitHub Pages оновить сайт для всіх читачів.';
    statusEl.classList.remove('hidden');
  } catch (err) {
    statusEl.className = 'alert alert-error';
    statusEl.textContent = 'Помилка збереження: ' + err.message;
    statusEl.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Опублікувати та зберегти в GitHub';
  }
}

// Видалення поста
async function deletePostFromGithub(postId) {
  if (!confirm('Видалити цю публікацію з репозиторію?')) return;
  const auth = getGithubAuth();
  if (!auth) return;

  const updatedPosts = postsData.filter(p => p.id !== postId);

  try {
    await updateGithubJsonFile(
      auth,
      'data/posts.json',
      updatedPosts,
      `Видалено публікацію (${postId})`
    );
    postsData = updatedPosts;
    renderPosts();
    renderAdminPostsList();
  } catch (err) {
    alert('Помилка видалення: ' + err.message);
  }
}

function renderAdminPostsList() {
  const listEl = document.getElementById('adminPostsList');
  if (!listEl) return;

  if (postsData.length === 0) {
    listEl.innerHTML = '<p class="muted small">Публікацій поки немає.</p>';
    return;
  }

  listEl.innerHTML = postsData.map(p => `
    <div class="admin-post-item">
      <div>
        <div class="admin-post-item-title">${escapeHtml(p.title)}</div>
        <div class="muted small">${CATEGORY_LABELS[p.category] || p.category} • ${p.date}</div>
      </div>
      <button class="btn btn-danger" onclick="deletePostFromGithub('${p.id}')">Видалити</button>
    </div>
  `).join('');
}

async function syncFromGithub() {
  await loadInitialData();
  renderPosts();
  renderSurveyStats();
  renderAdminPostsList();
  alert('Дані синхронізовано з репозиторієм!');
}

function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
