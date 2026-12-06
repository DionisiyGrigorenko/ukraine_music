// Налаштування входу адміністратора
const ADMIN_LOGIN = 'Music Lab';
// SHA-256 хеш пароля Music_Lab2026
const ADMIN_PASS_HASH = 'fb25e1ca518558d67114621accf6c42d946e8bb16ac20a3f3fa289f810bba125';

let currentTab = 'home';
let postsData = [];
let surveyData = [];
let pagesData = [];

// Тимчасовий стан вибраних файлів зображень (base64 без префікса)
const pendingImageFiles = {
  post: null, // { base64, ext, previewUrl }
  page: null
};

const BASE_CATEGORY_LABELS = {
  bands: 'Гурти та виконавці',
  platforms: 'Платформи',
  research: 'Аналітика'
};

function getCategoryLabel(catKey) {
  if (BASE_CATEGORY_LABELS[catKey]) return BASE_CATEGORY_LABELS[catKey];
  const customPage = pagesData.find(p => p.id === catKey);
  return customPage ? customPage.menuTitle : 'Матеріал';
}

// Ініціалізація при завантаженні сторінки
document.addEventListener('DOMContentLoaded', async () => {
  checkAdminStatus();
  await loadInitialData();
  renderCustomNavigation();
  updatePostCategorySelect();
  renderPosts();
  renderSurveyStats();
  renderAdminPostsList();
  renderAdminPagesList();
});

// Завантаження даних із data/posts.json, data/surveys.json та data/pages.json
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
    const pagesRes = await fetch('data/pages.json?t=' + Date.now());
    if (pagesRes.ok) {
      pagesData = await pagesRes.json();
    }
  } catch (e) {
    console.warn('Файл data/pages.json ще не створений або порожній', e);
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

// ================= РОБОТА ІЗ ЗОБРАЖЕННЯМИ (URL АБО ФАЙЛ) =================

function handleImageUrlPreview(target) {
  const urlInput = document.getElementById(target === 'post' ? 'postImageUrl' : 'pageImageUrl');
  const fileInput = document.getElementById(target === 'post' ? 'postImageFile' : 'pageImageFile');
  const previewBox = document.getElementById(target === 'post' ? 'postImagePreviewBox' : 'pageImagePreviewBox');
  const previewImg = document.getElementById(target === 'post' ? 'postImagePreviewImg' : 'pageImagePreviewImg');

  const url = urlInput.value.trim();
  if (url) {
    pendingImageFiles[target] = null;
    if (fileInput) fileInput.value = '';
    previewImg.src = url;
    previewBox.classList.remove('hidden');
  } else if (!pendingImageFiles[target]) {
    previewBox.classList.add('hidden');
  }
}

async function handleImageFileSelect(event, target) {
  const file = event.target.files?.[0];
  if (!file) return;

  const urlInput = document.getElementById(target === 'post' ? 'postImageUrl' : 'pageImageUrl');
  const previewBox = document.getElementById(target === 'post' ? 'postImagePreviewBox' : 'pageImagePreviewBox');
  const previewImg = document.getElementById(target === 'post' ? 'postImagePreviewImg' : 'pageImagePreviewImg');

  try {
    // Оптимізуємо розмір зображення у браузері (макс. ширина 1400px), щоб швидко вантажилось
    const compressedDataUrl = await compressImageFile(file, 1400, 0.85);
    const base64Clean = compressedDataUrl.split(',')[1];

    pendingImageFiles[target] = {
      base64: base64Clean,
      ext: 'jpg',
      previewUrl: compressedDataUrl
    };

    if (urlInput) urlInput.value = '';
    previewImg.src = compressedDataUrl;
    previewBox.classList.remove('hidden');
  } catch (err) {
    alert('Не вдалося обробити зображення: ' + err.message);
  }
}

function clearSelectedImage(target) {
  pendingImageFiles[target] = null;
  const urlInput = document.getElementById(target === 'post' ? 'postImageUrl' : 'pageImageUrl');
  const fileInput = document.getElementById(target === 'post' ? 'postImageFile' : 'pageImageFile');
  const previewBox = document.getElementById(target === 'post' ? 'postImagePreviewBox' : 'pageImagePreviewBox');
  const previewImg = document.getElementById(target === 'post' ? 'postImagePreviewImg' : 'pageImagePreviewImg');

  if (urlInput) urlInput.value = '';
  if (fileInput) fileInput.value = '';
  if (previewImg) previewImg.src = '';
  if (previewBox) previewBox.classList.add('hidden');
}

function compressImageFile(file, maxWidth = 1400, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Помилка читання файлу зображення'));
      img.src = e.target.result;
    };
    reader.onerror = () => reject(new Error('Помилка завантаження файлу'));
    reader.readAsDataURL(file);
  });
}

