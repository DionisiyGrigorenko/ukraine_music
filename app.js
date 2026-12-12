// Google Apps Script Web App для синхронізації відгуків із Google Таблицею
const GOOGLE_SHEETS_FEEDBACK_URL = 'https://script.google.com/macros/s/AKfycbyOsbGwQR8drG64mKGkRFKO8flOlEAclJAaBa91gZBE44z3tW1YY5x1eQ4moiagPauILQ/exec';

// Налаштування входу адміністратора
const ADMIN_LOGIN = 'Music Lab';
// SHA-256 хеш пароля Music_Lab2026
const ADMIN_PASS_HASH = 'fb25e1ca518558d67114621accf6c42d946e8bb16ac20a3f3fa289f810bba125';

let currentTab = 'home';
let selectedTagFilter = '';
let showSavedOnly = false;
let savedPostIds = JSON.parse(localStorage.getItem('ua_music_saved_posts') || '[]');
let selectedArtistGenre = '';
let surveyCrossFilter = null;
let chartsData = null;

function isPostSaved(postId) {
  return savedPostIds.includes(String(postId));
}

function toggleBookmark(postId, event) {
  if (event) event.stopPropagation();
  const idStr = String(postId);
  if (savedPostIds.includes(idStr)) {
    savedPostIds = savedPostIds.filter(id => id !== idStr);
  } else {
    savedPostIds.push(idStr);
  }
  localStorage.setItem('ua_music_saved_posts', JSON.stringify(savedPostIds));
  renderTagFilterBar();
  renderPosts();

  const modalBtn = document.getElementById('modalBookmarkBtn');
  if (modalBtn && modalBtn.dataset.postId === idStr) {
    const saved = isPostSaved(idStr);
    modalBtn.classList.toggle('saved', saved);
    modalBtn.innerHTML = saved ? '★ Збережено' : '☆ Зберегти';
  }
}

function toggleSavedFilter() {
  showSavedOnly = !showSavedOnly;
  renderTagFilterBar();
  renderPosts();
}

function estimateReadTime(text) {
  const words = (text || '').trim().split(/\s+/).filter(Boolean).length;
  const mins = Math.max(1, Math.round(words / 180));
  return `${mins} хв читання`;
}

function copyShareUrl(customHash = '') {
  const baseUrl = window.location.origin + window.location.pathname + (customHash || window.location.hash);
  navigator.clipboard?.writeText(baseUrl).then(() => {
    const toast = document.getElementById('copyToast');
    if (toast) {
      toast.classList.remove('hidden');
      setTimeout(() => toast.classList.add('hidden'), 2200);
    }
  });
}

function setTagFilter(tag) {
  selectedTagFilter = selectedTagFilter === tag ? '' : tag;
  renderTagFilterBar();
  renderPosts();
}

function renderTagFilterBar() {
  const bar = document.getElementById('tagFilterBar');
  if (!bar) return;

  const relevantPosts = postsData.filter(p => currentTab === 'home' || p.category === currentTab);
  const tagCounts = {};
  relevantPosts.forEach(p => {
    (p.tags || []).forEach(t => {
      const clean = t.trim();
      if (clean) tagCounts[clean] = (tagCounts[clean] || 0) + 1;
    });
  });

  const topTags = Object.entries(tagCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([tag]) => tag);

  const savedCount = savedPostIds.length;
  const savedChipHtml = `
    <button type="button" class="filter-chip filter-chip-saved ${showSavedOnly ? 'active' : ''}" onclick="toggleSavedFilter()">
      ★ Збережені (${savedCount})
    </button>
  `;

  if (topTags.length === 0 && savedCount === 0) {
    bar.innerHTML = '';
    return;
  }

  bar.innerHTML = `
    <button type="button" class="filter-chip ${selectedTagFilter === '' && !showSavedOnly ? 'active' : ''}" onclick="showSavedOnly = false; setTagFilter('')">Усі теми</button>
    ${savedChipHtml}
    ${topTags.map(tag => `
      <button type="button" class="filter-chip ${selectedTagFilter === tag ? 'active' : ''}" onclick="setTagFilter('${escapeHtml(tag)}')">#${escapeHtml(tag)}</button>
    `).join('')}
  `;
}
let postsData = [];
let artistsData = [];
let surveyData = [];
let pagesData = [];
let feedbackData = [];

const pendingImageFiles = {
  post: null,
  page: null,
  artist: null
};

const BASE_CATEGORY_LABELS = {
  bands: 'Сцена та гурти',
  platforms: 'Стрімінги',
  research: 'Аналітика'
};


// ==================== ДОСТУПНІСТЬ (ACCESSIBILITY) ====================

const DEFAULT_A11Y_STATE = {
  scale: '100',
  contrast: 'normal',
  readableFont: false,
  wideSpacing: false,
  highlightLinks: false,
  reduceMotion: false
};

let a11yState = { ...DEFAULT_A11Y_STATE };

function initA11y() {
  try {
    const saved = JSON.parse(localStorage.getItem('ua_music_a11y') || 'null');
    if (saved) a11yState = { ...DEFAULT_A11Y_STATE, ...saved };
  } catch (e) {}
  applyA11ySettings();
}

function saveA11ySettings() {
  localStorage.setItem('ua_music_a11y', JSON.stringify(a11yState));
}

function applyA11ySettings() {
  const html = document.documentElement;
  html.setAttribute('data-a11y-scale', a11yState.scale);
  html.setAttribute('data-a11y-contrast', a11yState.contrast);
  html.setAttribute('data-a11y-readable', String(Boolean(a11yState.readableFont)));
  html.setAttribute('data-a11y-spacing', String(Boolean(a11yState.wideSpacing)));
  html.setAttribute('data-a11y-links', String(Boolean(a11yState.highlightLinks)));
  html.setAttribute('data-a11y-motion', String(Boolean(a11yState.reduceMotion)));

  document.querySelectorAll('[data-a11y-scale]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.a11yScale === a11yState.scale);
  });
  document.querySelectorAll('[data-a11y-contrast]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.a11yContrast === a11yState.contrast);
  });

  const rf = document.getElementById('a11yReadableFont');
  const ws = document.getElementById('a11yWideSpacing');
  const hl = document.getElementById('a11yHighlightLinks');
  const rm = document.getElementById('a11yReduceMotion');
  if (rf) rf.checked = Boolean(a11yState.readableFont);
  if (ws) ws.checked = Boolean(a11yState.wideSpacing);
  if (hl) hl.checked = Boolean(a11yState.highlightLinks);
  if (rm) rm.checked = Boolean(a11yState.reduceMotion);
}

function toggleA11yPanel() {
  const panel = document.getElementById('a11yPanel');
  const btn = document.getElementById('a11yToggleBtn');
  if (!panel) return;
  const isHidden = panel.classList.toggle('hidden');
  if (btn) btn.setAttribute('aria-expanded', String(!isHidden));
}

function closeA11yPanel() {
  const panel = document.getElementById('a11yPanel');
  const btn = document.getElementById('a11yToggleBtn');
  if (panel) panel.classList.add('hidden');
  if (btn) btn.setAttribute('aria-expanded', 'false');
}

function setA11yFontScale(scale) {
  a11yState.scale = scale;
  saveA11ySettings();
  applyA11ySettings();
}

function setA11yContrast(contrast) {
  a11yState.contrast = contrast;
  saveA11ySettings();
  applyA11ySettings();
}

function toggleA11yOption(key, value) {
  a11yState[key] = Boolean(value);
  saveA11ySettings();
  applyA11ySettings();
}

function resetA11ySettings() {
  a11yState = { ...DEFAULT_A11Y_STATE };
  saveA11ySettings();
  applyA11ySettings();
}


// ==================== АВТОПЕРЕКЛАД (UA / EN / PL) ====================

const SUPPORTED_LANGS = ['uk', 'en', 'pl'];

function getSavedLanguage() {
  const match = document.cookie.match(/(?:^|;\s*)googtrans=([^;]*)/);
  if (match && match[1]) {
    const parts = decodeURIComponent(match[1]).split('/');
    const target = parts[parts.length - 1];
    if (SUPPORTED_LANGS.includes(target)) return target;
  }
  const stored = localStorage.getItem('ua_music_lang');
  return SUPPORTED_LANGS.includes(stored) ? stored : 'uk';
}

function updateLangButtonsUI(lang) {
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.lang === lang);
  });
}

function setGoogTransCookie(lang) {
  const val = lang === 'uk' ? '' : `/uk/${lang}`;
  const expires = lang === 'uk' ? 'Thu, 01 Jan 1970 00:00:00 GMT' : '';
  const expAttr = expires ? `; expires=${expires}` : '';

  document.cookie = `googtrans=${val}; path=/${expAttr}`;
  const host = window.location.hostname;
  if (host && host !== 'localhost' && !/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    document.cookie = `googtrans=${val}; path=/; domain=.${host}${expAttr}`;
  }
}

function ensureGoogleTranslateLoaded() {
  if (document.getElementById('google-translate-script')) return;
  const script = document.createElement('script');
  script.id = 'google-translate-script';
  script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
  script.async = true;
  document.body.appendChild(script);
}

function setSiteLanguage(lang) {
  if (!SUPPORTED_LANGS.includes(lang)) return;
  localStorage.setItem('ua_music_lang', lang);
  updateLangButtonsUI(lang);
  setGoogTransCookie(lang);

  if (lang === 'uk') {
    const combo = document.querySelector('.goog-te-combo');
    if (combo) {
      combo.value = 'uk';
      combo.dispatchEvent(new Event('change'));
    }
    setTimeout(() => window.location.reload(), 80);
    return;
  }

  ensureGoogleTranslateLoaded();
  const combo = document.querySelector('.goog-te-combo');
  if (combo) {
    combo.value = lang;
    combo.dispatchEvent(new Event('change'));
  } else {
    setTimeout(() => {
      const delayedCombo = document.querySelector('.goog-te-combo');
      if (delayedCombo) {
        delayedCombo.value = lang;
        delayedCombo.dispatchEvent(new Event('change'));
      } else {
        window.location.reload();
      }
    }, 650);
  }
}

window.googleTranslateElementInit = function () {
  if (!window.google || !window.google.translate) return;
  new window.google.translate.TranslateElement(
    {
      pageLanguage: 'uk',
      includedLanguages: 'uk,en,pl',
      autoDisplay: false
    },
    'google_translate_element'
  );

  const activeLang = getSavedLanguage();
  updateLangButtonsUI(activeLang);
  if (activeLang !== 'uk') {
    setTimeout(() => {
      const combo = document.querySelector('.goog-te-combo');
      if (combo && combo.value !== activeLang) {
        combo.value = activeLang;
        combo.dispatchEvent(new Event('change'));
      }
    }, 350);
  }
};

function initAutoTranslate() {
  const savedLang = getSavedLanguage();
  updateLangButtonsUI(savedLang);
  if (savedLang !== 'uk') {
    setGoogTransCookie(savedLang);
    ensureGoogleTranslateLoaded();
  }
}

// ==================== ТЕМА (СВІТЛА / ТЕМНА) ====================

function initTheme() {
  const savedTheme = localStorage.getItem('ua_music_theme') || 'dark';
  applyTheme(savedTheme);
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('ua_music_theme', theme);
  const iconEl = document.getElementById('themeIcon');
  if (iconEl) {
    iconEl.textContent = theme === 'dark' ? 'Світла' : 'Темна';
  }
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  applyTheme(current === 'dark' ? 'light' : 'dark');
}

// ==================== ІНІЦІАЛІЗАЦІЯ ====================

function getCategoryLabel(catKey) {
  if (BASE_CATEGORY_LABELS[catKey]) return BASE_CATEGORY_LABELS[catKey];
  const customPage = pagesData.find(p => p.id === catKey);
  return customPage ? customPage.menuTitle : 'Матеріал';
}

let isRestoringFromUrl = false;
const ROUTE_STORAGE_KEY = 'pum_media_active_route_v1';

function getRouteFromHash() {
  const rawHash = window.location.hash.replace(/^#/, '').trim();
  if (!rawHash) return null;
  if (rawHash.startsWith('post=')) {
    const parts = rawHash.split('&');
    const postId = decodeURIComponent(parts[0].replace('post=', ''));
    const tabPart = parts.find(p => p.startsWith('tab='));
    const tab = tabPart ? decodeURIComponent(tabPart.replace('tab=', '')) : currentTab || 'home';
    return { tab, postId };
  }
  return { tab: decodeURIComponent(rawHash), postId: null };
}

function saveActiveRouteState(tab, postId = null) {
  const state = {
    tab: tab || currentTab || 'home',
    postId: postId ? String(postId) : null,
    tagFilter: selectedTagFilter || '',
    artistGenre: selectedArtistGenre || '',
    showSavedOnly: Boolean(showSavedOnly),
    surveyCrossFilter: surveyCrossFilter || null,
    updatedAt: Date.now()
  };
  try {
    sessionStorage.setItem(ROUTE_STORAGE_KEY, JSON.stringify(state));
  } catch (e) {}
}

function readSavedRouteState() {
  try {
    const raw = sessionStorage.getItem(ROUTE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function updateUrlHash(tab, postId = null) {
  const normalizedTab = tab || 'home';
  saveActiveRouteState(normalizedTab, postId);

  let newHash = '';
  if (postId) {
    newHash = `#post=${encodeURIComponent(postId)}&tab=${encodeURIComponent(normalizedTab)}`;
  } else if (normalizedTab !== 'home') {
    newHash = `#${encodeURIComponent(normalizedTab)}`;
  }

  if (window.location.hash !== newHash) {
    try {
      if (newHash) {
        history.replaceState(null, '', newHash);
      } else {
        history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    } catch (e) {
      if (newHash) window.location.hash = newHash;
    }
  }
}

function saveScrollPosition() {
  const scrollKey = 'pum_media_scroll_' + (currentTab || 'home');
  try {
    sessionStorage.setItem(scrollKey, String(window.scrollY));
  } catch (e) {}
}

function restoreScrollPosition() {
  const scrollKey = 'pum_media_scroll_' + (currentTab || 'home');
  try {
    const savedY = sessionStorage.getItem(scrollKey);
    if (savedY !== null) {
      requestAnimationFrame(() => {
        window.scrollTo({ top: parseInt(savedY, 10) || 0, behavior: 'instant' });
      });
    }
  } catch (e) {}
}

function updateScrollIndicators() {
  const docHeight = document.documentElement.scrollHeight - window.innerHeight;
  const progress = docHeight > 0 ? Math.min(100, Math.max(0, (window.scrollY / docHeight) * 100)) : 0;
  const bar = document.getElementById('readingProgressBar');
  if (bar) bar.style.width = progress + '%';

  const topBtn = document.getElementById('scrollTopBtn');
  if (topBtn) {
    topBtn.classList.toggle('hidden', window.scrollY < 420);
  }
}

window.addEventListener('scroll', () => {
  updateScrollIndicators();
  if (!isRestoringFromUrl) {
    saveScrollPosition();
  }
}, { passive: true });

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!document.getElementById('postModal')?.classList.contains('hidden')) {
      closePostModal();
    }
    if (!document.getElementById('artistModal')?.classList.contains('hidden')) {
      closeArtistModal();
    }
    if (!document.getElementById('feedbackModal')?.classList.contains('hidden')) {
      closeFeedbackModal();
    }
    if (!document.getElementById('a11yPanel')?.classList.contains('hidden')) {
      closeA11yPanel();
    }
  }
});

window.addEventListener('beforeunload', () => {
  saveScrollPosition();
  const openModalPostId = document.getElementById('postModal')?.dataset?.openPostId || null;
  saveActiveRouteState(currentTab, openModalPostId);
});

window.addEventListener('hashchange', () => {
  if (isRestoringFromUrl) return;
  applyRouteFromHash(false);
});

function applyRouteFromHash(shouldRestoreScroll = true) {
  isRestoringFromUrl = true;
  const hashRoute = getRouteFromHash();
  const savedRoute = readSavedRouteState();
  const route = hashRoute || savedRoute || { tab: 'home', postId: null };

  if (savedRoute && (!hashRoute || hashRoute.tab === savedRoute.tab)) {
    selectedTagFilter = savedRoute.tagFilter || '';
    selectedArtistGenre = savedRoute.artistGenre || '';
    showSavedOnly = Boolean(savedRoute.showSavedOnly);
    surveyCrossFilter = savedRoute.surveyCrossFilter || null;
    const savedBtn = document.getElementById('savedOnlyBtn');
    if (savedBtn) savedBtn.classList.toggle('active', showSavedOnly);
  }

  const validStaticTabs = ['home', 'artists', 'bands', 'analytics', 'survey', 'admin'];
  const isCustomPage = pagesData.some(p => p.id === route.tab);
  const targetTab = (validStaticTabs.includes(route.tab) || isCustomPage) ? route.tab : 'home';

  switchTab(targetTab, {
    skipHashUpdate: true,
    preserveScroll: shouldRestoreScroll,
    preserveFilters: true
  });

  // Синхронізуємо URL-хеш із відновленою вкладкою
  updateUrlHash(targetTab, route.postId || null);

  if (route.postId) {
    openPostModal(route.postId, { skipHashUpdate: true });
  } else {
    const modal = document.getElementById('postModal');
    if (modal) {
      modal.classList.add('hidden');
      delete modal.dataset.openPostId;
    }
  }

  if (shouldRestoreScroll) {
    setTimeout(() => {
      restoreScrollPosition();
      isRestoringFromUrl = false;
    }, 80);
  } else {
    isRestoringFromUrl = false;
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  initTheme();
  initA11y();
  initAutoTranslate();
  checkAdminStatus();
  await loadInitialData();
  refreshAllViews();
  applyRouteFromHash(true);
});

const DEFAULT_PAGES_CATALOG = [
  {
    "id": "interviews",
    "menuTitle": "Інтерв'ю та сцена",
    "fullTitle": "Голоси нової хвилі: розмови з музикантами, саундпродюсерами та організаторами",
    "subtitle": "Пряма мова про студійну кухню, живі тури, роботу з фанами та пошук власного звучання.",
    "imageUrl": "",
    "youtubeUrl": "",
    "content": "За кожним вірусним треком стоять місяці пошуку звуку в домашніх студіях, репетиції у підвалах і десятки виступів у невеликих клубах. У цьому розділі ми фіксуємо історії створення знакових релізів та розбираємо, чим живе незалежна українська сцена просто зараз.",
    "allowPosts": true,
    "date": "2026-12-07"
  }
];

const DEFAULT_POSTS_CATALOG = [{"id":"post_spotify_vs_youtube_ua","category":"research","title":"Spotify проти YouTube Music в Україні: де інді-артисти заробляють та знаходять ядро фанів","imageUrl":"","excerpt":"Порівнюємо дві головні платформи: чому YouTube дає миттєві охоплення, а Spotify будує довгострокову лояльність слухача.","youtubeUrl":"","tags":["Spotify","YouTube Music","стрімінги","аналітика","чарти"],"content":"Для українського музиканта YouTube Music і Spotify виконують дві принципово різні задачі. YouTube працює як головний канал масового відкриття: кліпи, лірик-відео та Shorts швидко приводять нову аудиторію, яка звикла вмикати музику у фоновому режимі або шукати треки за рядком із тексту.\n\nSpotify натомість концентрує більш платоспроможну та кураторську аудиторію. Потрапляння у редакційні плейлисти на кшталт «Новинки щоп'ятниці» або «Інді-хвиля» забезпечує стабільний потік прослуховувань протягом місяців після релізу та відкриває вихід на слухачів у Польщі, Німеччині та країнах Балтії.\n\nОптимальна стратегія релізу у 2026 році поєднує обидва майданчики: візуальний сніпет під YouTube Shorts для першої хвилі трафіку та пресейв-кампанію для запуску рекомендаційних алгоритмів Spotify.","date":"2026-12-07"},{"id":"post_tiktok_shorts_hooks","category":"research","title":"Правило перших 12 секунд: як структура приспіву визначає успіх треку в рекомендаціях","imageUrl":"","excerpt":"Розбираємо на прикладах українських хітів, як монтаж сніпетів та драматургія куплету впливають на дослуховування до кінця.","youtubeUrl":"","tags":["алгоритми","TikTok","YouTube Shorts","продакшен","тренд"],"content":"Алгоритми сучасних стрімінгів оцінюють не лише кількість кліків на старті, а й глибину дослуховування та повторні вмикання (repeat rate). Саме тому в українській музиці змінилася внутрішня драматургія треків.\n\nДовгі інструментальні вступи на 40 секунд поступилися місцем впізнаваному вокальному або мелодійному хуку вже в перші 10–12 секунд композиції. Водночас слухач миттєво відчуває штучність, якщо пісня написана виключно заради одного 15-секундного уривка.\n\nНайкращі результати показують треки, де вірусний фрагмент є органічною кульмінацією повноцінної історії — як це спрацювало у SadSvit, KOLA чи Schmalgauzen.","date":"2026-12-07"}];

const DEFAULT_SURVEYS_CATALOG = [{"id":"srv_1","date":"2026-12-01","age":"18–25 років","youtubeFrequency":"Щодня","share":"Понад 75% (майже вся музика українська)","changeSince2022":"Суттєво зросло — тепер слухаю переважно українське","discovery":["Через YouTube Shorts або тренди TikTok / Instagram Reels","Через автоматичні рекомендації YouTube (головна сторінка, мікси)"],"algorithmImpact":"Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів","favoriteArtists":"SadSvit, Schmalgauzen"},{"id":"srv_2","date":"2026-12-02","age":"18–25 років","youtubeFrequency":"Щодня","share":"Близько 50–75%","changeSince2022":"Трохи зросло — з'явилося більше цікавих українських виконавців","discovery":["Через YouTube Shorts або тренди TikTok / Instagram Reels","За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"],"algorithmImpact":"Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки","favoriteArtists":"ONUKA, ДахаБраха"},{"id":"srv_3","date":"2026-12-03","age":"18–25 років","youtubeFrequency":"Кілька разів на тиждень","share":"Близько 25–50%","changeSince2022":"Суттєво зросло — тепер слухаю переважно українське","discovery":["Через YouTube Shorts або тренди TikTok / Instagram Reels","Цілеспрямовано шукаю конкретних виконавців через пошук"],"algorithmImpact":"Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки","favoriteArtists":"SadSvit, Структура Щастя"},{"id":"srv_4","date":"2026-12-04","age":"18–25 років","youtubeFrequency":"Майже не використовую (слухаю на інших платформах)","share":"Понад 75% (майже вся музика українська)","changeSince2022":"Залишилося без змін (і раніше слухав/ла багато української музики)","discovery":["Через автоматичні рекомендації YouTube (головна сторінка, мікси)"],"algorithmImpact":"Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів","favoriteArtists":"Курган & Agregat, Жадан і Собаки"}];

function readStorageJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorageJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('Помилка запису в localStorage:', e);
  }
}

function debounce(fn, delay = 180) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

const debouncedRenderPosts = debounce(() => renderPosts(), 160);
const debouncedRenderArtists = debounce(() => renderArtists(), 160);
const debouncedRenderTop50 = debounce(() => renderTop50Table(), 160);

function refreshAllViews() {
  renderCustomNavigation();
  updatePostCategorySelect();
  renderPosts();
  populateArtistCityFilter();
  renderArtists();
  renderSurveyStats();
  renderAnalyticsView();
  renderFeedbackList();
  renderAdminPostsList();
  renderAdminArtistsList();
  renderAdminPagesList();
  renderAdminChartsList();
  renderAdminFeedbacksList();
}

async function loadInitialData() {
  const ts = Date.now();
  const endpoints = [
    `data/posts.json?t=${ts}`,
    `data/artists.json?t=${ts}`,
    `data/pages.json?t=${ts}`,
    `data/charts.json?t=${ts}`,
    `data/surveys.json?t=${ts}`,
    `data/feedback.json?t=${ts}`
  ];

  const [postsRes, artistsRes, pagesRes, chartsRes, surveyRes, fbRes] = await Promise.allSettled(
    endpoints.map(url => fetch(url).then(r => (r.ok ? r.json() : null)))
  );

  postsData = (postsRes.status === 'fulfilled' && Array.isArray(postsRes.value) && postsRes.value.length)
    ? postsRes.value
    : [...DEFAULT_POSTS_CATALOG];

  artistsData = (artistsRes.status === 'fulfilled' && Array.isArray(artistsRes.value) && artistsRes.value.length)
    ? artistsRes.value
    : getDefaultArtistsCatalog();

  pagesData = (pagesRes.status === 'fulfilled' && Array.isArray(pagesRes.value))
    ? pagesRes.value
    : [...DEFAULT_PAGES_CATALOG];

  surveyData = (surveyRes.status === 'fulfilled' && Array.isArray(surveyRes.value) && surveyRes.value.length)
    ? surveyRes.value
    : [...DEFAULT_SURVEYS_CATALOG];

  let sheetFeedbacks = [];
  if (GOOGLE_SHEETS_FEEDBACK_URL) {
    try {
      const sheetRes = await fetch(`${GOOGLE_SHEETS_FEEDBACK_URL}?t=${ts}`, { redirect: 'follow' });
      if (sheetRes.ok) {
        const parsedSheet = await sheetRes.json();
        if (Array.isArray(parsedSheet)) {
          sheetFeedbacks = parsedSheet.map(item => ({
            id: String(item.id || ('fb_sheet_' + Math.random().toString(36).slice(2, 8))),
            date: String(item.date || '').slice(0, 10),
            rating: Number(item.rating) || 5,
            author: String(item.author || 'Читач'),
            text: String(item.text || '')
          })).filter(item => item.text.trim().length > 0);
        }
      }
    } catch (err) {
      console.warn('Не вдалося завантажити відгуки з Google Таблиці:', err);
    }
  }

  const staticFb = (fbRes.status === 'fulfilled' && Array.isArray(fbRes.value)) ? fbRes.value : [];
  feedbackData = sheetFeedbacks.length > 0 ? sheetFeedbacks : staticFb;
  if (sheetFeedbacks.length > 0 && staticFb.length > 0) {
    const existingSheetIds = new Set(feedbackData.map(f => String(f.id)));
    staticFb.forEach(sf => {
      if (!existingSheetIds.has(String(sf.id))) feedbackData.push(sf);
    });
  }

  chartsData = (chartsRes.status === 'fulfilled' && chartsRes.value && Array.isArray(chartsRes.value.top50))
    ? chartsRes.value
    : getDefaultChartsFallback();

  const localVotes = readStorageJson('ua_music_local_surveys', []);
  if (localVotes.length > 0) {
    const existingIds = new Set(surveyData.map(s => s.id));
    localVotes.forEach(v => {
      if (!existingIds.has(v.id)) surveyData.push(v);
    });
  }

  const localFeedbacks = readStorageJson('ua_music_local_feedbacks', []);
  if (localFeedbacks.length > 0) {
    const existingFbIds = new Set(feedbackData.map(f => f.id));
    localFeedbacks.forEach(lf => {
      if (!existingFbIds.has(lf.id)) feedbackData.unshift(lf);
    });
  }
}

// ==================== ВІДГУКИ ПРО ПЛАТФОРМУ ====================

async function refreshFeedbacksFromSheet(btnEl) {
  if (!GOOGLE_SHEETS_FEEDBACK_URL) return;
  if (btnEl) {
    btnEl.disabled = true;
    btnEl.textContent = '⏳ Оновлюємо...';
  }
  try {
    const res = await fetch(`${GOOGLE_SHEETS_FEEDBACK_URL}?t=${Date.now()}`, { redirect: 'follow' });
    if (res.ok) {
      const parsed = await res.json();
      if (Array.isArray(parsed)) {
        const sheetItems = parsed.map(item => ({
          id: String(item.id || ('fb_sheet_' + Math.random().toString(36).slice(2, 8))),
          date: String(item.date || '').slice(0, 10),
          rating: Number(item.rating) || 5,
          author: String(item.author || 'Читач'),
          text: String(item.text || '')
        })).filter(item => item.text.trim().length > 0);

        const localFeedbacks = readStorageJson('ua_music_local_feedbacks', []);
        const ids = new Set(sheetItems.map(f => String(f.id)));
        localFeedbacks.forEach(lf => {
          if (!ids.has(String(lf.id))) sheetItems.unshift(lf);
        });

        feedbackData = sheetItems;
        renderFeedbackList();
        renderAdminFeedbacksList();
      }
    }
  } catch (err) {
    console.warn('Помилка оновлення відгуків із Google Таблиці:', err);
  } finally {
    if (btnEl) {
      btnEl.disabled = false;
      btnEl.textContent = '🔄 Оновити';
    }
  }
}

function openFeedbackModal() {
  refreshFeedbacksFromSheet();
  renderFeedbackList();
  document.getElementById('feedbackSuccessAlert').classList.add('hidden');
  document.getElementById('feedbackModal').classList.remove('hidden');
}

function closeFeedbackModal() {
  document.getElementById('feedbackModal').classList.add('hidden');
}

function setFeedbackRating(val) {
  document.getElementById('feedbackRatingInput').value = val;
  document.querySelectorAll('#ratingStarsGroup .star-btn').forEach(btn => {
    btn.classList.toggle('active', Number(btn.dataset.val) <= val);
  });
}