// Завантаження бінарного зображення (base64) у папку images/ репозиторію GitHub
async function uploadImageToGithub(auth, fileObj, prefixName) {
  const fileName = `images/${prefixName}_${Date.now()}.${fileObj.ext}`;
  const apiUrl = `https://api.github.com/repos/${auth.owner}/${auth.repo}/contents/${fileName}`;

  const putRes = await fetch(apiUrl, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${auth.token}`,
      'Accept': 'application/vnd.github+json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      message: `Завантажено зображення: ${fileName}`,
      content: fileObj.base64,
      branch: auth.branch
    })
  });

  if (!putRes.ok) {
    const errData = await putRes.json();
    throw new Error(errData.message || 'Не вдалося завантажити зображення у GitHub');
  }

  // Повертаємо відносний шлях для GitHub Pages
  return fileName;
}

// ================= НАВІГАЦІЯ ТА РЕНДЕР =================

function renderCustomNavigation() {
  const container = document.getElementById('customNavLinks');
  if (!container) return;

  container.innerHTML = pagesData.map(page => `
    <button class="nav-btn ${currentTab === page.id ? 'active' : ''}" data-tab="${page.id}" onclick="switchTab('${page.id}')">
      ${escapeHtml(page.menuTitle)}
    </button>
  `).join('');
}

function updatePostCategorySelect() {
  const select = document.getElementById('postCategory');
  if (!select) return;

  const baseOptions = `
    <option value="bands">Гурти та виконавці</option>
    <option value="platforms">Платформи та алгоритми</option>
    <option value="research">Аналітика та тренди</option>
  `;

  const customOptions = pagesData
    .filter(p => p.allowPosts !== false)
    .map(p => `<option value="${p.id}">Сторінка: ${escapeHtml(p.menuTitle)}</option>`)
    .join('');

  select.innerHTML = baseOptions + customOptions;
}

function switchTab(tab) {
  currentTab = tab;

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });

  const hero = document.getElementById('heroBanner');
  const feedView = document.getElementById('feedView');
  const customPageView = document.getElementById('customPageView');
  const surveyView = document.getElementById('surveyView');
  const adminView = document.getElementById('adminView');

  hero.classList.toggle('hidden', tab !== 'home');
  feedView.classList.add('hidden');
  customPageView.classList.add('hidden');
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
  } else {
    const customPage = pagesData.find(p => p.id === tab);
    if (customPage) {
      openCustomPage(customPage);
    }
  }
}

function openCustomPage(page) {
  const view = document.getElementById('customPageView');
  view.classList.remove('hidden');

  document.getElementById('customPageBadge').textContent = page.menuTitle;
  document.getElementById('customPageDate').textContent = page.date || '';
  document.getElementById('customPageTitle').textContent = page.fullTitle;
  document.getElementById('customPageSubtitle').textContent = page.subtitle || '';
  document.getElementById('customPageBody').textContent = page.content;

  const imgBox = document.getElementById('customPageImageBox');
  imgBox.innerHTML = page.imageUrl
    ? `<img src="${escapeHtml(page.imageUrl)}" alt="${escapeHtml(page.fullTitle)}" class="article-cover-full" />`
    : '';

  const videoBox = document.getElementById('customPageVideo');
  const ytEmbed = getYoutubeEmbedUrl(page.youtubeUrl);
  videoBox.innerHTML = ytEmbed
    ? `<div class="video-embed"><iframe src="${ytEmbed}" allowfullscreen></iframe></div>`
    : '';

  const postsBlock = document.getElementById('customPagePostsBlock');
  const postsGrid = document.getElementById('customPagePostsGrid');
  const pagePosts = postsData.filter(p => p.category === page.id);

  if (page.allowPosts !== false && pagePosts.length > 0) {
    postsBlock.classList.remove('hidden');
    postsGrid.innerHTML = pagePosts.map(post => renderPostCardHtml(post)).join('');
  } else {
    postsBlock.classList.add('hidden');
    postsGrid.innerHTML = '';
  }
}

function renderPostCardHtml(post) {
  const badgeClass = ['bands', 'platforms', 'research'].includes(post.category)
    ? `cat-${post.category}`
    : 'cat-platforms';

  return `
    <article class="post-card" onclick="openPostModal('${post.id}')">
      <div>
        ${post.imageUrl ? `<img src="${escapeHtml(post.imageUrl)}" alt="${escapeHtml(post.title)}" class="post-cover-thumb" loading="lazy" />` : ''}
        <div class="post-meta">
          <span class="cat-badge ${badgeClass}">${escapeHtml(getCategoryLabel(post.category))}</span>
          <span class="muted">${post.date}</span>
        </div>
        <h3>${escapeHtml(post.title)}</h3>
        <p>${escapeHtml(post.excerpt)}</p>
      </div>
      <div class="post-tags">
        ${(post.tags || []).map(tag => `<span class="tag">#${escapeHtml(tag)}</span>`).join('')}
      </div>
    </article>
  `;
}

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

  grid.innerHTML = filtered.map(post => renderPostCardHtml(post)).join('');
}

function openPostModal(id) {
  const post = postsData.find(p => p.id === id);
  if (!post) return;

  const ytEmbed = getYoutubeEmbedUrl(post.youtubeUrl);
  const badgeClass = ['bands', 'platforms', 'research'].includes(post.category)
    ? `cat-${post.category}`
    : 'cat-platforms';

  document.getElementById('modalBody').innerHTML = `
    <div class="post-meta" style="margin-right: 36px;">
      <span class="cat-badge ${badgeClass}">${escapeHtml(getCategoryLabel(post.category))}</span>
      <span class="muted">${post.date}</span>
    </div>
    <h2 style="font-size: 24px; margin-bottom: 12px;">${escapeHtml(post.title)}</h2>
    <div class="post-tags" style="margin-bottom: 16px;">
      ${(post.tags || []).map(tag => `<span class="tag">#${escapeHtml(tag)}</span>`).join('')}
    </div>
    ${post.imageUrl ? `<img src="${escapeHtml(post.imageUrl)}" alt="${escapeHtml(post.title)}" class="article-cover-full" />` : ''}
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
    renderAdminPagesList();
  } else {
    dot.classList.remove('online');
    loginCard.classList.remove('hidden');
    dashboard.classList.add('hidden');
  }
}