async function submitPlatformFeedback(e) {
  e.preventDefault();
  const btn = document.getElementById('feedbackSubmitBtn');
  const alertEl = document.getElementById('feedbackSuccessAlert');

  const entry = {
    id: 'fb_' + Date.now(),
    rating: Number(document.getElementById('feedbackRatingInput').value || 5),
    author: document.getElementById('feedbackAuthor').value.trim(),
    text: document.getElementById('feedbackText').value.trim(),
    date: new Date().toISOString().split('T')[0]
  };

  btn.disabled = true;
  btn.textContent = 'Зберігаємо відгук...';

  feedbackData = [entry, ...feedbackData];

  const localFeedbacks = JSON.parse(localStorage.getItem('ua_music_local_feedbacks') || '[]');
  localFeedbacks.unshift(entry);
  localStorage.setItem('ua_music_local_feedbacks', JSON.stringify(localFeedbacks));

  if (GOOGLE_SHEETS_FEEDBACK_URL) {
    try {
      await fetch(GOOGLE_SHEETS_FEEDBACK_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(entry)
      });
    } catch (err) {
      console.warn('Не вдалося надіслати відгук у Google Таблицю:', err);
    }
  }

  const auth = getGithubAuth();
  if (auth) {
    try {
      await updateGithubJsonFile(
        auth,
        'data/feedback.json',
        feedbackData,
        `Новий відгук про платформу від ${entry.author}`
      );
    } catch (err) {
      console.warn('Не вдалося закомітити відгук у GitHub:', err);
    }
  }

  document.getElementById('feedbackForm').reset();
  setFeedbackRating(5);
  alertEl.classList.remove('hidden');
  renderFeedbackList();
  renderAdminFeedbacksList();

  btn.disabled = false;
  btn.textContent = 'Надіслати відгук';
}

function renderFeedbackList() {
  const container = document.getElementById('feedbackListContainer');
  const countBadge = document.getElementById('feedbackCountBadge');
  if (!container || !countBadge) return;

  countBadge.textContent = feedbackData.length;

  if (feedbackData.length === 0) {
    container.innerHTML = '<p class="muted small">Поки що відгуків немає. Будьте першим!</p>';
    return;
  }

  container.innerHTML = feedbackData.slice(0, 10).map(fb => `
    <div class="feedback-item">
      <div class="feedback-item-head">
        <strong>${escapeHtml(fb.author)}</strong>
        <span style="color: #f59e0b;">${'★'.repeat(fb.rating || 5)} <span class="muted small">• ${fb.date}</span></span>
      </div>
      <div class="small" style="color: var(--text-secondary);">${escapeHtml(fb.text)}</div>
    </div>
  `).join('');
}

async function deleteFeedbackFromGithub(fbId) {
  if (!confirm('Видалити цей відгук?')) return;
  const auth = getGithubAuth();
  feedbackData = feedbackData.filter(f => f.id !== fbId);

  const localFeedbacks = JSON.parse(localStorage.getItem('ua_music_local_feedbacks') || '[]')
    .filter(f => f.id !== fbId);
  localStorage.setItem('ua_music_local_feedbacks', JSON.stringify(localFeedbacks));

  if (auth) {
    try {
      await updateGithubJsonFile(
        auth,
        'data/feedback.json',
        feedbackData,
        `Видалено відгук (${fbId})`
      );
    } catch (err) {
      alert('Помилка видалення з GitHub: ' + err.message);
    }
  }

  renderFeedbackList();
  renderAdminFeedbacksList();
}

function renderAdminFeedbacksList() {
  const listEl = document.getElementById('adminFeedbacksList');
  if (!listEl) return;

  if (feedbackData.length === 0) {
    listEl.innerHTML = '<p class="muted small">Відгуків про платформу поки немає.</p>';
    return;
  }

  listEl.innerHTML = feedbackData.map(fb => `
    <div class="admin-post-item">
      <div>
        <div class="admin-post-item-title">${escapeHtml(fb.author)} • <span style="color: #f59e0b;">${'★'.repeat(fb.rating || 5)}</span></div>
        <div class="small" style="color: var(--text-secondary); margin-top: 4px;">${escapeHtml(fb.text)}</div>
        <div class="muted small" style="margin-top: 4px;">${fb.date}</div>
      </div>
      <button class="btn btn-danger" onclick="deleteFeedbackFromGithub('${fb.id}')">Видалити</button>
    </div>
  `).join('');
}

// ==================== РОБОТА ІЗ ЗОБРАЖЕННЯМИ ====================

function getImageTargetIds(target) {
  if (target === 'artist') {
    return { urlId: 'artistImageUrl', fileId: 'artistImageFile', boxId: 'artistImagePreviewBox', imgId: 'artistImagePreviewImg' };
  }
  if (target === 'page') {
    return { urlId: 'pageImageUrl', fileId: 'pageImageFile', boxId: 'pageImagePreviewBox', imgId: 'pageImagePreviewImg' };
  }
  return { urlId: 'postImageUrl', fileId: 'postImageFile', boxId: 'postImagePreviewBox', imgId: 'postImagePreviewImg' };
}

function handleImageUrlPreview(target) {
  const ids = getImageTargetIds(target);
  const urlInput = document.getElementById(ids.urlId);
  const fileInput = document.getElementById(ids.fileId);
  const previewBox = document.getElementById(ids.boxId);
  const previewImg = document.getElementById(ids.imgId);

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

  const ids = getImageTargetIds(target);
  const urlInput = document.getElementById(ids.urlId);
  const previewBox = document.getElementById(ids.boxId);
  const previewImg = document.getElementById(ids.imgId);

  try {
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
  const ids = getImageTargetIds(target);
  const urlInput = document.getElementById(ids.urlId);
  const fileInput = document.getElementById(ids.fileId);
  const previewBox = document.getElementById(ids.boxId);
  const previewImg = document.getElementById(ids.imgId);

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

  return fileName;
}

// ==================== НАВІГАЦІЯ ТА РЕНДЕР ====================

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
    <option value="bands">Сцена та гурти</option>
    <option value="research">Аналітика ринку</option>
  `;

  const customOptions = pagesData
    .filter(p => p.allowPosts !== false)
    .map(p => `<option value="${p.id}">Сторінка: ${escapeHtml(p.menuTitle)}</option>`)
    .join('');

  select.innerHTML = baseOptions + customOptions;
}

function switchTab(tab, options = {}) {
  const prevTab = currentTab;
  if (prevTab !== tab && !options.preserveFilters) {
    selectedTagFilter = '';
  }
  currentTab = tab;

  if (!options.skipHashUpdate) {
    updateUrlHash(tab, null);
  }

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });

  const hero = document.getElementById('heroBanner');
  const feedView = document.getElementById('feedView');
  const artistsView = document.getElementById('artistsView');
  const customPageView = document.getElementById('customPageView');
  const analyticsView = document.getElementById('analyticsView');
  const surveyView = document.getElementById('surveyView');
  const adminView = document.getElementById('adminView');

  hero.classList.toggle('hidden', tab !== 'home');
  const floatingFbBtn = document.getElementById('floatingFeedbackBtn');
  if (floatingFbBtn) {
    floatingFbBtn.classList.toggle('hidden', tab === 'admin');
  }
  feedView.classList.add('hidden');
  if (artistsView) artistsView.classList.add('hidden');
  customPageView.classList.add('hidden');
  if (analyticsView) analyticsView.classList.add('hidden');
  surveyView.classList.add('hidden');
  adminView.classList.add('hidden');

  if (tab === 'home' || tab === 'bands') {
    feedView.classList.remove('hidden');
    const titleEl = document.getElementById('feedTitle');
    const subEl = document.getElementById('feedSubtitle');

    if (tab === 'home') {
      titleEl.textContent = '🔥 Свіжі тексти та розбори';
      subEl.textContent = 'Профілі артистів, аналіз стрімінгових платформ та динаміка прослуховувань';
    } else if (tab === 'bands') {
      titleEl.textContent = '🎸 Сцена та гурти';
      subEl.textContent = 'Огляди виконавців, історії прориву та робота з аудиторією';
    }
    renderPosts();
  } else if (tab === 'artists') {
    if (artistsView) artistsView.classList.remove('hidden');
    populateArtistCityFilter();
    renderArtists();
  } else if (tab === 'analytics') {
    if (analyticsView) analyticsView.classList.remove('hidden');
    renderAnalyticsView();
  } else if (tab === 'survey') {
    surveyView.classList.remove('hidden');
    renderSurveyStats();
  renderAnalyticsView();
  } else if (tab === 'admin') {
    adminView.classList.remove('hidden');
    checkAdminStatus();
  } else {
    const customPage = pagesData.find(p => p.id === tab);
    if (customPage) {
      openCustomPage(customPage);
    }
  }

  if (!options.preserveScroll && prevTab !== tab) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
    ? `<img loading="lazy" decoding="async" src="${escapeHtml(page.imageUrl)}" alt="${escapeHtml(page.fullTitle)}" class="article-cover-full" />`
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
  const saved = isPostSaved(post.id);

  return `
    <article class="post-card" data-post-id="${escapeHtml(String(post.id))}" onclick="openPostModal(this.dataset.postId)">
      <div>
        ${post.imageUrl ? `<img loading="lazy" decoding="async" src="${escapeHtml(post.imageUrl)}" alt="${escapeHtml(post.title)}" class="post-cover-thumb" loading="lazy" />` : ''}
        <div class="post-meta">
          <span class="cat-badge ${badgeClass}">${escapeHtml(getCategoryLabel(post.category))}</span>
          <div style="display: flex; align-items: center; gap: 8px;">
            <span class="read-time-pill">${post.date} • ${estimateReadTime(post.content)}</span>
            <button type="button" class="bookmark-btn ${saved ? 'saved' : ''}" onclick="toggleBookmark('${escapeHtml(String(post.id))}', event)" title="${saved ? 'Прибрати із збереженого' : 'Зберегти статтю'}">
              ${saved ? '★' : '☆'}
            </button>
          </div>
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
  renderTagFilterBar();
  const grid = document.getElementById('postsGrid');
  const query = (document.getElementById('searchInput')?.value || '').toLowerCase().trim();

  const filtered = postsData.filter(post => {
    const matchesTab = currentTab === 'home' || post.category === currentTab;
    const matchesSaved = !showSavedOnly || isPostSaved(post.id);
    const matchesTag = !selectedTagFilter || (post.tags || []).some(t => t.trim() === selectedTagFilter);
    const matchesQuery = !query ||
      post.title.toLowerCase().includes(query) ||
      post.excerpt.toLowerCase().includes(query) ||
      (post.tags || []).some(t => t.toLowerCase().includes(query));
    return matchesTab && matchesSaved && matchesTag && matchesQuery;
  });

  if (filtered.length === 0) {
    grid.innerHTML = showSavedOnly
      ? '<div class="card muted">У вас поки немає збережених статей. Натисніть зірочку ☆ на будь-якій картці, щоб додати її сюди.</div>'
      : '<div class="card muted">За вашим запитом публікацій поки не знайдено.</div>';
    return;
  }

  grid.innerHTML = filtered.map(post => renderPostCardHtml(post)).join('');
}

function openPostModal(id, options = {}) {
  const post = postsData.find(p => String(p.id) === String(id));
  if (!post) return;

  if (!options.skipHashUpdate) {
    saveScrollPosition();
    updateUrlHash(currentTab, id);
  }

  const ytEmbed = getYoutubeEmbedUrl(post.youtubeUrl);
  const badgeClass = ['bands', 'platforms', 'research'].includes(post.category)
    ? `cat-${post.category}`
    : 'cat-platforms';
  const saved = isPostSaved(post.id);

  const postModalEl = document.getElementById('postModal');
  if (postModalEl) postModalEl.dataset.openPostId = String(id);
  document.getElementById('modalBody').innerHTML = `
    <div class="post-meta" style="margin-right: 44px; flex-wrap: wrap;">
      <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
        <span class="cat-badge ${badgeClass}">${escapeHtml(getCategoryLabel(post.category))}</span>
        <span class="read-time-pill">${post.date} • ${estimateReadTime(post.content)}</span>
      </div>
      <div style="display: flex; align-items: center; gap: 8px;">
        <button type="button" id="modalBookmarkBtn" data-post-id="${escapeHtml(String(post.id))}" class="bookmark-btn ${saved ? 'saved' : ''}" onclick="toggleBookmark('${escapeHtml(String(post.id))}')">
          ${saved ? '★ Збережено' : '☆ Зберегти'}
        </button>
        <button type="button" class="share-link-btn" onclick="copyShareUrl()">Поділитися лінком</button>
      </div>
    </div>
    <h2 style="font-size: 24px; margin-bottom: 12px;">${escapeHtml(post.title)}</h2>
    <div class="post-tags" style="margin-bottom: 16px;">
      ${(post.tags || []).map(tag => `<span class="tag">#${escapeHtml(tag)}</span>`).join('')}
    </div>
    ${post.imageUrl ? `<img loading="lazy" decoding="async" src="${escapeHtml(post.imageUrl)}" alt="${escapeHtml(post.title)}" class="article-cover-full" />` : ''}
    ${ytEmbed ? `<div class="video-embed"><iframe src="${ytEmbed}" allowfullscreen></iframe></div>` : ''}
    <div class="article-body">${escapeHtml(post.content)}</div>
    ${(() => {
      const relArtist = findRelatedArtistForPost(post);
      if (!relArtist) return '';
      return `
        <div class="card" style="margin-top: 24px; padding: 18px; background: var(--bg-input); border: 1.5px solid var(--border-strong); display: flex; justify-content: space-between; align-items: center; gap: 14px; flex-wrap: wrap;">
          <div>
            <div class="mono-label" style="color: var(--accent-primary); margin-bottom: 4px;">🎤 ПРОФІЛЬ У КАТАЛОЗІ СЦЕНИ</div>
            <strong style="font-size: 16px;">${escapeHtml(relArtist.name)}</strong>
            <span class="muted small"> • ${escapeHtml(relArtist.genre)} • ${escapeHtml(relArtist.city)}</span>
          </div>
          <button type="button" class="btn btn-secondary" onclick="closePostModal(); openArtistModal('${escapeHtml(String(relArtist.id))}')">Відкрити картку артиста →</button>
        </div>
      `;
    })()}
    ${renderRelatedPostsHtml(post)}
  `;

  document.getElementById('postModal').classList.remove('hidden');
}

function closePostModal() {
  const postModalEl = document.getElementById('postModal');
  if (postModalEl) {
    postModalEl.classList.add('hidden');
    delete postModalEl.dataset.openPostId;
  }
  document.getElementById('modalBody').innerHTML = '';
  updateUrlHash(currentTab, null);
}

function closeModalOnBackdrop(e, modalId) {
  if (e.target.id === modalId) {
    if (modalId === 'postModal') {
      closePostModal();
    } else {
      document.getElementById(modalId).classList.add('hidden');
    }
  }
}

function getYoutubeEmbedUrl(url) {
  if (!url) return null;
  const regExp = /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
  const match = url.match(regExp);
  return match ? `https://www.youtube.com/embed/${match[1]}` : null;
}

// ==================== АНКЕТУВАННЯ (124 РЕСПОНДЕНТИ) ====================

function limitDiscoveryCheckboxes(changedBox) {
  const checked = document.querySelectorAll('#discoveryCheckboxes input[type="checkbox"]:checked');
  if (checked.length > 2) {
    changedBox.checked = false;
  }
}

async function submitSurvey(e) {
  e.preventDefault();
  const form = e.target;
  const formData = new FormData(form);
  const discoveryChoices = formData.getAll('discovery');

  if (discoveryChoices.length === 0) {
    alert('Будь ласка, оберіть хоча б один варіант у питанні 5 (до 2 варіантів).');
    return;
  }

  const entry = {
    id: 'srv_' + Date.now(),
    date: new Date().toISOString().split('T')[0],
    age: formData.get('age'),
    youtubeFrequency: formData.get('youtubeFrequency'),
    share: formData.get('share'),
    changeSince2022: formData.get('changeSince2022'),
    discovery: discoveryChoices,
    algorithmImpact: formData.get('algorithmImpact'),
    favoriteArtists: (formData.get('favoriteArtists') || '').trim()
  };

  surveyData.push(entry);

  const localVotes = readStorageJson('ua_music_local_surveys', []);
  localVotes.push(entry);
  writeStorageJson('ua_music_local_surveys', localVotes);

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
  saveActiveRouteState(currentTab, null);
  renderSurveyStats();
  renderAnalyticsView();
}

function toggleSurveyCrossFilter(key, value) {
  if (surveyCrossFilter && surveyCrossFilter.key === key && surveyCrossFilter.value === value) {
    surveyCrossFilter = null;
  } else {
    surveyCrossFilter = { key, value };
  }
  saveActiveRouteState(currentTab, null);
  renderSurveyStats();
}

function clearSurveyCrossFilter() {
  surveyCrossFilter = null;
  saveActiveRouteState(currentTab, null);
  renderSurveyStats();
}

function matchesSurveyFilter(item, filter) {
  if (!filter) return true;
  const fieldVal = item[filter.key];
  if (Array.isArray(fieldVal)) {
    return fieldVal.includes(filter.value);
  }
  return fieldVal === filter.value;
}

function renderSurveyStats() {
  const banner = document.getElementById('surveyCrossFilterBanner');
  const bannerLabel = document.getElementById('surveyCrossFilterLabel');

  const activeData = surveyCrossFilter
    ? surveyData.filter(item => matchesSurveyFilter(item, surveyCrossFilter))
    : surveyData;

  if (banner && bannerLabel) {
    if (surveyCrossFilter) {
      banner.classList.remove('hidden');
      bannerLabel.textContent = `${surveyCrossFilter.value} (${activeData.length} з ${surveyData.length})`;
    } else {
      banner.classList.add('hidden');
    }
  }

  const total = activeData.length;
  const totalBadgeEl = document.getElementById('totalResponsesBadge');
  if (totalBadgeEl) {
    totalBadgeEl.textContent = surveyCrossFilter
      ? `${total} / ${surveyData.length} респондентів`
      : `${total} респондентів`;
  }

  const container = document.getElementById('surveyStatsContainer');
  if (!container) return;
  if (surveyData.length === 0) {
    container.innerHTML = '<p class="muted">Поки що немає відповідей. Станьте першим респондентом!</p>';
    return;
  }

  if (total === 0) {
    container.innerHTML = '<p class="muted">За обраним фільтром відповідей не знайдено.</p>';
    return;
  }

  const metrics = [
    { key: 'age', title: '1. Вікова група респондентів' },
    { key: 'youtubeFrequency', title: '2. Частота використання YouTube / YouTube Music' },
    { key: 'share', title: '3. Частка українськомовної музики в плейлисті' },
    { key: 'changeSince2022', title: '4. Динаміка споживання української музики після 2022 року' },
    { key: 'discovery', title: '5. Як знаходять нові українські треки (до 2 варіантів)', isMulti: true },
    { key: 'algorithmImpact', title: '6. Вплив алгоритмів рекомендацій YouTube на просування' }
  ];

  container.innerHTML = metrics.map(m => {
    const counts = {};
    let answeredCount = 0;

    activeData.forEach(item => {
      const val = item[m.key];
      if (Array.isArray(val)) {
        if (val.length > 0) answeredCount++;
        val.forEach(v => {
          if (v) counts[v] = (counts[v] || 0) + 1;
        });
      } else if (val) {
        answeredCount++;
        counts[val] = (counts[val] || 0) + 1;
      }
    });

    const denominator = answeredCount || total;
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);

    return `
      <div>
        <div class="stat-group-title">${m.title} <span class="muted small" style="font-weight: 400;">(${answeredCount} відп.)</span></div>
        ${sorted.map(([label, count]) => {
          const pctRaw = (count / denominator) * 100;
          const pctFormatted = Number.isInteger(pctRaw) ? `${pctRaw}%` : `${pctRaw.toFixed(1).replace('.', ',')}%`;
          const barWidth = Math.min(100, Math.round(pctRaw));
          const isActive = surveyCrossFilter && surveyCrossFilter.key === m.key && surveyCrossFilter.value === label;
          return `
            <div class="bar-row bar-row-interactive ${isActive ? 'active-filter' : ''}"
                 data-filter-key="${escapeHtml(m.key)}"
                 data-filter-val="${escapeHtml(label)}"
                 onclick="toggleSurveyCrossFilter(this.dataset.filterKey, this.dataset.filterVal)"
                 title="Натисніть, щоб відфільтрувати статистику за цією групою">
              <div class="bar-label">
                <span>${escapeHtml(label)} ${isActive ? '●' : ''}</span>
                <span><b>${pctFormatted}</b> (${count})</span>
              </div>
              <div class="bar-track">
                <div class="bar-fill" style="width: ${barWidth}%"></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }).join('');

  const artistsCloud = document.getElementById('artistsCloud');
  const artists = [];
  activeData.forEach(s => {
    if (s.favoriteArtists) {
      s.favoriteArtists.split(',').map(a => a.trim()).filter(Boolean).forEach(a => artists.push(a));
    }
  });

  if (artists.length === 0) {
    artistsCloud.innerHTML = '<span class="muted small">У цій вибірці ще не вказано виконавців</span>';
  } else {
    const uniqueArtists = [...new Set(artists)];
    artistsCloud.innerHTML = uniqueArtists.map(a => `<span class="tag">${escapeHtml(a)}</span>`).join('');
  }
}

function renderAnalyticsView() {
  renderYoutubeDynamicsTable();
  renderChartLeaders();
  populateTop50Genres();
  renderTop50Table();

  const postsGrid = document.getElementById('analyticsPostsGrid');
  if (postsGrid) {
    const researchPosts = postsData.filter(p => p.category === 'research');
    if (researchPosts.length === 0) {
      postsGrid.innerHTML = '<p class="muted">Аналітичні матеріали скоро з’являться.</p>';
    } else {
      postsGrid.innerHTML = researchPosts.map(post => renderPostCardHtml(post)).join('');
    }
  }
}