function switchAdminSubTab(subTab) {
  const postsPanel = document.getElementById('adminPostsPanel');
  const pagesPanel = document.getElementById('adminPagesPanel');
  const postsBtn = document.getElementById('subTabPostsBtn');
  const pagesBtn = document.getElementById('subTabPagesBtn');

  if (subTab === 'posts') {
    postsPanel.classList.remove('hidden');
    pagesPanel.classList.add('hidden');
    postsBtn.className = 'btn btn-primary';
    pagesBtn.className = 'btn btn-secondary';
  } else {
    postsPanel.classList.add('hidden');
    pagesPanel.classList.remove('hidden');
    postsBtn.className = 'btn btn-secondary';
    pagesBtn.className = 'btn btn-primary';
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

// ================= КЕРУВАННЯ ПОСТАМИ =================

async function publishPostToGithub(e) {
  e.preventDefault();
  const auth = getGithubAuth();
  if (!auth) return;

  const btn = document.getElementById('publishBtn');
  const statusEl = document.getElementById('publishStatus');

  btn.disabled = true;
  statusEl.classList.add('hidden');

  try {
    let finalImageUrl = document.getElementById('postImageUrl').value.trim();

    // Якщо вибрано файл з пристрою — завантажуємо його у папку images/ в GitHub
    if (pendingImageFiles.post) {
      btn.textContent = 'Завантажуємо зображення у GitHub...';
      finalImageUrl = await uploadImageToGithub(auth, pendingImageFiles.post, 'post');
    }

    btn.textContent = 'Зберігаємо статтю в репозиторій...';

    const newPost = {
      id: 'post_' + Date.now(),
      category: document.getElementById('postCategory').value,
      title: document.getElementById('postTitle').value.trim(),
      imageUrl: finalImageUrl,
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

    await updateGithubJsonFile(
      auth,
      'data/posts.json',
      updatedPosts,
      `Новий пост у блозі: ${newPost.title}`
    );

    postsData = updatedPosts;
    document.getElementById('newPostForm').reset();
    clearSelectedImage('post');
    renderPosts();
    renderAdminPostsList();

    statusEl.className = 'alert alert-success';
    statusEl.textContent = 'Готово! Статтю та зображення збережено в GitHub. Через ~30 секунд сайт оновиться для всіх читачів.';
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
        <div class="muted small">${escapeHtml(getCategoryLabel(p.category))} • ${p.date} ${p.imageUrl ? '• 🖼️ з фото' : ''}</div>
      </div>
      <button class="btn btn-danger" onclick="deletePostFromGithub('${p.id}')">Видалити</button>
    </div>
  `).join('');
}

// ================= КЕРУВАННЯ СТОРІНКАМИ (ВКЛАДКАМИ МЕНЮ) =================

async function createPageToGithub(e) {
  e.preventDefault();
  const auth = getGithubAuth();
  if (!auth) return;

  const btn = document.getElementById('createPageBtn');
  const statusEl = document.getElementById('pageStatus');

  btn.disabled = true;
  statusEl.classList.add('hidden');

  try {
    let finalImageUrl = document.getElementById('pageImageUrl').value.trim();

    if (pendingImageFiles.page) {
      btn.textContent = 'Завантажуємо зображення сторінки у GitHub...';
      finalImageUrl = await uploadImageToGithub(auth, pendingImageFiles.page, 'page');
    }

    btn.textContent = 'Створюємо сторінку та коміт у GitHub...';

    const newPage = {
      id: 'page_' + Date.now(),
      menuTitle: document.getElementById('pageMenuTitle').value.trim(),
      fullTitle: document.getElementById('pageFullTitle').value.trim(),
      subtitle: document.getElementById('pageSubtitle').value.trim(),
      imageUrl: finalImageUrl,
      youtubeUrl: document.getElementById('pageYoutube').value.trim(),
      content: document.getElementById('pageContent').value.trim(),
      allowPosts: document.getElementById('pageAllowPosts').checked,
      date: new Date().toISOString().split('T')[0]
    };

    const updatedPages = [...pagesData, newPage];

    await updateGithubJsonFile(
      auth,
      'data/pages.json',
      updatedPages,
      `Створено нову сторінку сайту: ${newPage.menuTitle}`
    );

    pagesData = updatedPages;
    document.getElementById('newPageForm').reset();
    document.getElementById('pageAllowPosts').checked = true;
    clearSelectedImage('page');

    renderCustomNavigation();
    updatePostCategorySelect();
    renderAdminPagesList();

    statusEl.className = 'alert alert-success';
    statusEl.textContent = `Сторінку «${newPage.menuTitle}» створено! Кнопка вже з'явилася у верхньому меню та збережена в data/pages.json.`;
    statusEl.classList.remove('hidden');
  } catch (err) {
    statusEl.className = 'alert alert-error';
    statusEl.textContent = 'Помилка створення сторінки: ' + err.message;
    statusEl.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Створити сторінку та зберегти в GitHub';
  }
}

async function deletePageFromGithub(pageId) {
  if (!confirm('Видалити цю сторінку з меню та репозиторію?')) return;
  const auth = getGithubAuth();
  if (!auth) return;

  const updatedPages = pagesData.filter(p => p.id !== pageId);

  try {
    await updateGithubJsonFile(
      auth,
      'data/pages.json',
      updatedPages,
      `Видалено сторінку сайту (${pageId})`
    );
    pagesData = updatedPages;
    renderCustomNavigation();
    updatePostCategorySelect();
    renderAdminPagesList();
  } catch (err) {
    alert('Помилка видалення сторінки: ' + err.message);
  }
}

function renderAdminPagesList() {
  const listEl = document.getElementById('adminPagesList');
  if (!listEl) return;

  if (pagesData.length === 0) {
    listEl.innerHTML = '<p class="muted small">Користувацьких сторінок ще немає. Створіть першу зліва!</p>';
    return;
  }

  listEl.innerHTML = pagesData.map(p => `
    <div class="admin-post-item">
      <div>
        <div class="admin-post-item-title">${escapeHtml(p.menuTitle)}</div>
        <div class="muted small">${escapeHtml(p.fullTitle)} • ${p.date} ${p.imageUrl ? '• 🖼️ з фото' : ''}</div>
      </div>
      <div style="display: flex; gap: 6px;">
        <button class="btn btn-secondary" onclick="switchTab('${p.id}')">Відкрити</button>
        <button class="btn btn-danger" onclick="deletePageFromGithub('${p.id}')">Видалити</button>
      </div>
    </div>
  `).join('');
}

async function syncFromGithub() {
  await loadInitialData();
  renderCustomNavigation();
  updatePostCategorySelect();
  renderPosts();
  renderSurveyStats();
  renderAdminPostsList();
  renderAdminPagesList();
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