function getDefaultChartsFallback() {
  return {
  "title": "Статистика української музики на YouTube (2022–2026)",
  "marketShareNote": "Платформа YouTube залишається головним майданчиком для прослуховування музики в Україні із часткою ринку близько 70% серед усіх цифрових стримінгових сервісів (двоє з трьох українців обирають саме YouTube та YouTube Music).",
  "marketDynamics": [
    {
      "metric": "Частка україномовних треків у Топ-100 YouTube Україна",
      "y2022": "~70%",
      "y2023": "~85%",
      "y2024": "~92%",
      "y2025": "~95%",
      "y2026": "~96%"
    },
    {
      "metric": "Кількість випущених українських треків (річний приріст)",
      "y2022": "+25%",
      "y2023": "+35%",
      "y2024": "+39% (68 900+ треків)",
      "y2025": "Понад 75 000 треків",
      "y2026": "Стабільний високий темп"
    },
    {
      "metric": "Домінуючі жанри",
      "y2022": "Фолк-реп, Військова лірика",
      "y2023": "Поп, Поп-рок",
      "y2024": "Інді-поп, Електроніка, Поп",
      "y2025": "Поп, Синті-поп, Денс-поп",
      "y2026": "Поп, Експериментальна етніка"
    },
    {
      "metric": "Основні драйвери трафіку",
      "y2022": "Пошук, Офіційні кліпи",
      "y2023": "YouTube Shorts, TikTok",
      "y2024": "YouTube Shorts, Алгоритми рекомендацій",
      "y2025": "Shorts, Радіо-ротації",
      "y2026": "Shorts, Плейлісти"
    }
  ],
  "top50": [
    {
      "rank": 1,
      "year": "2022",
      "artist": "Kalush Orchestra",
      "title": "Stefania",
      "releaseDate": "2022-02-07",
      "viewsMln": 82.5,
      "genre": "Фолк-реп",
      "note": "Переможець «Євробачення-2022», світовий хіт"
    },
    {
      "rank": 2,
      "year": "2022",
      "artist": "Skofka",
      "title": "Чути гімн",
      "releaseDate": "2022-07-29",
      "viewsMln": 54.0,
      "genre": "Хіп-хоп / Лірика",
      "note": "Патріотичний трек-присвята"
    },
    {
      "rank": 3,
      "year": "2024",
      "artist": "alyona alyona & Jerry Heil",
      "title": "Teresa & Maria",
      "releaseDate": "2024-01-12",
      "viewsMln": 41.0,
      "genre": "Етно-поп / Реп",
      "note": "Топ-3 на «Євробаченні-2024»"
    },
    {
      "rank": 4,
      "year": "2023",
      "artist": "YAKTAK ft. KOLA",
      "title": "Порічка",
      "releaseDate": "2023-04-06",
      "viewsMln": 42.0,
      "genre": "Поп",
      "note": "Вірусний літній суперхіт у Shorts та TikTok"
    },
    {
      "rank": 5,
      "year": "2023/2024",
      "artist": "Klavdia Petrivna",
      "title": "Знайди мене",
      "releaseDate": "2023-10-13",
      "viewsMln": 27.5,
      "genre": "Інді-поп",
      "note": "Культурний феномен анонімного дебюту"
    },
    {
      "rank": 6,
      "year": "2022/2023",
      "artist": "DOROFEEVA",
      "title": "Щоб не було",
      "releaseDate": "2022-12-08",
      "viewsMln": 26.5,
      "genre": "Поп",
      "note": "Особиста лірична сповідь"
    },
    {
      "rank": 7,
      "year": "2022",
      "artist": "SadSvit",
      "title": "Касета",
      "releaseDate": "2021-12-18",
      "viewsMln": 24.5,
      "genre": "Пост-панк / Інді",
      "note": "Символ відеохронік полку «Азов»"
    },
    {
      "rank": 8,
      "year": "2023/2024",
      "artist": "YAKTAK ft. Sobol",
      "title": "Погляд",
      "releaseDate": "2023-01-26",
      "viewsMln": 24.0,
      "genre": "Поп",
      "note": "Один із лідерів стримінгових чартів"
    },
    {
      "rank": 9,
      "year": "2023",
      "artist": "Артем Пивоваров",
      "title": "Маніфест",
      "releaseDate": "2023-03-03",
      "viewsMln": 23.0,
      "genre": "Поп-рок",
      "note": "Енергійний патріотичний гімн незламності"
    },
    {
      "rank": 10,
      "year": "2023",
      "artist": "SHUMEI & Злата Огнєвіч",
      "title": "Буревіями",
      "releaseDate": "2023-04-14",
      "viewsMln": 22.8,
      "genre": "Поп-балада",
      "note": "Драматичний чуттєвий дует"
    },
    {
      "rank": 11,
      "year": "2023/2024",
      "artist": "SadSvit & СТРУКТУРА ЩАСТЯ",
      "title": "Силуети",
      "releaseDate": "2022-10-28",
      "viewsMln": 21.2,
      "genre": "Пост-панк",
      "note": "Головний гімн нової хвилі українського пост-панку"
    },
    {
      "rank": 12,
      "year": "2022",
      "artist": "KOLA",
      "title": "Біля серця",
      "releaseDate": "2022-09-09",
      "viewsMln": 18.0,
      "genre": "Поп / Лірика",
      "note": "Прониклива пісня про любов та підтримку на відстані"
    },
    {
      "rank": 13,
      "year": "2022/2025",
      "artist": "Chico & Qatoshi",
      "title": "Палала",
      "releaseDate": "2022-10-14",
      "viewsMln": 16.8,
      "genre": "Денс-поп / Реп",
      "note": "Тренд українських соцмереж і клубних плейлістів"
    },
    {
      "rank": 14,
      "year": "2024/2025",
      "artist": "Jerry Heil",
      "title": "Бавовна",
      "releaseDate": "2024-04-19",
      "viewsMln": 13.5,
      "genre": "Поп / Сатира",
      "note": "Іронічний мем-трек із фольклорними мотивами"
    },
    {
      "rank": 15,
      "year": "2023/2025",
      "artist": "Parfeniuk",
      "title": "Очі",
      "releaseDate": "2023-07-28",
      "viewsMln": 11.4,
      "genre": "R&B / Поп",
      "note": "Романтичний хіт молодіжної аудиторії"
    },
    {
      "rank": 16,
      "year": "2026",
      "artist": "KOLA & YAKTAK",
      "title": "Світанок",
      "releaseDate": "2026-01-16",
      "viewsMln": 6.2,
      "genre": "Поп",
      "note": "Новий спільний дует із динамічним стартом переглядів"
    },
    {
      "rank": 17,
      "year": "2022",
      "artist": "Воплі Відоплясова / Макс Барських",
      "title": "Буде весна",
      "releaseDate": "2022-03-04",
      "viewsMln": 21.0,
      "genre": "Поп / Лірика",
      "note": "Один із перших сильних символічних релізів початку війни"
    },
    {
      "rank": 18,
      "year": "2022",
      "artist": "Океан Ельзи",
      "title": "Місто Марії",
      "releaseDate": "2022-04-22",
      "viewsMln": 19.0,
      "genre": "Рок-балада",
      "note": "Присвята оборонцям міста Маріуполь"
    },
    {
      "rank": 19,
      "year": "2022",
      "artist": "Мюслі UA",
      "title": "Вова, їбаш їх блять",
      "releaseDate": "2022-03-30",
      "viewsMln": 18.0,
      "genre": "EDM / Мем-саунд",
      "note": "Культовий вірусний трек підняття бойового духу"
    },
    {
      "rank": 20,
      "year": "2022",
      "artist": "Probass ∆ Hardi",
      "title": "Доброго вечора, ми з України",
      "releaseDate": "2021-10 / 2022",
      "viewsMln": 25.0,
      "genre": "Електроніка / Басс",
      "note": "Справжній національний неофіційний лозунг та символ"
    },
    {
      "rank": 21,
      "year": "2022",
      "artist": "БЕЗ ОБМЕЖЕНЬ",
      "title": "24/02",
      "releaseDate": "2022-06-03",
      "viewsMln": 15.0,
      "genre": "Рок",
      "note": "Хроніка перших місяців повномасштабного вторгнення"
    },
    {
      "rank": 22,
      "year": "2022",
      "artist": "Jerry Heil",
      "title": "МРІЯ",
      "releaseDate": "2022-05-27",
      "viewsMln": 17.0,
      "genre": "Поп-балада",
      "note": "Пісня про літак Ан-225 і непохитну мрію народу"
    },
    {
      "rank": 23,
      "year": "2022",
      "artist": "Злата Огнєвіч",
      "title": "Світло",
      "releaseDate": "2022-08-19",
      "viewsMln": 12.0,
      "genre": "Поп",
      "note": "Присвята рятувальникам ДСНС України"
    },
    {
      "rank": 24,
      "year": "2022",
      "artist": "Веремій / Chico & Qatoshi",
      "title": "Допоможе ЗСУ",
      "releaseDate": "2022-05-02",
      "viewsMln": 20.0,
      "genre": "Хіп-хоп / Поп",
      "note": "Один з наймасовіших треків волонтерського руху"
    },
    {
      "rank": 25,
      "year": "2022",
      "artist": "Артем Пивоваров & DOROFEEVA",
      "title": "Думи",
      "releaseDate": "2022-06-03",
      "viewsMln": 38.0,
      "genre": "Поп-рок / Етно",
      "note": "Колаборація на вірші Тараса Шевченка"
    },
    {
      "rank": 26,
      "year": "2022",
      "artist": "SHUMEI",
      "title": "Тривога",
      "releaseDate": "2022-04-15",
      "viewsMln": 14.0,
      "genre": "Поп-балада",
      "note": "Проривний дебют виконавця під час війни"
    },
    {
      "rank": 27,
      "year": "2022/2023",
      "artist": "YAKTAK ft. DOVI",
      "title": "Чекає вдома",
      "releaseDate": "2022-12-23",
      "viewsMln": 31.0,
      "genre": "Поп",
      "note": "Зворушлива пісня про очікування повернення додому"
    },
    {
      "rank": 28,
      "year": "2023",
      "artist": "Антитіла",
      "title": "Фортеця Бахмут",
      "releaseDate": "2023-02-10",
      "viewsMln": 29.0,
      "genre": "Рок",
      "note": "Кліп, знятий безпосередньо на бойових позиціях"
    },
    {
      "rank": 29,
      "year": "2023",
      "artist": "DOROFEEVA",
      "title": "Кохаю, але не зовсім",
      "releaseDate": "2023-06-21",
      "viewsMln": 33.0,
      "genre": "Поп",
      "note": "Головний літній танцювальний радіохіт року"
    },
    {
      "rank": 30,
      "year": "2023",
      "artist": "KOLA",
      "title": "Люди",
      "releaseDate": "2023-02-24",
      "viewsMln": 19.0,
      "genre": "Поп",
      "note": "Подяка українському народові за стійкість"
    },
    {
      "rank": 31,
      "year": "2023",
      "artist": "Артем Пивоваров",
      "title": "Дежавю (Live / нова версія)",
      "releaseDate": "2023-05-12",
      "viewsMln": 18.0,
      "genre": "Поп-денс",
      "note": "Нове дихання та потужне концертне виконання хіта"
    },
    {
      "rank": 32,
      "year": "2023",
      "artist": "Parfeniuk",
      "title": "Провести екскурсію",
      "releaseDate": "2022-11 / 2023",
      "viewsMln": 27.0,
      "genre": "Поп / R&B",
      "note": "Дебютний проривний трек виконавця"
    },
    {
      "rank": 33,
      "year": "2023",
      "artist": "Misha Krupin",
      "title": "Палала",
      "releaseDate": "2023-06-02",
      "viewsMln": 11.0,
      "genre": "Інді / Джаз-поп",
      "note": "Колоритний авторський сингл"
    },
    {
      "rank": 34,
      "year": "2023",
      "artist": "SKOFKA",
      "title": "Ой на ой",
      "releaseDate": "2023-02-17",
      "viewsMln": 16.0,
      "genre": "Хіп-хоп",
      "note": "Самобутній хіп-хоп реліз із глибоким змістом"
    },
    {
      "rank": 35,
      "year": "2023",
      "artist": "Volkanov",
      "title": "Намалюю",
      "releaseDate": "2023-03-24",
      "viewsMln": 22.0,
      "genre": "Естрада / Поп",
      "note": "Широкий успіх серед слухачів усіх поколінь"
    },
    {
      "rank": 36,
      "year": "2023",
      "artist": "Dantes",
      "title": "Чуєш",
      "releaseDate": "2023-06-16",
      "viewsMln": 15.0,
      "genre": "Денс-поп",
      "note": "Яскравий камбек в україномовному поп-сегменті"
    },
    {
      "rank": 37,
      "year": "2022/2023",
      "artist": "Бумбокс (Андрій Хливнюк)",
      "title": "Ой у лузі червона калина (Live)",
      "releaseDate": "2022-02-27",
      "viewsMln": 30.0,
      "genre": "Народна / А капела",
      "note": "Світовий символ солідарності з Україною"
    },
    {
      "rank": 38,
      "year": "2024",
      "artist": "Klavdia Petrivna",
      "title": "Я щаслива (Лікарі кажуть)",
      "releaseDate": "2024-02-09",
      "viewsMln": 18.0,
      "genre": "Інді-поп",
      "note": "Швидке закріплення в топі найкращих треків року"
    },
    {
      "rank": 39,
      "year": "2024",
      "artist": "BARABANDA",
      "title": "Лист до мами",
      "releaseDate": "2024-01-26",
      "viewsMln": 14.0,
      "genre": "Поп-рок",
      "note": "Емоційний трек, що знайшов великий відгук у мережі"
    },
    {
      "rank": 40,
      "year": "2024",
      "artist": "Океан Ельзи",
      "title": "Тобі",
      "releaseDate": "2024-05-24",
      "viewsMln": 10.0,
      "genre": "Рок",
      "note": "Ювілейний реліз до 30-річчя легендарного гурту"
    },
    {
      "rank": 41,
      "year": "2024",
      "artist": "DOROFEEVA & LEBIGA",
      "title": "А я все плакала",
      "releaseDate": "2024-04-18",
      "viewsMln": 25.0,
      "genre": "Поп",
      "note": "Рекордний благодійний стрім і реліз кліпу"
    },
    {
      "rank": 42,
      "year": "2023/2024",
      "artist": "ADAM",
      "title": "Повільно",
      "releaseDate": "2023-05-19",
      "viewsMln": 35.0,
      "genre": "Інді-поп",
      "note": "Масштабний романтичний вірусний тренд"
    },
    {
      "rank": 43,
      "year": "2024",
      "artist": "Domiy",
      "title": "Нагадай",
      "releaseDate": "2024-02-16",
      "viewsMln": 20.0,
      "genre": "Поп-лірика",
      "note": "Стрімкий зліт нової артистки української сцени"
    },
    {
      "rank": 44,
      "year": "2022/2024",
      "artist": "Cheev",
      "title": "Гарно так",
      "releaseDate": "2021-12 / 2022",
      "viewsMln": 28.0,
      "genre": "Поп",
      "note": "Один із найтриваліших топів чартів радіо та стримінгів"
    },
    {
      "rank": 45,
      "year": "2024",
      "artist": "Влад Дарвін & alyona alyona",
      "title": "Релізам 2024",
      "releaseDate": "2024-06-07",
      "viewsMln": 12.0,
      "genre": "Поп / Реп",
      "note": "Несподівана спільна колаборація року"
    },
    {
      "rank": 46,
      "year": "2024",
      "artist": "Klavdia Petrivna & Артем Пивоваров",
      "title": "Барабан",
      "releaseDate": "2024-04-25",
      "viewsMln": 32.0,
      "genre": "Поп-рок / Етно",
      "note": "Перша спільна сцена та один із головних треків 2024 року"
    },
    {
      "rank": 47,
      "year": "2025",
      "artist": "KOLA",
      "title": "Сама по собі",
      "releaseDate": "2025-02-14",
      "viewsMln": 15.0,
      "genre": "Поп",
      "note": "Сингл, присвячений жіночій самодостатності"
    },
    {
      "rank": 48,
      "year": "2024/2025",
      "artist": "YAKTAK",
      "title": "Уночі",
      "releaseDate": "2023-08 / 2024",
      "viewsMln": 26.0,
      "genre": "Поп",
      "note": "Один з найпопулярніших сольних релізів артиста"
    },
    {
      "rank": 49,
      "year": "2025",
      "artist": "Schmalgauzen",
      "title": "Тетяна",
      "releaseDate": "2025-03-21",
      "viewsMln": 12.0,
      "genre": "Кабаре / Дарк-кабаре",
      "note": "Театрально-музичний феномен сучасної сцени"
    },
    {
      "rank": 50,
      "year": "2025/2026",
      "artist": "Жадан і Собаки",
      "title": "Мальви",
      "releaseDate": "2025-09-18",
      "viewsMln": 8.0,
      "genre": "Ска-панк / Рок",
      "note": "Драйвовий соціальний трек нового концертного туру"
    }
  ],
  "sources": [
    {
      "name": "YouTube Music Charts Ukraine",
      "url": "https://charts.youtube.com",
      "desc": "Офіційні дані щодо тижневих та річних рейтингів найпопулярніших відео і треків у регіоні Україна."
    },
    {
      "name": "Суспільне Мовлення / Dive and Discovery Research (2025)",
      "url": "https://suspilne.media/culture/1110886-ukrainska-muzika-nabirae-obertiv-castka-pisen-ukrainskou-v-plejlistah-zrosla-do-57/",
      "desc": "Статистика щодо динаміки частки україномовних пісень та кількості випущених треків у 2024–2025 рр."
    },
    {
      "name": "Аналітика видання NV (2025)",
      "url": "https://nv.ua/ukr/kultura/ukrajinska-muzika-rekordniy-rist-ukrajinomovnih-pisen-i-prosluhovuvan-u-2025-50564678.html",
      "desc": "Дослідження аудиторії та розподілу популярності цифрових платформ (YouTube — 70%, YouTube Music — 50%)."
    },
    {
      "name": "Kworb.net та SocialBlade",
      "url": "",
      "desc": "Статистика підписників, переглядів та динаміки окремих відеокліпів українських артистів."
    }
  ]
};
}

function getGenreSticker(genre) {
  const g = (genre || '').toLowerCase();
  if (g.includes('етно') || g.includes('фолк') || g.includes('народна')) return '🌾 ' + genre;
  if (g.includes('рок') || g.includes('панк') || g.includes('ска')) return '🎸 ' + genre;
  if (g.includes('реп') || g.includes('хіп-хоп')) return '🎤 ' + genre;
  if (g.includes('електроніка') || g.includes('edm') || g.includes('денс')) return '🎛️ ' + genre;
  if (g.includes('кабаре') || g.includes('джаз')) return '🎭 ' + genre;
  if (g.includes('балада') || g.includes('лірика')) return '💫 ' + genre;
  return '🎵 ' + genre;
}

function renderYoutubeDynamicsTable() {
  const tbody = document.getElementById('youtubeDynamicsBody');
  if (!tbody) return;
  const rows = (chartsData && Array.isArray(chartsData.marketDynamics)) ? chartsData.marketDynamics : [];
  const rowIcons = ['📈', '💿', '🎶', '⚡'];
  tbody.innerHTML = rows.map((r, idx) => `
    <tr>
      <td><strong>${rowIcons[idx % rowIcons.length]} ${escapeHtml(r.metric)}</strong></td>
      <td>${escapeHtml(r.y2022)}</td>
      <td>${escapeHtml(r.y2023)}</td>
      <td>${escapeHtml(r.y2024)}</td>
      <td>${escapeHtml(r.y2025)}</td>
      <td class="cell-latest"><strong style="color: var(--accent-primary);">${escapeHtml(r.y2026)}</strong></td>
    </tr>
  `).join('');
}

function populateTop50Genres() {
  const select = document.getElementById('top50GenreFilter');
  if (!select || select.options.length > 1) return;
  const list = (chartsData && Array.isArray(chartsData.top50)) ? chartsData.top50 : [];
  const genres = [...new Set(list.map(item => item.genre).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'uk'));
  genres.forEach(g => {
    const opt = document.createElement('option');
    opt.value = g;
    opt.textContent = g;
    select.appendChild(opt);
  });
}

function renderTop50Table() {
  const tbody = document.getElementById('top50TableBody');
  const badge = document.getElementById('top50CountBadge');
  if (!tbody) return;

  const list = (chartsData && Array.isArray(chartsData.top50)) ? [...chartsData.top50] : [];
  const query = (document.getElementById('top50SearchInput')?.value || '').toLowerCase().trim();
  const yearFilter = document.getElementById('top50YearFilter')?.value || '';
  const genreFilter = document.getElementById('top50GenreFilter')?.value || '';
  const sortMode = document.getElementById('top50SortSelect')?.value || 'rank_asc';

  let filtered = list.filter(item => {
    const matchesYear = !yearFilter || String(item.year).includes(yearFilter);
    const matchesGenre = !genreFilter || item.genre === genreFilter;
    const matchesQuery = !query ||
      item.artist.toLowerCase().includes(query) ||
      item.title.toLowerCase().includes(query) ||
      (item.genre || '').toLowerCase().includes(query) ||
      (item.note || '').toLowerCase().includes(query);
    return matchesYear && matchesGenre && matchesQuery;
  });

  if (sortMode === 'views_desc') {
    filtered.sort((a, b) => (b.viewsMln || 0) - (a.viewsMln || 0));
  } else if (sortMode === 'views_asc') {
    filtered.sort((a, b) => (a.viewsMln || 0) - (b.viewsMln || 0));
  } else if (sortMode === 'year_desc') {
    filtered.sort((a, b) => String(b.releaseDate || b.year).localeCompare(String(a.releaseDate || a.year)));
  } else {
    filtered.sort((a, b) => (a.rank || 999) - (b.rank || 999));
  }

  if (badge) {
    badge.textContent = filtered.length === list.length
      ? `🎵 ${list.length} треків`
      : `🎵 ${filtered.length} із ${list.length} треків`;
  }

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9" class="muted" style="text-align: center; padding: 24px;">🔎 За обраними фільтрами треків не знайдено.</td></tr>';
    return;
  }

  const maxViews = Math.max(...list.map(i => Number(i.viewsMln) || 0), 82.5);

  tbody.innerHTML = filtered.map(item => {
    const ytSearchUrl = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(`${item.artist} - ${item.title}`);
    const viewsNum = typeof item.viewsMln === 'number' ? item.viewsMln : 0;
    const viewsStr = viewsNum > 0 ? `~${viewsNum.toFixed(1)} млн` : escapeHtml(String(item.viewsMln || ''));
    const barPct = Math.min(100, Math.max(6, Math.round((viewsNum / maxViews) * 100)));

    let rankClass = '';
    let rankLabel = String(item.rank);
    if (item.rank === 1) { rankClass = 'rank-1'; rankLabel = '🥇 1'; }
    else if (item.rank === 2) { rankClass = 'rank-2'; rankLabel = '🥈 2'; }
    else if (item.rank === 3) { rankClass = 'rank-3'; rankLabel = '🥉 3'; }
    else if (item.rank <= 10) { rankClass = 'top10'; }

    const genreText = item.genre ? getGenreSticker(item.genre) : '';

    return `
      <tr>
        <td style="text-align: center;"><span class="rank-pill ${rankClass}">${rankLabel}</span></td>
        <td class="mono-label">${escapeHtml(String(item.year))}</td>
        <td><strong>${escapeHtml(item.artist)}</strong></td>
        <td>${escapeHtml(item.title)}</td>
        <td class="mono-label muted">${escapeHtml(item.releaseDate || '')}</td>
        <td>
          <div class="views-cell-box">
            <span class="views-badge">${viewsStr}</span>
            <div class="views-mini-track"><div class="views-mini-fill" style="width: ${barPct}%"></div></div>
          </div>
        </td>
        <td><span class="genre-sticker">${escapeHtml(genreText)}</span></td>
        <td class="muted small">${escapeHtml(item.note || '')}</td>
        <td style="text-align: center;"><a href="${ytSearchUrl}" target="_blank" rel="noopener" class="yt-watch-btn">▶ YouTube</a></td>
      </tr>
    `;
  }).join('');
}

function renderRelatedPostsHtml(currentPost) {
  if (!currentPost || !Array.isArray(postsData) || postsData.length < 2) return '';
  const currentTags = (currentPost.tags || []).map(t => t.toLowerCase().trim());

  const scored = postsData
    .filter(p => String(p.id) !== String(currentPost.id))
    .map(p => {
      let score = 0;
      if (p.category === currentPost.category) score += 2;
      const pTags = (p.tags || []).map(t => t.toLowerCase().trim());
      pTags.forEach(t => {
        if (currentTags.includes(t)) score += 3;
      });
      return { post: p, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  if (scored.length === 0) return '';

  return `
    <div class="related-posts-box">
      <div class="mono-label" style="color: var(--accent-primary);">📚 ЧИТАТИ ТАКОЖ • СХОЖІ ПУБЛІКАЦІЇ</div>
      <div class="related-posts-grid">
        ${scored.map(({ post }) => `
          <div class="related-post-mini" onclick="openPostModal('${escapeHtml(String(post.id))}')">
            <div>
              <div class="mono-label muted" style="font-size: 10.5px; margin-bottom: 5px;">${escapeHtml(getCategoryLabel(post.category))}</div>
              <div class="related-post-mini-title">${escapeHtml(post.title)}</div>
            </div>
            <div class="mono-label" style="font-size: 11px; color: var(--accent-primary);">Читати статтю →</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

let activeLeaderArtistFilter = '';

function splitChartArtists(artistField) {
  if (!artistField) return [];
  // Розбиваємо колаборації типу "YAKTAK ft. KOLA", "alyona alyona & Jerry Heil", "Воплі Відоплясова / Макс Барських"
  return String(artistField)
    .split(/\s+(?:ft\.|feat\.|&|\/)\s+/i)
    .map(s => s.trim())
    .filter(Boolean);
}

function renderChartLeaders() {
  const grid = document.getElementById('chartLeadersGrid');
  const clearBtn = document.getElementById('clearLeaderFilterBtn');
  if (!grid) return;

  if (clearBtn) {
    clearBtn.classList.toggle('hidden', !activeLeaderArtistFilter);
  }

  const list = (chartsData && Array.isArray(chartsData.top50)) ? chartsData.top50 : [];
  const statsMap = {};

  list.forEach(item => {
    const views = Number(item.viewsMln) || 0;
    const names = splitChartArtists(item.artist);
    names.forEach(rawName => {
      // Нормалізуємо регістр (наприклад SKOFKA / Skofka)
      const normKey = rawName.toLowerCase();
      if (!statsMap[normKey]) {
        statsMap[normKey] = { name: rawName, hits: 0, totalViews: 0 };
      }
      statsMap[normKey].hits += 1;
      statsMap[normKey].totalViews += views;
    });
  });

  const leaders = Object.values(statsMap)
    .sort((a, b) => (b.hits - a.hits) || (b.totalViews - a.totalViews))
    .slice(0, 8);

  grid.innerHTML = leaders.map((leader, idx) => {
    const isSelected = activeLeaderArtistFilter.toLowerCase() === leader.name.toLowerCase();
    const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
    return `
      <div class="leader-card ${isSelected ? 'active-leader' : ''}"
           data-artist-name="${escapeHtml(leader.name)}"
           onclick="filterTop50ByArtist(this.dataset.artistName)"
           title="Натисніть, щоб показати всі треки цього виконавця у Топ-50">
        <div class="leader-card-top">
          <span class="leader-name">${escapeHtml(leader.name)}</span>
          <span class="kpi-sticker">${medal}</span>
        </div>
        <div class="leader-stats-row">
          <span>🎵 ${leader.hits} ${leader.hits === 1 ? 'трек' : leader.hits < 5 ? 'треки' : 'треків'}</span>
          <span style="color: var(--accent-primary); font-weight: 700;">~${leader.totalViews.toFixed(1)} млн</span>
        </div>
      </div>
    `;
  }).join('');
}

function filterTop50ByArtist(artistName) {
  const searchInput = document.getElementById('top50SearchInput');
  if (!artistName || activeLeaderArtistFilter.toLowerCase() === artistName.toLowerCase()) {
    activeLeaderArtistFilter = '';
    if (searchInput) searchInput.value = '';
  } else {
    activeLeaderArtistFilter = artistName;
    if (searchInput) searchInput.value = artistName;
  }
  renderChartLeaders();
  renderTop50Table();

  if (activeLeaderArtistFilter) {
    const anchor = document.getElementById('top50CardAnchor');
    if (anchor) anchor.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function exportTop50ToCsv() {
  const list = (chartsData && Array.isArray(chartsData.top50)) ? [...chartsData.top50] : [];
  if (list.length === 0) {
    alert('Таблиця Топ-50 порожня.');
    return;
  }
  list.sort((a, b) => (a.rank || 999) - (b.rank || 999));

  const escapeCsvCell = (val) => {
    const s = String(val ?? '').replace(/"/g, '""');
    return `"${s}"`;
  };

  const headers = ['Позиція', 'Рік', 'Виконавець / Гурт', 'Назва треку', 'Дата релізу', 'Перегляди (млн)', 'Жанр / Напрям', 'Примітки'];
  const rows = list.map(item => [
    item.rank,
    item.year,
    item.artist,
    item.title,
    item.releaseDate || '',
    item.viewsMln ?? '',
    item.genre || '',
    item.note || ''
  ].map(escapeCsvCell).join(';'));

  // BOM \uFEFF для коректного відображення кирилиці у Microsoft Excel
  const csvContent = '\uFEFF' + [headers.map(escapeCsvCell).join(';'), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `pum-media-ua-top50-${new Date().toISOString().split('T')[0]}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function renderAdminChartsList() {
  const container = document.getElementById('adminChartsList');
  if (!container) return;
  const list = (chartsData && Array.isArray(chartsData.top50)) ? [...chartsData.top50] : [];
  list.sort((a, b) => (a.rank || 999) - (b.rank || 999));

  if (list.length === 0) {
    container.innerHTML = '<p class="muted">Список Топ-50 порожній.</p>';
    return;
  }

  container.innerHTML = list.map(item => `
    <div class="admin-post-item">
      <div>
        <strong>#${item.rank} • ${escapeHtml(item.artist)} — «${escapeHtml(item.title)}»</strong>
        <div class="muted small">${escapeHtml(String(item.year))} • ~${Number(item.viewsMln || 0).toFixed(1)} млн переглядів • ${escapeHtml(item.genre || '')}</div>
      </div>
      <div style="display: flex; gap: 6px; flex-wrap: wrap;">
        <button type="button" class="btn btn-edit" onclick="startEditChartTrack(${Number(item.rank)})">Редагувати</button>
        <button type="button" class="btn btn-danger" onclick="deleteChartTrackFromGithub(${Number(item.rank)})">Видалити</button>
      </div>
    </div>
  `).join('');
}

function startEditChartTrack(rank) {
  const list = (chartsData && Array.isArray(chartsData.top50)) ? chartsData.top50 : [];
  const item = list.find(t => Number(t.rank) === Number(rank));
  if (!item) return;

  document.getElementById('editingChartRank').value = String(item.rank);
  document.getElementById('chartRank').value = item.rank;
  document.getElementById('chartYear').value = item.year || '';
  document.getElementById('chartArtist').value = item.artist || '';
  document.getElementById('chartTitle').value = item.title || '';
  document.getElementById('chartReleaseDate').value = item.releaseDate || '';
  document.getElementById('chartViewsMln').value = item.viewsMln ?? '';
  document.getElementById('chartGenre').value = item.genre || '';
  document.getElementById('chartNote').value = item.note || '';

  document.getElementById('chartFormHeading').textContent = `Редагування позиції #${item.rank}`;
  document.getElementById('saveChartTrackBtn').textContent = 'Зберегти зміни треку';
  document.getElementById('cancelEditChartBtn').classList.remove('hidden');
}

function cancelEditChartTrack() {
  const form = document.getElementById('chartTrackForm');
  if (form) form.reset();
  document.getElementById('editingChartRank').value = '';
  document.getElementById('chartFormHeading').textContent = 'Додати або оновити трек у Топ-50';
  document.getElementById('saveChartTrackBtn').textContent = 'Зберегти трек у чарт';
  document.getElementById('cancelEditChartBtn').classList.add('hidden');
}

async function saveChartTrackToGithub(e) {
  e.preventDefault();
  const auth = getGithubAuth();
  if (!auth) return;

  const btn = document.getElementById('saveChartTrackBtn');
  const statusEl = document.getElementById('chartStatus');
  const editingRank = document.getElementById('editingChartRank').value.trim();

  btn.disabled = true;
  statusEl.classList.add('hidden');

  try {
    if (!chartsData) chartsData = getDefaultChartsFallback();
    const currentList = Array.isArray(chartsData.top50) ? [...chartsData.top50] : [];

    const newItem = {
      rank: parseInt(document.getElementById('chartRank').value, 10) || 1,
      year: document.getElementById('chartYear').value.trim(),
      artist: document.getElementById('chartArtist').value.trim(),
      title: document.getElementById('chartTitle').value.trim(),
      releaseDate: document.getElementById('chartReleaseDate').value.trim(),
      viewsMln: parseFloat(document.getElementById('chartViewsMln').value) || 0,
      genre: document.getElementById('chartGenre').value.trim(),
      note: document.getElementById('chartNote').value.trim()
    };

    const filteredList = currentList.filter(t => {
      if (editingRank && Number(t.rank) === Number(editingRank)) return false;
      if (Number(t.rank) === newItem.rank) return false;
      return true;
    });

    filteredList.push(newItem);
    filteredList.sort((a, b) => (a.rank || 999) - (b.rank || 999));

    const updatedCharts = { ...chartsData, top50: filteredList };

    btn.textContent = 'Оновлюємо data/charts.json...';
    await updateGithubJsonFile(
      auth,
      'data/charts.json',
      updatedCharts,
      `Чарт Топ-50: оновлено #${newItem.rank} ${newItem.artist} - ${newItem.title}`
    );

    chartsData = updatedCharts;
    cancelEditChartTrack();
    renderAnalyticsView();
    renderAdminChartsList();

    statusEl.className = 'alert alert-success';
    statusEl.textContent = `Позицію #${newItem.rank} (${newItem.artist} — «${newItem.title}») збережено.`;
    statusEl.classList.remove('hidden');
  } catch (err) {
    statusEl.className = 'alert alert-error';
    statusEl.textContent = 'Помилка збереження чарту: ' + err.message;
    statusEl.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.textContent = document.getElementById('editingChartRank').value ? 'Зберегти зміни треку' : 'Зберегти трек у чарт';
  }
}

async function deleteChartTrackFromGithub(rank) {
  if (!confirm(`Видалити позицію #${rank} із рейтингу Топ-50?`)) return;
  const auth = getGithubAuth();
  if (!auth || !chartsData) return;

  try {
    const updatedList = (chartsData.top50 || []).filter(t => Number(t.rank) !== Number(rank));
    const updatedCharts = { ...chartsData, top50: updatedList };

    await updateGithubJsonFile(
      auth,
      'data/charts.json',
      updatedCharts,
      `Чарт Топ-50: видалено позицію #${rank}`
    );

    chartsData = updatedCharts;
    renderAnalyticsView();
    renderAdminChartsList();
  } catch (err) {
    alert('Помилка видалення з чарту: ' + err.message);
  }
}

// ==================== КРИПТОГРАФІЯ ====================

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

// ==================== АВТОРИЗАЦІЯ ====================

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
    document.getElementById('connectedRepoLabel').textContent = 'Керування контентом';
    renderAdminPostsList();
    renderAdminArtistsList();
    renderAdminPagesList();
    renderAdminFeedbacksList();
  } else {
    dot.classList.remove('online');
    loginCard.classList.remove('hidden');
    dashboard.classList.add('hidden');
  }
}

function switchAdminSubTab(subTab) {
  const postsPanel = document.getElementById('adminPostsPanel');
  const artistsPanel = document.getElementById('adminArtistsPanel');
  const chartsPanel = document.getElementById('adminChartsPanel');
  const pagesPanel = document.getElementById('adminPagesPanel');
  const feedbacksPanel = document.getElementById('adminFeedbacksPanel');

  const postsBtn = document.getElementById('subTabPostsBtn');
  const artistsBtn = document.getElementById('subTabArtistsBtn');
  const chartsBtn = document.getElementById('subTabChartsBtn');
  const pagesBtn = document.getElementById('subTabPagesBtn');
  const feedbacksBtn = document.getElementById('subTabFeedbacksBtn');

  postsPanel.classList.toggle('hidden', subTab !== 'posts');
  if (artistsPanel) artistsPanel.classList.toggle('hidden', subTab !== 'artists');
  if (chartsPanel) chartsPanel.classList.toggle('hidden', subTab !== 'charts');
  pagesPanel.classList.toggle('hidden', subTab !== 'pages');
  feedbacksPanel.classList.toggle('hidden', subTab !== 'feedbacks');

  postsBtn.className = subTab === 'posts' ? 'btn btn-primary' : 'btn btn-secondary';
  if (artistsBtn) artistsBtn.className = subTab === 'artists' ? 'btn btn-primary' : 'btn btn-secondary';
  if (chartsBtn) chartsBtn.className = subTab === 'charts' ? 'btn btn-primary' : 'btn btn-secondary';
  pagesBtn.className = subTab === 'pages' ? 'btn btn-primary' : 'btn btn-secondary';
  feedbacksBtn.className = subTab === 'feedbacks' ? 'btn btn-primary' : 'btn btn-secondary';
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
  errEl.textContent = 'Доступ підтверджено. Заповніть параметри підключення нижче.';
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
    btn.textContent = 'Зберегти підключення';
  }
}

function logoutGithub() {
  localStorage.removeItem('ua_music_gh_auth');
  checkAdminStatus();
}

async function updateGithubJsonFile(auth, filePath, newJsonObject, commitMessage) {
  const apiUrl = `https://api.github.com/repos/${auth.owner}/${auth.repo}/contents/${filePath}`;

  let sha = null;
  const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(auth.branch)}&_=${Date.now()}`, {
    cache: 'no-store',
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

// ==================== КАТАЛОГ АРТИСТІВ ====================

function getDefaultArtistsCatalog() {
  return [
    {
        "id": "artist_sadsvit",
        "name": "SadSvit",
        "genre": "Постпанк / Дарквейв",
        "city": "Івано-Франківськ",
        "imageUrl": "",
        "topTrack": "Касета / Силуети",
        "relatedPostId": "post_sadsvit_phenomenon",
        "bio": "Один із головних голосів українського постпанку нової хвилі. Меланхолійні синтезатори, мінімалістичний біт та вірусний успіх треків «Касета» і «Силуети» вивели виконавця в топи європейських та українських чартів.",
        "spotifyUrl": "https://open.spotify.com/search/SadSvit",
        "youtubeUrl": "https://www.youtube.com/results?search_query=SadSvit",
        "instagramUrl": ""
    },
    {
        "id": "artist_schmalgauzen",
        "name": "Schmalgauzen",
        "genre": "Інді / Альтернатива",
        "city": "Київ",
        "imageUrl": "",
        "topTrack": "Твої руки / Весна",
        "relatedPostId": "post_schmalgauzen_theatre",
        "bio": "Театрально-музичний гурт, що поєднує кабаре, інді-рок та драматичну акторську подачу. Їхні живі виступи збирають солд-аути по всій країні завдяки унікальній сценічній естетиці.",
        "spotifyUrl": "https://open.spotify.com/search/Schmalgauzen",
        "youtubeUrl": "https://www.youtube.com/results?search_query=Schmalgauzen",
        "instagramUrl": ""
    },
    {
        "id": "artist_dakhabrakha",
        "name": "ДахаБраха",
        "genre": "Фолк / Етно",
        "city": "Київ",
        "imageUrl": "",
        "topTrack": "Весна / Шо з-под дуба",
        "relatedPostId": "post_dakhabrakha_global",
        "bio": "Етно-хаос квартет, який відкрив український автентичний фольклор світовим фестивалям від Glastonbury до KEXP. Потужний багатоголосий вокал у поєднанні з перкусією та віолончеллю.",
        "spotifyUrl": "https://open.spotify.com/search/DakhaBrakha",
        "youtubeUrl": "https://www.youtube.com/results?search_query=DakhaBrakha",
        "instagramUrl": ""
    },
    {
        "id": "artist_zwyntar",
        "name": "Zwyntar",
        "genre": "Інді / Альтернатива",
        "city": "Київ",
        "imageUrl": "",
        "topTrack": "Мексиканець / Ти не боїшся",
        "relatedPostId": "post_zwyntar_dark_country",
        "bio": "Київський гурт, що грає дарк-кантрі з українським характером. Акустичні банджо, контрабас, чорний гумор та готичні історії створюють впізнаваний кінематографічний саунд.",
        "spotifyUrl": "https://open.spotify.com/search/Zwyntar",
        "youtubeUrl": "https://www.youtube.com/results?search_query=Zwyntar",
        "instagramUrl": ""
    },
    {
        "id": "artist_kurgan_agregat",
        "name": "Курган & Agregat",
        "genre": "Реп / Хіп-хоп",
        "city": "Харків",
        "imageUrl": "",
        "topTrack": "Уходиш / Кровавий кулак",
        "relatedPostId": "post_kurgan_agregat",
        "bio": "Харківський хіп-хоп проєкт, який перетворив слобожанський суржик та щиру самоіронію на культурний феномен і один із найпотужніших волонтерських рушіїв української сцени.",
        "spotifyUrl": "https://open.spotify.com/search/Kurgan+Agregat",
        "youtubeUrl": "https://www.youtube.com/results?search_query=Курган+Agregat",
        "instagramUrl": ""
    },
    {
        "id": "artist_onuka",
        "name": "ONUKA",
        "genre": "Поп / Електроніка",
        "city": "Київ",
        "imageUrl": "",
        "topTrack": "ZENIT / PEREMOHA",
        "relatedPostId": "post_onuka_folk_electronics",
        "bio": "Електронно-фольклорний проєкт Нати Жижченко, де сучасний електронний саунд органічно поєднується з бандурою, сопілкою, трембітою та глибокою візуальною символікою.",
        "spotifyUrl": "https://open.spotify.com/search/ONUKA",
        "youtubeUrl": "https://www.youtube.com/results?search_query=ONUKA",
        "instagramUrl": ""
    }
];
}

function setArtistGenreFilter(genre) {
  selectedArtistGenre = selectedArtistGenre === genre ? '' : genre;
  renderArtistGenreBar();
  renderArtists();
}

function renderArtistGenreBar() {
  const bar = document.getElementById('artistGenreBar');
  if (!bar) return;

  const genres = [...new Set(artistsData.map(a => a.genre).filter(Boolean))];
  bar.innerHTML = `
    <button type="button" class="filter-chip ${selectedArtistGenre === '' ? 'active' : ''}" onclick="setArtistGenreFilter('')">Усі жанри (${artistsData.length})</button>
    ${genres.map(g => `
      <button type="button" class="filter-chip ${selectedArtistGenre === g ? 'active' : ''}" onclick="setArtistGenreFilter('${escapeHtml(g)}')">${escapeHtml(g)}</button>
    `).join('')}
  `;
}

function populateArtistCityFilter() {
  const select = document.getElementById('artistCityFilter');
  if (!select) return;
  const currentVal = select.value;
  const cities = [...new Set(artistsData.map(a => (a.city || '').trim()).filter(Boolean))].sort();
  select.innerHTML = '<option value="">Усі міста</option>' +
    cities.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
  if (cities.includes(currentVal)) select.value = currentVal;
}

function renderArtists() {
  renderArtistGenreBar();
  const grid = document.getElementById('artistsGrid');
  if (!grid) return;

  const cityFilter = (document.getElementById('artistCityFilter')?.value || '').trim();
  const query = (document.getElementById('artistSearchInput')?.value || '').toLowerCase().trim();

  const filtered = artistsData.filter(artist => {
    const matchesGenre = !selectedArtistGenre || artist.genre === selectedArtistGenre;
    const matchesCity = !cityFilter || (artist.city || '').trim() === cityFilter;
    const matchesQuery = !query ||
      artist.name.toLowerCase().includes(query) ||
      (artist.genre || '').toLowerCase().includes(query) ||
      (artist.city || '').toLowerCase().includes(query) ||
      (artist.topTrack || '').toLowerCase().includes(query) ||
      (artist.bio || '').toLowerCase().includes(query);
    return matchesGenre && matchesCity && matchesQuery;
  });

  if (filtered.length === 0) {
    grid.innerHTML = '<div class="card muted">За обраними фільтрами артистів поки не знайдено.</div>';
    return;
  }

  grid.innerHTML = filtered.map(artist => {
    const initials = (artist.name || 'UA').slice(0, 2).toUpperCase();
    return `
      <article class="post-card" onclick="openArtistModal('${escapeHtml(String(artist.id))}')">
        <div>
          <div class="artist-card-header">
            ${artist.imageUrl
              ? `<img loading="lazy" decoding="async" src="${escapeHtml(artist.imageUrl)}" alt="${escapeHtml(artist.name)}" class="artist-avatar" loading="lazy" />`
              : `<div class="artist-avatar-placeholder">${escapeHtml(initials)}</div>`}
            <div>
              <div class="post-meta" style="margin-bottom: 4px; justify-content: flex-start;">
                <span class="cat-badge cat-bands">${escapeHtml(artist.genre || 'Сцена')}</span>
                <span class="read-time-pill">📍 ${escapeHtml(artist.city || 'Україна')}</span>
              </div>
              <h3 style="margin-bottom: 0;">${escapeHtml(artist.name)}</h3>
            </div>
          </div>

          ${artist.topTrack ? `<div class="artist-track-pill"><span>🎵</span><span><b>Хіт / реліз:</b> ${escapeHtml(artist.topTrack)}</span></div>` : ''}
          <p>${escapeHtml(artist.bio)}</p>
        </div>

        <div class="artist-links-row" onclick="event.stopPropagation()">
          ${findRelatedPostForArtist(artist) ? `<button type="button" class="artist-ext-link" style="border-color: var(--accent-primary); color: var(--accent-primary); cursor: pointer;" onclick="openPostModal('${escapeHtml(String(findRelatedPostForArtist(artist).id))}')">Читати розбір →</button>` : ''}
          ${artist.spotifyUrl ? `<a href="${escapeHtml(artist.spotifyUrl)}" target="_blank" rel="noopener" class="artist-ext-link">Spotify ↗</a>` : ''}
          ${artist.youtubeUrl ? `<a href="${escapeHtml(artist.youtubeUrl)}" target="_blank" rel="noopener" class="artist-ext-link">YouTube ↗</a>` : ''}
          ${artist.instagramUrl ? `<a href="${escapeHtml(artist.instagramUrl)}" target="_blank" rel="noopener" class="artist-ext-link">Instagram ↗</a>` : ''}
        </div>
      </article>
    `;
  }).join('');
}

function findRelatedPostForArtist(artist) {
  if (!artist) return null;
  if (artist.relatedPostId) {
    const byId = postsData.find(p => String(p.id) === String(artist.relatedPostId));
    if (byId) return byId;
  }
  const nameLower = (artist.name || '').toLowerCase().trim();
  if (!nameLower) return null;
  return postsData.find(p =>
    (p.title || '').toLowerCase().includes(nameLower) ||
    (p.tags || []).some(t => t.toLowerCase().includes(nameLower))
  ) || null;
}

function findRelatedArtistForPost(post) {
  if (!post) return null;
  const byDirectId = artistsData.find(a => String(a.relatedPostId) === String(post.id));
  if (byDirectId) return byDirectId;
  const titleLower = (post.title || '').toLowerCase();
  const tagsLower = (post.tags || []).map(t => t.toLowerCase());
  return artistsData.find(a => {
    const n = (a.name || '').toLowerCase().trim();
    return n && (titleLower.includes(n) || tagsLower.some(t => t.includes(n)));
  }) || null;
}

function openArtistModal(artistId) {
  const artist = artistsData.find(a => String(a.id) === String(artistId));
  if (!artist) return;

  const ytEmbed = getYoutubeEmbedUrl(artist.youtubeUrl);
  document.getElementById('artistModalBody').innerHTML = `
    <div class="post-meta" style="margin-right: 44px; justify-content: flex-start; gap: 10px;">
      <span class="cat-badge cat-bands">${escapeHtml(artist.genre || 'Сцена')}</span>
      <span class="read-time-pill">📍 ${escapeHtml(artist.city || 'Україна')}</span>
      <button type="button" class="share-link-btn" onclick="copyShareUrl('#artists')">🔗 Поділитися</button>
    </div>
    <h2 style="font-size: 26px; margin-bottom: 10px;">${escapeHtml(artist.name)}</h2>
    ${artist.topTrack ? `<div class="artist-track-pill"><span>🎵</span><span><b>Ключовий реліз:</b> ${escapeHtml(artist.topTrack)}</span></div>` : ''}
    ${artist.imageUrl ? `<img loading="lazy" decoding="async" src="${escapeHtml(artist.imageUrl)}" alt="${escapeHtml(artist.name)}" class="article-cover-full" />` : ''}
    ${ytEmbed ? `<div class="video-embed"><iframe src="${ytEmbed}" allowfullscreen></iframe></div>` : ''}
    <div class="article-body" style="margin-bottom: 20px;">${escapeHtml(artist.bio)}</div>
    <div class="artist-links-row">
      ${findRelatedPostForArtist(artist) ? `<button type="button" class="btn btn-primary" onclick="closeArtistModal(); openPostModal('${escapeHtml(String(findRelatedPostForArtist(artist).id))}')">Читати статтю про гурт →</button>` : ''}
      ${artist.spotifyUrl ? `<a href="${escapeHtml(artist.spotifyUrl)}" target="_blank" rel="noopener" class="btn btn-secondary">Слухати на Spotify ↗</a>` : ''}
      ${artist.youtubeUrl ? `<a href="${escapeHtml(artist.youtubeUrl)}" target="_blank" rel="noopener" class="btn btn-secondary">Дивитись на YouTube ↗</a>` : ''}
      ${artist.instagramUrl ? `<a href="${escapeHtml(artist.instagramUrl)}" target="_blank" rel="noopener" class="btn btn-secondary">Instagram ↗</a>` : ''}
    </div>
  `;

  document.getElementById('artistModal').classList.remove('hidden');
}

function closeArtistModal() {
  document.getElementById('artistModal').classList.add('hidden');
  document.getElementById('artistModalBody').innerHTML = '';
}

async function saveArtistToGithub(e) {
  e.preventDefault();
  const auth = getGithubAuth();
  if (!auth) return;

  const btn = document.getElementById('saveArtistBtn');
  const statusEl = document.getElementById('artistStatus');
  const editingId = document.getElementById('editingArtistId').value.trim();

  btn.disabled = true;
  statusEl.classList.add('hidden');

  try {
    let finalImageUrl = document.getElementById('artistImageUrl').value.trim();

    if (pendingImageFiles.artist) {
      btn.textContent = 'Завантажуємо фото артиста...';
      finalImageUrl = await uploadImageToGithub(auth, pendingImageFiles.artist, 'artist');
    }

    btn.textContent = editingId ? 'Оновлюємо картку артиста...' : 'Зберігаємо артиста в каталог...';

    const artistObj = {
      id: editingId || ('artist_' + Date.now()),
      name: document.getElementById('artistName').value.trim(),
      genre: document.getElementById('artistGenre').value,
      city: document.getElementById('artistCity').value.trim(),
      imageUrl: finalImageUrl,
      topTrack: document.getElementById('artistTopTrack').value.trim(),
      bio: document.getElementById('artistBio').value.trim(),
      spotifyUrl: document.getElementById('artistSpotifyUrl').value.trim(),
      youtubeUrl: document.getElementById('artistYoutubeUrl').value.trim(),
      instagramUrl: document.getElementById('artistInstagramUrl').value.trim()
    };

    const updatedArtists = editingId
      ? artistsData.map(a => String(a.id) === editingId ? artistObj : a)
      : [artistObj, ...artistsData];

    await updateGithubJsonFile(
      auth,
      'data/artists.json',
      updatedArtists,
      editingId ? `Оновлено артиста в каталозі: ${artistObj.name}` : `Додано артиста в каталог: ${artistObj.name}`
    );

    artistsData = updatedArtists;
    cancelEditArtist();
    populateArtistCityFilter();
    renderArtists();
    renderAdminArtistsList();

    statusEl.className = 'alert alert-success';
    statusEl.textContent = editingId ? 'Картку артиста оновлено.' : 'Артиста додано до каталогу.';
    statusEl.classList.remove('hidden');
  } catch (err) {
    statusEl.className = 'alert alert-error';
    statusEl.textContent = 'Помилка збереження: ' + err.message;
    statusEl.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.textContent = document.getElementById('editingArtistId').value ? 'Оновити артиста' : 'Зберегти артиста';
  }
}

function startEditArtist(artistId) {
  const artist = artistsData.find(a => String(a.id) === String(artistId));
  if (!artist) return;

  document.getElementById('editingArtistId').value = artist.id;
  document.getElementById('artistName').value = artist.name || '';
  document.getElementById('artistGenre').value = artist.genre || 'Інді / Альтернатива';
  document.getElementById('artistCity').value = artist.city || '';
  document.getElementById('artistImageUrl').value = artist.imageUrl || '';
  document.getElementById('artistTopTrack').value = artist.topTrack || '';
  document.getElementById('artistBio').value = artist.bio || '';
  document.getElementById('artistSpotifyUrl').value = artist.spotifyUrl || '';
  document.getElementById('artistYoutubeUrl').value = artist.youtubeUrl || '';
  document.getElementById('artistInstagramUrl').value = artist.instagramUrl || '';

  handleImageUrlPreview('artist');
  document.getElementById('artistFormHeading').textContent = `Редагування: ${artist.name}`;
  document.getElementById('saveArtistBtn').textContent = 'Оновити артиста';
  document.getElementById('cancelEditArtistBtn').classList.remove('hidden');
  document.getElementById('artistStatus').classList.add('hidden');
  document.getElementById('adminArtistsPanel')?.scrollIntoView({ behavior: 'smooth' });
}

function cancelEditArtist() {
  document.getElementById('editingArtistId').value = '';
  document.getElementById('newArtistForm').reset();
  clearSelectedImage('artist');
  document.getElementById('artistFormHeading').textContent = 'Додати артиста в каталог';
  document.getElementById('saveArtistBtn').textContent = 'Зберегти артиста';
  document.getElementById('cancelEditArtistBtn').classList.add('hidden');
}

async function deleteArtistFromGithub(artistId) {
  if (!artistId) return;
  if (!confirm('Видалити цього артиста з каталогу?')) return;
  const auth = getGithubAuth();
  if (!auth) return;

  const targetId = String(artistId);
  const updatedArtists = artistsData.filter(a => String(a.id) !== targetId);

  try {
    await updateGithubJsonFile(
      auth,
      'data/artists.json',
      updatedArtists,
      `Видалено артиста з каталогу (${targetId})`
    );
    artistsData = updatedArtists;
    if (document.getElementById('editingArtistId').value === targetId) {
      cancelEditArtist();
    }
    populateArtistCityFilter();
    renderArtists();
    renderAdminArtistsList();
  } catch (err) {
    alert('Помилка видалення артиста: ' + err.message);
  }
}

function renderAdminArtistsList() {
  const listEl = document.getElementById('adminArtistsList');
  if (!listEl) return;

  if (artistsData.length === 0) {
    listEl.innerHTML = '<p class="muted small">Каталог артистів поки порожній.</p>';
    return;
  }

  listEl.innerHTML = artistsData.map((a, idx) => {
    const safeId = escapeHtml(String(a.id ?? idx));
    return `
      <div class="admin-post-item">
        <div>
          <div class="admin-post-item-title">${escapeHtml(a.name)}</div>
          <div class="muted small">${escapeHtml(a.genre || '')} • ${escapeHtml(a.city || '')}</div>
        </div>
        <div style="display: flex; gap: 6px; flex-wrap: wrap;">
          <button type="button" class="btn btn-edit" data-artist-id="${safeId}" onclick="startEditArtist(this.dataset.artistId)">Редагувати</button>
          <button type="button" class="btn btn-danger" data-artist-id="${safeId}" onclick="deleteArtistFromGithub(this.dataset.artistId)">Видалити</button>
        </div>
      </div>
    `;
  }).join('');
}

// ==================== ПОСТИ ТА СТОРІНКИ (З РЕДАГУВАННЯМ) ====================

async function publishPostToGithub(e) {
  e.preventDefault();
  const auth = getGithubAuth();
  if (!auth) return;

  const btn = document.getElementById('publishBtn');
  const statusEl = document.getElementById('publishStatus');
  const editingId = document.getElementById('editingPostId').value.trim();

  btn.disabled = true;
  statusEl.classList.add('hidden');

  try {
    let finalImageUrl = document.getElementById('postImageUrl').value.trim();

    if (pendingImageFiles.post) {
      btn.textContent = 'Завантажуємо зображення у GitHub...';
      finalImageUrl = await uploadImageToGithub(auth, pendingImageFiles.post, 'post');
    }

    btn.textContent = editingId ? 'Оновлюємо публікацію...' : 'Зберігаємо статтю в репозиторій...';

    const existingPost = editingId ? postsData.find(p => String(p.id) === editingId) : null;

    const postObj = {
      id: editingId || ('post_' + Date.now()),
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
      date: existingPost?.date || new Date().toISOString().split('T')[0]
    };

    const updatedPosts = editingId
      ? postsData.map(p => String(p.id) === editingId ? postObj : p)
      : [postObj, ...postsData];

    await updateGithubJsonFile(
      auth,
      'data/posts.json',
      updatedPosts,
      editingId ? `Оновлено пост: ${postObj.title}` : `Новий пост: ${postObj.title}`
    );

    postsData = updatedPosts;
    cancelEditPost();
    renderPosts();
    renderAdminPostsList();

    statusEl.className = 'alert alert-success';
    statusEl.textContent = editingId ? 'Зміни у статті успішно збережено.' : 'Матеріал успішно опубліковано.';
    statusEl.classList.remove('hidden');
  } catch (err) {
    statusEl.className = 'alert alert-error';
    statusEl.textContent = 'Помилка збереження: ' + err.message;
    statusEl.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.textContent = document.getElementById('editingPostId').value ? 'Зберегти зміни' : 'Опублікувати матеріал';
  }
}

function startEditPost(postId) {
  const post = postsData.find(p => String(p.id) === String(postId));
  if (!post) return;

  document.getElementById('editingPostId').value = post.id;
  document.getElementById('postCategory').value = post.category || 'bands';
  document.getElementById('postTitle').value = post.title || '';
  document.getElementById('postImageUrl').value = post.imageUrl || '';
  document.getElementById('postExcerpt').value = post.excerpt || '';
  document.getElementById('postYoutube').value = post.youtubeUrl || '';
  document.getElementById('postTags').value = (post.tags || []).join(', ');
  document.getElementById('postContent').value = post.content || '';

  handleImageUrlPreview('post');
  document.getElementById('postFormHeading').textContent = 'Редагування публікації';
  document.getElementById('publishBtn').textContent = 'Зберегти зміни';
  document.getElementById('cancelEditPostBtn').classList.remove('hidden');
  document.getElementById('publishStatus').classList.add('hidden');
  document.getElementById('adminPostsPanel')?.scrollIntoView({ behavior: 'smooth' });
}

function cancelEditPost() {
  document.getElementById('editingPostId').value = '';
  document.getElementById('newPostForm').reset();
  clearSelectedImage('post');
  document.getElementById('postFormHeading').textContent = 'Нова публікація';
  document.getElementById('publishBtn').textContent = 'Опублікувати матеріал';
  document.getElementById('cancelEditPostBtn').classList.add('hidden');
}

async function deletePostFromGithub(postId) {
  if (!postId) return;
  if (!confirm('Видалити цю публікацію з репозиторію?')) return;
  const auth = getGithubAuth();
  if (!auth) {
    alert('Сесія адміністратора не активна. Увійдіть повторно.');
    return;
  }

  const targetId = String(postId);
  const updatedPosts = postsData.filter(p => String(p.id) !== targetId);

  if (updatedPosts.length === postsData.length) {
    alert('Пост із таким ID не знайдено у списку.');
    return;
  }

  try {
    await updateGithubJsonFile(
      auth,
      'data/posts.json',
      updatedPosts,
      `Видалено публікацію (${targetId})`
    );
    postsData = updatedPosts;
    if (document.getElementById('editingPostId').value === targetId) {
      cancelEditPost();
    }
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

  listEl.innerHTML = postsData.map((p, idx) => {
    const safeId = escapeHtml(String(p.id ?? idx));
    return `
      <div class="admin-post-item">
        <div>
          <div class="admin-post-item-title">${escapeHtml(p.title)}</div>
          <div class="muted small">${escapeHtml(getCategoryLabel(p.category))} • ${escapeHtml(p.date || '')} ${p.imageUrl ? '• 🖼️ з фото' : ''}</div>
        </div>
        <div style="display: flex; gap: 6px; flex-wrap: wrap;">
          <button type="button" class="btn btn-edit" data-post-id="${safeId}" onclick="startEditPost(this.dataset.postId)">Редагувати</button>
          <button type="button" class="btn btn-danger" data-post-id="${safeId}" onclick="deletePostFromGithub(this.dataset.postId)">Видалити</button>
        </div>
      </div>
    `;
  }).join('');
}

async function createPageToGithub(e) {
  e.preventDefault();
  const auth = getGithubAuth();
  if (!auth) return;

  const btn = document.getElementById('createPageBtn');
  const statusEl = document.getElementById('pageStatus');
  const editingId = document.getElementById('editingPageId').value.trim();

  btn.disabled = true;
  statusEl.classList.add('hidden');

  try {
    let finalImageUrl = document.getElementById('pageImageUrl').value.trim();

    if (pendingImageFiles.page) {
      btn.textContent = 'Завантажуємо зображення сторінки у GitHub...';
      finalImageUrl = await uploadImageToGithub(auth, pendingImageFiles.page, 'page');
    }

    btn.textContent = editingId ? 'Оновлюємо сторінку...' : 'Створюємо сторінку...';

    const existingPage = editingId ? pagesData.find(p => String(p.id) === editingId) : null;

    const pageObj = {
      id: editingId || ('page_' + Date.now()),
      menuTitle: document.getElementById('pageMenuTitle').value.trim(),
      fullTitle: document.getElementById('pageFullTitle').value.trim(),
      subtitle: document.getElementById('pageSubtitle').value.trim(),
      imageUrl: finalImageUrl,
      youtubeUrl: document.getElementById('pageYoutube').value.trim(),
      content: document.getElementById('pageContent').value.trim(),
      allowPosts: document.getElementById('pageAllowPosts').checked,
      date: existingPage?.date || new Date().toISOString().split('T')[0]
    };

    const updatedPages = editingId
      ? pagesData.map(p => String(p.id) === editingId ? pageObj : p)
      : [...pagesData, pageObj];

    await updateGithubJsonFile(
      auth,
      'data/pages.json',
      updatedPages,
      editingId ? `Оновлено сторінку сайту: ${pageObj.menuTitle}` : `Створено нову сторінку сайту: ${pageObj.menuTitle}`
    );

    pagesData = updatedPages;
    cancelEditPage();

    renderCustomNavigation();
    updatePostCategorySelect();
    renderAdminPagesList();

    statusEl.className = 'alert alert-success';
    statusEl.textContent = editingId
      ? `Сторінку «${pageObj.menuTitle}» оновлено!`
      : `Сторінку «${pageObj.menuTitle}» створено! Кнопка вже з'явилася у верхньому меню.`;
    statusEl.classList.remove('hidden');
  } catch (err) {
    statusEl.className = 'alert alert-error';
    statusEl.textContent = 'Помилка збереження сторінки: ' + err.message;
    statusEl.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.textContent = document.getElementById('editingPageId').value ? 'Зберегти зміни' : 'Створити сторінку';
  }
}

function startEditPage(pageId) {
  const page = pagesData.find(p => String(p.id) === String(pageId));
  if (!page) return;

  document.getElementById('editingPageId').value = page.id;
  document.getElementById('pageMenuTitle').value = page.menuTitle || '';
  document.getElementById('pageFullTitle').value = page.fullTitle || '';
  document.getElementById('pageSubtitle').value = page.subtitle || '';
  document.getElementById('pageImageUrl').value = page.imageUrl || '';
  document.getElementById('pageYoutube').value = page.youtubeUrl || '';
  document.getElementById('pageContent').value = page.content || '';
  document.getElementById('pageAllowPosts').checked = page.allowPosts !== false;

  handleImageUrlPreview('page');
  document.getElementById('pageFormHeading').textContent = `Редагування: ${page.menuTitle}`;
  document.getElementById('createPageBtn').textContent = 'Зберегти зміни';
  document.getElementById('cancelEditPageBtn').classList.remove('hidden');
  document.getElementById('pageStatus').classList.add('hidden');
  document.getElementById('adminPagesPanel')?.scrollIntoView({ behavior: 'smooth' });
}

function cancelEditPage() {
  document.getElementById('editingPageId').value = '';
  document.getElementById('newPageForm').reset();
  document.getElementById('pageAllowPosts').checked = true;
  clearSelectedImage('page');
  document.getElementById('pageFormHeading').textContent = 'Нова сторінка в меню';
  document.getElementById('createPageBtn').textContent = 'Створити сторінку';
  document.getElementById('cancelEditPageBtn').classList.add('hidden');
}

async function deletePageFromGithub(pageId) {
  if (!pageId) return;
  if (!confirm('Видалити цю сторінку з меню та репозиторію?')) return;
  const auth = getGithubAuth();
  if (!auth) return;

  const targetId = String(pageId);
  const updatedPages = pagesData.filter(p => String(p.id) !== targetId);

  try {
    await updateGithubJsonFile(
      auth,
      'data/pages.json',
      updatedPages,
      `Видалено сторінку сайту (${targetId})`
    );
    pagesData = updatedPages;
    if (document.getElementById('editingPageId').value === targetId) {
      cancelEditPage();
    }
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

  listEl.innerHTML = pagesData.map((p, idx) => {
    const safeId = escapeHtml(String(p.id ?? idx));
    return `
      <div class="admin-post-item">
        <div>
          <div class="admin-post-item-title">${escapeHtml(p.menuTitle)}</div>
          <div class="muted small">${escapeHtml(p.fullTitle)} • ${escapeHtml(p.date || '')} ${p.imageUrl ? '• 🖼️ з фото' : ''}</div>
        </div>
        <div style="display: flex; gap: 6px; flex-wrap: wrap;">
          <button type="button" class="btn btn-secondary" data-page-id="${safeId}" onclick="switchTab(this.dataset.pageId)">Відкрити</button>
          <button type="button" class="btn btn-edit" data-page-id="${safeId}" onclick="startEditPage(this.dataset.pageId)">Редагувати</button>
          <button type="button" class="btn btn-danger" data-page-id="${safeId}" onclick="deletePageFromGithub(this.dataset.pageId)">Видалити</button>
        </div>
      </div>
    `;
  }).join('');
}

async function syncFromGithub() {
  await loadInitialData();
  refreshAllViews();
  alert('Дані успішно оновлено!');
}

function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
// Автоматично оновлюємо абсолютний URL для Open Graph прев'ю при завантаженні сторінки
(function syncOpenGraphUrls() {
  try {
    const absImageUrl = new URL('images/og-preview.jpg', window.location.href).href;
    const ogImg = document.querySelector('meta[property="og:image"]');
    const twImg = document.querySelector('meta[name="twitter:image"]');
    if (ogImg) ogImg.setAttribute('content', absImageUrl);
    if (twImg) twImg.setAttribute('content', absImageUrl);
  } catch (e) {}
})();
