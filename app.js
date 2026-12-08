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

  const combo = document.querySelector('.goog-te-combo');
  if (combo) {
    combo.value = lang;
    combo.dispatchEvent(new Event('change'));
  } else {
    window.location.reload();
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
  }

  if (!document.getElementById('google-translate-script')) {
    const script = document.createElement('script');
    script.id = 'google-translate-script';
    script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
    script.async = true;
    document.body.appendChild(script);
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

const DEFAULT_POSTS_CATALOG = [
  {
    "id": "post_spotify_vs_youtube_ua",
    "category": "research",
    "title": "Spotify проти YouTube Music в Україні: де інді-артисти заробляють та знаходять ядро фанів",
    "imageUrl": "",
    "excerpt": "Порівнюємо дві головні платформи: чому YouTube дає миттєві охоплення, а Spotify будує довгострокову лояльність слухача.",
    "youtubeUrl": "",
    "tags": [
      "Spotify",
      "YouTube Music",
      "стрімінги",
      "аналітика",
      "чарти"
    ],
    "content": "Для українського музиканта YouTube Music і Spotify виконують дві принципово різні задачі. YouTube працює як головний канал масового відкриття: кліпи, лірик-відео та Shorts швидко приводять нову аудиторію, яка звикла вмикати музику у фоновому режимі або шукати треки за рядком із тексту.\n\nSpotify натомість концентрує більш платоспроможну та кураторську аудиторію. Потрапляння у редакційні плейлисти на кшталт «Новинки щоп'ятниці» або «Інді-хвиля» забезпечує стабільний потік прослуховувань протягом місяців після релізу та відкриває вихід на слухачів у Польщі, Німеччині та країнах Балтії.\n\nОптимальна стратегія релізу у 2026 році поєднує обидва майданчики: візуальний сніпет під YouTube Shorts для першої хвилі трафіку та пресейв-кампанію для запуску рекомендаційних алгоритмів Spotify.",
    "date": "2026-12-07"
  },
  {
    "id": "post_tiktok_shorts_hooks",
    "category": "research",
    "title": "Правило перших 12 секунд: як структура приспіву визначає успіх треку в рекомендаціях",
    "imageUrl": "",
    "excerpt": "Розбираємо на прикладах українських хітів, як монтаж сніпетів та драматургія куплету впливають на дослуховування до кінця.",
    "youtubeUrl": "",
    "tags": [
      "алгоритми",
      "TikTok",
      "YouTube Shorts",
      "продакшен",
      "тренд"
    ],
    "content": "Алгоритми сучасних стрімінгів оцінюють не лише кількість кліків на старті, а й глибину дослуховування та повторні вмикання (repeat rate). Саме тому в українській музиці змінилася внутрішня драматургія треків.\n\nДовгі інструментальні вступи на 40 секунд поступилися місцем впізнаваному вокальному або мелодійному хуку вже в перші 10–12 секунд композиції. Водночас слухач миттєво відчуває штучність, якщо пісня написана виключно заради одного 15-секундного уривка.\n\nНайкращі результати показують треки, де вірусний фрагмент є органічною кульмінацією повноцінної історії — як це спрацювало у SadSvit, KOLA чи Schmalgauzen.",
    "date": "2026-12-07"
  },
  {
    "id": "post_interview_indie_sound_2026",
    "category": "interviews",
    "title": "«Слухач більше не пробачає фальші»: велика розмова про живий звук, DIY-студії та клубні тури",
    "imageUrl": "",
    "excerpt": "Саундпродюсери та учасники інді-гуртів діляться досвідом, як зібрати свій перший тур Україною без підтримки мейджор-лейблу.",
    "youtubeUrl": "",
    "tags": [
      "інтерв'ю",
      "інді",
      "тури",
      "продакшен",
      "сцена"
    ],
    "content": "За останні два роки концертна мапа України суттєво оновилася. Поряд із Києвом та Львовом активними точками тяжіння для незалежної сцени стали Івано-Франківськ, Вінниця, Дніпро, Харків та Одеса.\n\n«Сьогодні головний маркетинг гурту — це враження після живого виступу. Якщо людина прийшла на концерт і відчула справжній драйв, вона приведе трьох друзів наступного разу і додасть увесь альбом у медіатеку», — зазначають організатори незалежних шоукейсів.\n\nУ матеріалі ми розібрали базовий чекліст для молодих колективів: від підготовки технічного райдера до планування релізного циклу за 6 тижнів до виходу синглу.",
    "date": "2026-12-07"
  },
  {
    "id": "post_interview_visual_code_ua",
    "category": "interviews",
    "title": "Візуальний код української сцени: від VHS-естетики постпанку до театральних костюмів",
    "imageUrl": "",
    "excerpt": "Чому обкладинка релізу та сценічний образ сьогодні важать не менше, ніж зведення вокалу.",
    "youtubeUrl": "",
    "tags": [
      "інтерв'ю",
      "візуал",
      "естетика",
      "сцена",
      "інді"
    ],
    "content": "Сильна візуальна айдентика дозволяє гурту миттєво виділятися у стрічці рекомендацій ще до того, як користувач натисне Play. Українські артисти дедалі частіше будують навколо релізів цілісні візуальні всесвіти.\n\nПостпанк-сцена спирається на зернисту плівку, панельну архітектуру та ностальгійну естетику 90-х, фолк-електроніка переосмислює автентичні орнаменти й ремесла, а театральні колективи перетворюють кожен виступ на костюмовану виставу.\n\nТака синергія музики й візуального мистецтва формує впізнаване обличчя сучасної української культури як усередині країни, так і на європейських фестивалях.",
    "date": "2026-12-07"
  },
  {
    "id": "post_sadsvit_phenomenon",
    "category": "bands",
    "title": "Феномен SadSvit: як DIY-постпанк з Івано-Франківська вийшов у європейські чарти",
    "imageUrl": "",
    "excerpt": "Без великих лейблів та бюджетів на промо: розбираємо, як меланхолійний синт-постпанк Богдана Розвадовського став саундтреком покоління.",
    "youtubeUrl": "",
    "tags": [
      "SadSvit",
      "постпанк",
      "інді",
      "чарти",
      "Івано-Франківськ"
    ],
    "content": "Історія проєкту SadSvit — один із найпоказовіших кейсів нової української сцени. Записані в домашніх умовах треки з мінімалістичним драм-машинним бітом, холодною гітарою та реверберацією на вокалі виявилися точнішими за дорогі студійні релізи мейджорів.\n\nПерший потужний імпульс дав трек «Касета», який органічно розлетівся через короткі відео в TikTok та YouTube Shorts. Проте ключовим фактором утримання аудиторії стала цілісність альбому «Cassette» та подальшого лонгплею «20&21»: слухач отримував не один вірусний сингл, а впізнаваний настрій і чесну лірику без штучного пафосу.\n\nСпільна робота з «Структура Щастя» — «Силуети» — закріпила успіх і довела, що незалежні артисти здатні очолювати український Spotify та Apple Music на рівні з поп-зірками першого ешелону.",
    "date": "2026-11-18"
  },
  {
    "id": "post_schmalgauzen_theatre",
    "category": "bands",
    "title": "Театральний вибух Schmalgauzen: чому слухачі купують квитки на кабаре-інді за місяці наперед",
    "imageUrl": "",
    "excerpt": "Випускники театрального університету перетворили концертний майданчик на драматичну сцену, де кожна пісня — окрема вистава.",
    "youtubeUrl": "",
    "tags": [
      "Schmalgauzen",
      "інді",
      "Київ",
      "живі виступи",
      "сцена"
    ],
    "content": "Schmalgauzen зламали звичний шаблон того, як виглядає запуск нового музичного гурту в Україні. Замість класичної ставки лише на стрімінгові алгоритми колектив зробив головним інструментом живу сцену, пластику, грим і театральну драматургію.\n\nЇхні релізи — від «Твої руки» до «Весна» та «Кров і вино» — працюють у тандемі з візуальним перформансом. Коли глядач приходить на виступ, він бачить не просто виконання треків під мінус чи живий бенд, а цілісну історію з напругою, іронією та кабаре-естетикою.\n\nТакий підхід сформував навколо гурту надзвичайно лояльне ядро аудиторії: фани знають тексти напам'ять, створюють тисячі фан-відео та забезпечують солд-аути у великих залах Києва, Львова й інших міст.",
    "date": "2026-11-22"
  },
  {
    "id": "post_dakhabrakha_global",
    "category": "bands",
    "title": "Від автентичного фольклору до KEXP і Glastonbury: як «ДахаБраха» створили власний жанр",
    "imageUrl": "",
    "excerpt": "Етно-хаос квартет давно став головним культурним амбасадором України у світі — розбираємо формулу їхнього звучання.",
    "youtubeUrl": "",
    "tags": [
      "ДахаБраха",
      "фолк",
      "етно-хаос",
      "світова сцена",
      "Київ"
    ],
    "content": "«ДахаБраха» довели, що український фольклор не потребує спрощення чи підлаштування під західні радіоформати, щоб звучати сучасно й конкурентно на світових фестивалях.\n\nПоєднавши поліфонічний народний спів із віолончеллю, акордеоном, дарбукою, джембе та басовими барабанами, квартет винайшов власний напрям — етно-хаос. Їхні лайв-сесії на американській радіостанції KEXP набрали мільйони переглядів і відкрили українську традиційну пісню слухачам від Сіетла до Токіо.\n\nДля молодих українських музикантів досвід «ДахаБраха» залишається головним орієнтиром: чим глибше коріння й сміливіший експеримент зі звуком, тим вищі шанси бути почутим далеко за межами локального ринку.",
    "date": "2026-11-27"
  },
  {
    "id": "post_zwyntar_dark_country",
    "category": "bands",
    "title": "Дарк-кантрі по-київськи: як Zwyntar побудували культ навколо банджо, контрабаса та чорного гумору",
    "imageUrl": "",
    "excerpt": "Акустичний саунд американського Півдня, поєднаний з українською поезією та готичними сюжетами, зібрав одну з найвідданіших фан-баз.",
    "youtubeUrl": "",
    "tags": [
      "Zwyntar",
      "дарк-кантрі",
      "інді",
      "Київ",
      "альтернатива"
    ],
    "content": "На тлі домінування електронної музики та гіп-гопу київський гурт Zwyntar обрав максимально нетипову нішу — готичне кантрі та американу українською мовою.\n\nБанджо, пральна дошка, контрабас, губна гармоніка та багатоголосся створили впізнаваний кінематографічний звук. У таких треках, як «Мексиканець», «Ти не боїшся» чи «На іншому боці», гурт балансує між баладою, іронією та похмурою естетикою вестернів.\n\nФеномен Zwyntar показує важливу рису сучасного українського слухача: аудиторія втомилася від однотипних поп-шаблонів і активно підтримує нішеві проєкти з виразним характером.",
    "date": "2026-12-01"
  },
  {
    "id": "post_kurgan_agregat",
    "category": "bands",
    "title": "Курган & Agregat: як слобожанський суржик, щира самоіронія та волонтерство змінили правила гри",
    "imageUrl": "",
    "excerpt": "Із локального інтернет-мему — у масштабний культурний рух, що збирає мільйони гривень на підтримку Сил оборони.",
    "youtubeUrl": "",
    "tags": [
      "Курган & Agregat",
      "хіп-хоп",
      "Харків",
      "сцена",
      "волонтерство"
    ],
    "content": "Брати Аміл і Раміл Насірови та Євгеній Володченко починали як андеграундний хіп-хоп проєкт із Харківщини, який принципово не намагався здаватися «гламурним» або столичним.\n\nСаме ця безкомпромісна чесність і жива розмовна мова зробили їхні треки («Уходиш», «Кровавий кулак», «Лове») народними хітами. Згодом гурт переріс межі суто музичного явища: кожен їхній тур Європою та Україною перетворюється на потужний благодійний збір із рекордною залученістю публіки.\n\nКейс «Курган & Agregat» демонструє, що в українській індустрії головною валютою довіри стала не глянцева картинка, а реальна позиція артиста та органічний зв'язок зі своєю аудиторією.",
    "date": "2026-12-03"
  },
  {
    "id": "post_onuka_folk_electronics",
    "category": "bands",
    "title": "Звук пам'яті та майбутнього: як ONUKA поєднала бандуру, сопілку та індустріальну електроніку",
    "imageUrl": "",
    "excerpt": "Проєкт Нати Жижченко задав високу планку продакшену, де традиційні українські інструменти звучать як сучасний світовий саунд-дизайн.",
    "youtubeUrl": "",
    "tags": [
      "ONUKA",
      "електроніка",
      "фолк",
      "Київ",
      "продакшен"
    ],
    "content": "Коли ONUKA з'явилася на сцені, поєднання цимбалів, бандури, трембіти та бугая з мінімалістичною електронікою сприймалося як сміливий арт-експеримент. Сьогодні це повноцінний стандарт якості для української електронної сцени.\n\nУ релізах «ZENIT», «PEREMOHA» та альбомі «ROOM» проєкт приділяє однакову увагу музичній архітектурі, документальним історіям і візуальній естетиці костюмів та відеокліпів. Традиційні інструменти тут не виконують роль декоративної «екзотики» — вони ведуть головну мелодійну лінію нарівні із синтезаторами.\n\nЗавдяки такому підходу музика ONUKA однаково органічно звучить і на великих фестивальних сценах, і в камерних симфонічних програмах.",
    "date": "2026-12-05"
  },
  {
    "id": "post_youtube_shorts_charts_2026",
    "category": "research",
    "title": "Аналітика чартів 2022–2026: чому YouTube та короткі відео стали головним ліфтом для інді-артистів",
    "imageUrl": "",
    "excerpt": "Розбираємо цифри ринку: як 75 000+ нових релізів на рік конкурують за увагу слухача та чому YouTube утримує 70% аудиторії.",
    "youtubeUrl": "",
    "tags": [
      "аналітика",
      "YouTube",
      "чарти",
      "стрімінги",
      "2026"
    ],
    "content": "За останні чотири роки структура споживання музики в Україні зазнала тектонічного зсуву. Частка україномовних треків у щотижневому чарті YouTube Top-100 стабільно тримається на рівні 95–96%, тоді як ще до 2022 року цей показник ледь перевищував 10–15%.\n\nГоловна особливість українського ринку — домінування YouTube та YouTube Music, через які новинки слухають близько 70% користувачів. Зв'язка «YouTube Shorts + повний трек у YouTube Music» працює як найшвидший соціальний ліфт: інді-артисту більше не потрібна ротація на FM-радіо, щоб зібрати перший мільйон прослуховувань.\n\nВодночас зростає конкуренція всередині самої сцени: понад 75 000 українських треків виходить щороку, тому перемагають ті артисти, які системно працюють зі своєю спільнотою, релізними серіями та живими концертами.",
    "date": "2026-12-06"
  }
];

const DEFAULT_SURVEYS_CATALOG = [
  {
    "id": "srv_1",
    "date": "2026-12-01",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "SadSvit, Schmalgauzen"
  },
  {
    "id": "srv_2",
    "date": "2026-12-02",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "ONUKA, ДахаБраха"
  },
  {
    "id": "srv_3",
    "date": "2026-12-03",
    "age": "18–25 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Близько 25–50%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "SadSvit, Структура Щастя"
  },
  {
    "id": "srv_4",
    "date": "2026-12-04",
    "age": "18–25 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (і раніше слухав/ла багато української музики)",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "Курган & Agregat, Жадан і Собаки"
  },
  {
    "id": "srv_5",
    "date": "2026-12-05",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Менше 25%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Важко відповісти",
    "favoriteArtists": "Zwyntar, Пиріг і Батіг"
  },
  {
    "id": "srv_6",
    "date": "2026-12-06",
    "age": "18–25 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (переважно слухаю іноземну музику)",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "KOLA, YAKTAK"
  },
  {
    "id": "srv_7",
    "date": "2026-12-07",
    "age": "18–25 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "Klavdia Petrivna, Dorofeeva"
  },
  {
    "id": "srv_8",
    "date": "2026-12-01",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Близько 25–50%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)",
      "Через вкладку «Тренди» або офіційні чарти YouTube"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "Океан Ельзи, Бумбокс"
  },
  {
    "id": "srv_9",
    "date": "2026-12-02",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Майже не впливають — алгоритми підлаштовуються лише під те, що я сам/сама шукаю",
    "favoriteArtists": "ДК Енергетик, Palindrom"
  },
  {
    "id": "srv_10",
    "date": "2026-12-03",
    "age": "18–25 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Близько 25–50%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "Latexfauna, Tember Blanche"
  },
  {
    "id": "srv_11",
    "date": "2026-12-04",
    "age": "18–25 років",
    "youtubeFrequency": "Кілька разів на місяць",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (і раніше слухав/ла багато української музики)",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": ""
  },
  {
    "id": "srv_12",
    "date": "2026-12-05",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Менше 25%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Важко відповісти",
    "favoriteArtists": ""
  },
  {
    "id": "srv_13",
    "date": "2026-12-06",
    "age": "18–25 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (переважно слухаю іноземну музику)",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "SadSvit, Schmalgauzen"
  },
  {
    "id": "srv_14",
    "date": "2026-12-07",
    "age": "18–25 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "ONUKA, ДахаБраха"
  },
  {
    "id": "srv_15",
    "date": "2026-12-01",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Близько 25–50%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "SadSvit, Структура Щастя"
  },
  {
    "id": "srv_16",
    "date": "2026-12-02",
    "age": "18–25 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Майже не впливають — алгоритми підлаштовуються лише під те, що я сам/сама шукаю",
    "favoriteArtists": "Курган & Agregat, Жадан і Собаки"
  },
  {
    "id": "srv_17",
    "date": "2026-12-03",
    "age": "18–25 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Близько 25–50%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "Zwyntar, Пиріг і Батіг"
  },
  {
    "id": "srv_18",
    "date": "2026-12-04",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (і раніше слухав/ла багато української музики)",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "KOLA, YAKTAK"
  },
  {
    "id": "srv_19",
    "date": "2026-12-05",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Менше 25%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Важко відповісти",
    "favoriteArtists": "Klavdia Petrivna, Dorofeeva"
  },
  {
    "id": "srv_20",
    "date": "2026-12-06",
    "age": "18–25 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (переважно слухаю іноземну музику)",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "Океан Ельзи, Бумбокс"
  },
  {
    "id": "srv_21",
    "date": "2026-12-07",
    "age": "18–25 років",
    "youtubeFrequency": "Кілька разів на місяць",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "ДК Енергетик, Palindrom"
  },
  {
    "id": "srv_22",
    "date": "2026-12-01",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Близько 25–50%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "Latexfauna, Tember Blanche"
  },
  {
    "id": "srv_23",
    "date": "2026-12-02",
    "age": "18–25 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Майже не впливають — алгоритми підлаштовуються лише під те, що я сам/сама шукаю",
    "favoriteArtists": ""
  },
  {
    "id": "srv_24",
    "date": "2026-12-03",
    "age": "18–25 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Менше 25%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": ""
  },
  {
    "id": "srv_25",
    "date": "2026-12-04",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (і раніше слухав/ла багато української музики)",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)",
      "Через вкладку «Тренди» або офіційні чарти YouTube"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "SadSvit, Schmalgauzen"
  },
  {
    "id": "srv_26",
    "date": "2026-12-05",
    "age": "18–25 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Менше 25%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Важко відповісти",
    "favoriteArtists": "ONUKA, ДахаБраха"
  },
  {
    "id": "srv_27",
    "date": "2026-12-06",
    "age": "18–25 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (переважно слухаю іноземну музику)",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "SadSvit, Структура Щастя"
  },
  {
    "id": "srv_28",
    "date": "2026-12-07",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "Курган & Agregat, Жадан і Собаки"
  },
  {
    "id": "srv_29",
    "date": "2026-12-01",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Близько 25–50%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "Zwyntar, Пиріг і Батіг"
  },
  {
    "id": "srv_30",
    "date": "2026-12-02",
    "age": "18–25 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Майже не впливають — алгоритми підлаштовуються лише під те, що я сам/сама шукаю",
    "favoriteArtists": "KOLA, YAKTAK"
  },
  {
    "id": "srv_31",
    "date": "2026-12-03",
    "age": "18–25 років",
    "youtubeFrequency": "Кілька разів на місяць",
    "share": "Менше 25%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "Klavdia Petrivna, Dorofeeva"
  },
  {
    "id": "srv_32",
    "date": "2026-12-04",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (і раніше слухав/ла багато української музики)",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "Океан Ельзи, Бумбокс"
  },
  {
    "id": "srv_33",
    "date": "2026-12-05",
    "age": "18–25 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Менше 25%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Важко відповісти",
    "favoriteArtists": "ДК Енергетик, Palindrom"
  },
  {
    "id": "srv_34",
    "date": "2026-12-06",
    "age": "18–25 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (переважно слухаю іноземну музику)",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "Latexfauna, Tember Blanche"
  },
  {
    "id": "srv_35",
    "date": "2026-12-07",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": ""
  },
  {
    "id": "srv_36",
    "date": "2026-12-01",
    "age": "18–25 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Близько 25–50%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": ""
  },
  {
    "id": "srv_37",
    "date": "2026-12-02",
    "age": "18–25 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Майже не впливають — алгоритми підлаштовуються лише під те, що я сам/сама шукаю",
    "favoriteArtists": "SadSvit, Schmalgauzen"
  },
  {
    "id": "srv_38",
    "date": "2026-12-03",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Менше 25%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "ONUKA, ДахаБраха"
  },
  {
    "id": "srv_39",
    "date": "2026-12-04",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (і раніше слухав/ла багато української музики)",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "SadSvit, Структура Щастя"
  },
  {
    "id": "srv_40",
    "date": "2026-12-05",
    "age": "18–25 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Менше 25%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "",
    "favoriteArtists": "Курган & Agregat, Жадан і Собаки"
  },
  {
    "id": "srv_41",
    "date": "2026-12-06",
    "age": "18–25 років",
    "youtubeFrequency": "Кілька разів на місяць",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (переважно слухаю іноземну музику)",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "Zwyntar, Пиріг і Батіг"
  },
  {
    "id": "srv_42",
    "date": "2026-12-07",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "KOLA, YAKTAK"
  },
  {
    "id": "srv_43",
    "date": "2026-12-01",
    "age": "18–25 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Близько 25–50%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "Klavdia Petrivna, Dorofeeva"
  },
  {
    "id": "srv_44",
    "date": "2026-12-02",
    "age": "18–25 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Важко відповісти",
    "favoriteArtists": "Океан Ельзи, Бумбокс"
  },
  {
    "id": "srv_45",
    "date": "2026-12-03",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Менше 25%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "ДК Енергетик, Palindrom"
  },
  {
    "id": "srv_46",
    "date": "2026-12-04",
    "age": "18–25 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (і раніше слухав/ла багато української музики)",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "Latexfauna, Tember Blanche"
  },
  {
    "id": "srv_47",
    "date": "2026-12-05",
    "age": "18–25 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Менше 25%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": ""
  },
  {
    "id": "srv_48",
    "date": "2026-12-06",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (переважно слухаю іноземну музику)",
    "discovery": [],
    "algorithmImpact": "Майже не впливають — алгоритми підлаштовуються лише під те, що я сам/сама шукаю",
    "favoriteArtists": ""
  },
  {
    "id": "srv_49",
    "date": "2026-12-07",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "SadSvit, Schmalgauzen"
  },
  {
    "id": "srv_50",
    "date": "2026-12-01",
    "age": "18–25 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Близько 25–50%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "ONUKA, ДахаБраха"
  },
  {
    "id": "srv_51",
    "date": "2026-12-02",
    "age": "18–25 років",
    "youtubeFrequency": "Кілька разів на місяць",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Важко відповісти",
    "favoriteArtists": "SadSvit, Структура Щастя"
  },
  {
    "id": "srv_52",
    "date": "2026-12-03",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Менше 25%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "Курган & Agregat, Жадан і Собаки"
  },
  {
    "id": "srv_53",
    "date": "2026-12-04",
    "age": "18–25 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (і раніше слухав/ла багато української музики)",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "Zwyntar, Пиріг і Батіг"
  },
  {
    "id": "srv_54",
    "date": "2026-12-05",
    "age": "18–25 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Менше 25%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "KOLA, YAKTAK"
  },
  {
    "id": "srv_55",
    "date": "2026-12-06",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (переважно слухаю іноземну музику)",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)",
      "Через вкладку «Тренди» або офіційні чарти YouTube"
    ],
    "algorithmImpact": "Майже не впливають — алгоритми підлаштовуються лише під те, що я сам/сама шукаю",
    "favoriteArtists": "Klavdia Petrivna, Dorofeeva"
  },
  {
    "id": "srv_56",
    "date": "2026-12-07",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "Океан Ельзи, Бумбокс"
  },
  {
    "id": "srv_57",
    "date": "2026-12-01",
    "age": "18–25 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Близько 25–50%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "ДК Енергетик, Palindrom"
  },
  {
    "id": "srv_58",
    "date": "2026-12-02",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Важко відповісти",
    "favoriteArtists": "Latexfauna, Tember Blanche"
  },
  {
    "id": "srv_59",
    "date": "2026-12-03",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Менше 25%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": ""
  },
  {
    "id": "srv_60",
    "date": "2026-12-04",
    "age": "18–25 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (і раніше слухав/ла багато української музики)",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": ""
  },
  {
    "id": "srv_61",
    "date": "2026-12-05",
    "age": "18–25 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Менше 25%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "SadSvit, Schmalgauzen"
  },
  {
    "id": "srv_62",
    "date": "2026-12-06",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (переважно слухаю іноземну музику)",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Майже не впливають — алгоритми підлаштовуються лише під те, що я сам/сама шукаю",
    "favoriteArtists": "ONUKA, ДахаБраха"
  },
  {
    "id": "srv_63",
    "date": "2026-12-07",
    "age": "18–25 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "SadSvit, Структура Щастя"
  },
  {
    "id": "srv_64",
    "date": "2026-12-01",
    "age": "18–25 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Близько 25–50%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "Курган & Agregat, Жадан і Собаки"
  },
  {
    "id": "srv_65",
    "date": "2026-12-02",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Важко відповісти",
    "favoriteArtists": "Zwyntar, Пиріг і Батіг"
  },
  {
    "id": "srv_66",
    "date": "2026-12-03",
    "age": "18–25 років",
    "youtubeFrequency": "Щодня",
    "share": "Менше 25%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "KOLA, YAKTAK"
  },
  {
    "id": "srv_67",
    "date": "2026-12-04",
    "age": "18–25 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (і раніше слухав/ла багато української музики)",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "Klavdia Petrivna, Dorofeeva"
  },
  {
    "id": "srv_68",
    "date": "2026-12-05",
    "age": "14–17 років",
    "youtubeFrequency": "Кілька разів на місяць",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "Океан Ельзи, Бумбокс"
  },
  {
    "id": "srv_69",
    "date": "2026-12-06",
    "age": "14–17 років",
    "youtubeFrequency": "Щодня",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (переважно слухаю іноземну музику)",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Майже не впливають — алгоритми підлаштовуються лише під те, що я сам/сама шукаю",
    "favoriteArtists": "ДК Енергетик, Palindrom"
  },
  {
    "id": "srv_70",
    "date": "2026-12-07",
    "age": "14–17 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "Latexfauna, Tember Blanche"
  },
  {
    "id": "srv_71",
    "date": "2026-12-01",
    "age": "14–17 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Близько 25–50%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": ""
  },
  {
    "id": "srv_72",
    "date": "2026-12-02",
    "age": "14–17 років",
    "youtubeFrequency": "Щодня",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (і раніше слухав/ла багато української музики)",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)",
      "Через вкладку «Тренди» або офіційні чарти YouTube"
    ],
    "algorithmImpact": "Важко відповісти",
    "favoriteArtists": ""
  },
  {
    "id": "srv_73",
    "date": "2026-12-03",
    "age": "14–17 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Менше 25%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "SadSvit, Schmalgauzen"
  },
  {
    "id": "srv_74",
    "date": "2026-12-04",
    "age": "14–17 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (і раніше слухав/ла багато української музики)",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "ONUKA, ДахаБраха"
  },
  {
    "id": "srv_75",
    "date": "2026-12-05",
    "age": "14–17 років",
    "youtubeFrequency": "Щодня",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "SadSvit, Структура Щастя"
  },
  {
    "id": "srv_76",
    "date": "2026-12-06",
    "age": "14–17 років",
    "youtubeFrequency": "Щодня",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (переважно слухаю іноземну музику)",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Майже не впливають — алгоритми підлаштовуються лише під те, що я сам/сама шукаю",
    "favoriteArtists": "Курган & Agregat, Жадан і Собаки"
  },
  {
    "id": "srv_77",
    "date": "2026-12-07",
    "age": "14–17 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "Zwyntar, Пиріг і Батіг"
  },
  {
    "id": "srv_78",
    "date": "2026-12-01",
    "age": "14–17 років",
    "youtubeFrequency": "Кілька разів на місяць",
    "share": "Близько 25–50%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "KOLA, YAKTAK"
  },
  {
    "id": "srv_79",
    "date": "2026-12-02",
    "age": "14–17 років",
    "youtubeFrequency": "Щодня",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (і раніше слухав/ла багато української музики)",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Важко відповісти",
    "favoriteArtists": "Klavdia Petrivna, Dorofeeva"
  },
  {
    "id": "srv_80",
    "date": "2026-12-03",
    "age": "14–17 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Менше 25%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "Океан Ельзи, Бумбокс"
  },
  {
    "id": "srv_81",
    "date": "2026-12-04",
    "age": "14–17 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (і раніше слухав/ла багато української музики)",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "ДК Енергетик, Palindrom"
  },
  {
    "id": "srv_82",
    "date": "2026-12-05",
    "age": "14–17 років",
    "youtubeFrequency": "Щодня",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "Latexfauna, Tember Blanche"
  },
  {
    "id": "srv_83",
    "date": "2026-12-06",
    "age": "14–17 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (переважно слухаю іноземну музику)",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Майже не впливають — алгоритми підлаштовуються лише під те, що я сам/сама шукаю",
    "favoriteArtists": ""
  },
  {
    "id": "srv_84",
    "date": "2026-12-07",
    "age": "14–17 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": ""
  },
  {
    "id": "srv_85",
    "date": "2026-12-01",
    "age": "14–17 років",
    "youtubeFrequency": "Щодня",
    "share": "Близько 25–50%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)",
      "Через вкладку «Тренди» або офіційні чарти YouTube"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "SadSvit, Schmalgauzen"
  },
  {
    "id": "srv_86",
    "date": "2026-12-02",
    "age": "14–17 років",
    "youtubeFrequency": "Щодня",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (і раніше слухав/ла багато української музики)",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "ONUKA, ДахаБраха"
  },
  {
    "id": "srv_87",
    "date": "2026-12-03",
    "age": "14–17 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Менше 25%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "SadSvit, Структура Щастя"
  },
  {
    "id": "srv_88",
    "date": "2026-12-04",
    "age": "14–17 років",
    "youtubeFrequency": "Кілька разів на місяць",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (і раніше слухав/ла багато української музики)",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "Курган & Agregat, Жадан і Собаки"
  },
  {
    "id": "srv_89",
    "date": "2026-12-05",
    "age": "14–17 років",
    "youtubeFrequency": "Щодня",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "Zwyntar, Пиріг і Батіг"
  },
  {
    "id": "srv_90",
    "date": "2026-12-06",
    "age": "14–17 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (переважно слухаю іноземну музику)",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Важко відповісти",
    "favoriteArtists": "KOLA, YAKTAK"
  },
  {
    "id": "srv_91",
    "date": "2026-12-07",
    "age": "14–17 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "Klavdia Petrivna, Dorofeeva"
  },
  {
    "id": "srv_92",
    "date": "2026-12-01",
    "age": "більше 40 років",
    "youtubeFrequency": "Щодня",
    "share": "Близько 25–50%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "Океан Ельзи, Бумбокс"
  },
  {
    "id": "srv_93",
    "date": "2026-12-02",
    "age": "більше 40 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (і раніше слухав/ла багато української музики)",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "ДК Енергетик, Palindrom"
  },
  {
    "id": "srv_94",
    "date": "2026-12-03",
    "age": "більше 40 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Менше 25%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Майже не впливають — алгоритми підлаштовуються лише під те, що я сам/сама шукаю",
    "favoriteArtists": "Latexfauna, Tember Blanche"
  },
  {
    "id": "srv_95",
    "date": "2026-12-04",
    "age": "більше 40 років",
    "youtubeFrequency": "Щодня",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (і раніше слухав/ла багато української музики)",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": ""
  },
  {
    "id": "srv_96",
    "date": "2026-12-05",
    "age": "більше 40 років",
    "youtubeFrequency": "Щодня",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": ""
  },
  {
    "id": "srv_97",
    "date": "2026-12-06",
    "age": "більше 40 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (переважно слухаю іноземну музику)",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Важко відповісти",
    "favoriteArtists": "SadSvit, Schmalgauzen"
  },
  {
    "id": "srv_98",
    "date": "2026-12-07",
    "age": "більше 40 років",
    "youtubeFrequency": "Кілька разів на місяць",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "ONUKA, ДахаБраха"
  },
  {
    "id": "srv_99",
    "date": "2026-12-01",
    "age": "більше 40 років",
    "youtubeFrequency": "Щодня",
    "share": "Близько 25–50%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "SadSvit, Структура Щастя"
  },
  {
    "id": "srv_100",
    "date": "2026-12-02",
    "age": "більше 40 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (і раніше слухав/ла багато української музики)",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "Курган & Agregat, Жадан і Собаки"
  },
  {
    "id": "srv_101",
    "date": "2026-12-03",
    "age": "більше 40 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Менше 25%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Майже не впливають — алгоритми підлаштовуються лише під те, що я сам/сама шукаю",
    "favoriteArtists": "Zwyntar, Пиріг і Батіг"
  },
  {
    "id": "srv_102",
    "date": "2026-12-04",
    "age": "більше 40 років",
    "youtubeFrequency": "Щодня",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (і раніше слухав/ла багато української музики)",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)",
      "Через вкладку «Тренди» або офіційні чарти YouTube"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "KOLA, YAKTAK"
  },
  {
    "id": "srv_103",
    "date": "2026-12-05",
    "age": "більше 40 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "Klavdia Petrivna, Dorofeeva"
  },
  {
    "id": "srv_104",
    "date": "2026-12-06",
    "age": "більше 40 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (переважно слухаю іноземну музику)",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Важко відповісти",
    "favoriteArtists": "Океан Ельзи, Бумбокс"
  },
  {
    "id": "srv_105",
    "date": "2026-12-07",
    "age": "більше 40 років",
    "youtubeFrequency": "Щодня",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "ДК Енергетик, Palindrom"
  },
  {
    "id": "srv_106",
    "date": "2026-12-01",
    "age": "більше 40 років",
    "youtubeFrequency": "Щодня",
    "share": "Близько 25–50%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "Latexfauna, Tember Blanche"
  },
  {
    "id": "srv_107",
    "date": "2026-12-02",
    "age": "більше 40 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (і раніше слухав/ла багато української музики)",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": ""
  },
  {
    "id": "srv_108",
    "date": "2026-12-03",
    "age": "більше 40 років",
    "youtubeFrequency": "Кілька разів на місяць",
    "share": "Менше 25%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Майже не впливають — алгоритми підлаштовуються лише під те, що я сам/сама шукаю",
    "favoriteArtists": ""
  },
  {
    "id": "srv_109",
    "date": "2026-12-04",
    "age": "25–40 років",
    "youtubeFrequency": "Щодня",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (переважно слухаю іноземну музику)",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "SadSvit, Schmalgauzen"
  },
  {
    "id": "srv_110",
    "date": "2026-12-05",
    "age": "25–40 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "ONUKA, ДахаБраха"
  },
  {
    "id": "srv_111",
    "date": "2026-12-06",
    "age": "25–40 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (переважно слухаю іноземну музику)",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Важко відповісти",
    "favoriteArtists": "SadSvit, Структура Щастя"
  },
  {
    "id": "srv_112",
    "date": "2026-12-07",
    "age": "25–40 років",
    "youtubeFrequency": "Щодня",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "Курган & Agregat, Жадан і Собаки"
  },
  {
    "id": "srv_113",
    "date": "2026-12-01",
    "age": "25–40 років",
    "youtubeFrequency": "Щодня",
    "share": "Близько 25–50%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "Zwyntar, Пиріг і Батіг"
  },
  {
    "id": "srv_114",
    "date": "2026-12-02",
    "age": "25–40 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (і раніше слухав/ла багато української музики)",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "KOLA, YAKTAK"
  },
  {
    "id": "srv_115",
    "date": "2026-12-03",
    "age": "25–40 років",
    "youtubeFrequency": "Щодня",
    "share": "Менше 25%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Майже не впливають — алгоритми підлаштовуються лише під те, що я сам/сама шукаю",
    "favoriteArtists": "Klavdia Petrivna, Dorofeeva"
  },
  {
    "id": "srv_116",
    "date": "2026-12-04",
    "age": "25–40 років",
    "youtubeFrequency": "Щодня",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (переважно слухаю іноземну музику)",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "Океан Ельзи, Бумбокс"
  },
  {
    "id": "srv_117",
    "date": "2026-12-05",
    "age": "25–40 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "ДК Енергетик, Palindrom"
  },
  {
    "id": "srv_118",
    "date": "2026-12-06",
    "age": "25–40 років",
    "youtubeFrequency": "Кілька разів на місяць",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (переважно слухаю іноземну музику)",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Важко відповісти",
    "favoriteArtists": "Latexfauna, Tember Blanche"
  },
  {
    "id": "srv_119",
    "date": "2026-12-07",
    "age": "25–40 років",
    "youtubeFrequency": "Щодня",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": ""
  },
  {
    "id": "srv_120",
    "date": "2026-12-01",
    "age": "25–40 років",
    "youtubeFrequency": "Кілька разів на тиждень",
    "share": "Близько 25–50%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": ""
  },
  {
    "id": "srv_121",
    "date": "2026-12-02",
    "age": "25–40 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (і раніше слухав/ла багато української музики)",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "SadSvit, Schmalgauzen"
  },
  {
    "id": "srv_122",
    "date": "2026-12-03",
    "age": "25–40 років",
    "youtubeFrequency": "Щодня",
    "share": "Менше 25%",
    "changeSince2022": "Суттєво зросло — тепер слухаю переважно українське",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "За порадами друзів, блогерів або медіа (музичні огляди, підбірки)"
    ],
    "algorithmImpact": "Майже не впливають — алгоритми підлаштовуються лише під те, що я сам/сама шукаю",
    "favoriteArtists": "ONUKA, ДахаБраха"
  },
  {
    "id": "srv_123",
    "date": "2026-12-04",
    "age": "25–40 років",
    "youtubeFrequency": "Щодня",
    "share": "Понад 75% (майже вся музика українська)",
    "changeSince2022": "Залишилося без змін (переважно слухаю іноземну музику)",
    "discovery": [
      "Через YouTube Shorts або тренди TikTok / Instagram Reels",
      "Цілеспрямовано шукаю конкретних виконавців через пошук"
    ],
    "algorithmImpact": "Дуже сприяють — у рекомендаціях постійно з'являються якісні українські новинки",
    "favoriteArtists": "SadSvit, Структура Щастя"
  },
  {
    "id": "srv_124",
    "date": "2026-12-05",
    "age": "25–40 років",
    "youtubeFrequency": "Майже не використовую (слухаю на інших платформах)",
    "share": "Близько 50–75%",
    "changeSince2022": "Трохи зросло — з'явилося більше цікавих українських виконавців",
    "discovery": [
      "Через автоматичні рекомендації YouTube (головна сторінка, мікси)"
    ],
    "algorithmImpact": "Скоріше сприяють, але частіше пропонують лише найпопулярніших мейнстримних артистів",
    "favoriteArtists": "Курган & Agregat, Жадан і Собаки"
  }
];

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
  renderAdminFeedbacksList();
}

async function loadInitialData() {
  const ts = Date.now();
  const endpoints = [
    `data/posts.json?t=${ts}`,
    `data/artists.json?t=${ts}`,
    `data/pages.json?t=${ts}`,
    `data/surveys.json?t=${ts}`,
    `data/feedback.json?t=${ts}`
  ];

  const [postsRes, artistsRes, pagesRes, surveyRes, fbRes] = await Promise.allSettled(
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

  feedbackData = (fbRes.status === 'fulfilled' && Array.isArray(fbRes.value))
    ? fbRes.value
    : [];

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

function openFeedbackModal() {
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
      titleEl.textContent = 'Свіжі тексти та розбори';
      subEl.textContent = 'Профілі артистів, аналіз стрімінгових платформ та динаміка прослуховувань';
    } else if (tab === 'bands') {
      titleEl.textContent = 'Сцена та гурти';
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
  const saved = isPostSaved(post.id);

  return `
    <article class="post-card" data-post-id="${escapeHtml(String(post.id))}" onclick="openPostModal(this.dataset.postId)">
      <div>
        ${post.imageUrl ? `<img src="${escapeHtml(post.imageUrl)}" alt="${escapeHtml(post.title)}" class="post-cover-thumb" loading="lazy" />` : ''}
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
    ${post.imageUrl ? `<img src="${escapeHtml(post.imageUrl)}" alt="${escapeHtml(post.title)}" class="article-cover-full" />` : ''}
    ${ytEmbed ? `<div class="video-embed"><iframe src="${ytEmbed}" allowfullscreen></iframe></div>` : ''}
    <div class="article-body">${escapeHtml(post.content)}</div>
    ${(() => {
      const relArtist = findRelatedArtistForPost(post);
      if (!relArtist) return '';
      return `
        <div class="card" style="margin-top: 24px; padding: 18px; background: var(--bg-input); display: flex; justify-content: space-between; align-items: center; gap: 14px; flex-wrap: wrap;">
          <div>
            <div class="mono-label" style="color: var(--accent-primary); margin-bottom: 4px;">ПРОФІЛЬ У КАТАЛОЗІ СЦЕНИ</div>
            <strong style="font-size: 16px;">${escapeHtml(relArtist.name)}</strong>
            <span class="muted small"> • ${escapeHtml(relArtist.genre)} • ${escapeHtml(relArtist.city)}</span>
          </div>
          <button type="button" class="btn btn-secondary" onclick="closePostModal(); openArtistModal('${escapeHtml(String(relArtist.id))}')">Відкрити картку артиста →</button>
        </div>
      `;
    })()}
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
  renderAnalyticsView();
}

function clearSurveyCrossFilter() {
  surveyCrossFilter = null;
  saveActiveRouteState(currentTab, null);
  renderSurveyStats();
  renderAnalyticsView();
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
  document.getElementById('totalResponsesBadge').textContent = surveyCrossFilter
    ? `${total} / ${surveyData.length} респондентів`
    : `${total} респондентів`;

  const container = document.getElementById('surveyStatsContainer');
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

function buildSurveyMetricsHtml(activeData, total, cardWrap = false) {
  const metrics = [
    { key: 'age', title: '1. Вікова група респондентів' },
    { key: 'youtubeFrequency', title: '2. Частота використання YouTube / YouTube Music' },
    { key: 'share', title: '3. Частка українськомовної музики в плейлисті' },
    { key: 'changeSince2022', title: '4. Динаміка споживання української музики після 2022 року' },
    { key: 'discovery', title: '5. Як знаходять нові українські треки (до 2 варіантів)', isMulti: true },
    { key: 'algorithmImpact', title: '6. Вплив алгоритмів рекомендацій YouTube на просування' }
  ];

  return metrics.map(m => {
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

    const innerHtml = `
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
    `;

    return cardWrap ? `<div class="analytics-metric-card">${innerHtml}</div>` : `<div>${innerHtml}</div>`;
  }).join('');
}

function renderAnalyticsView() {
  const kpiGrid = document.getElementById('analyticsKpiGrid');
  const statsContainer = document.getElementById('analyticsStatsContainer');
  const badge = document.getElementById('analyticsTotalBadge');
  const banner = document.getElementById('analyticsCrossFilterBanner');
  const bannerLabel = document.getElementById('analyticsCrossFilterLabel');
  const artistsCloud = document.getElementById('analyticsArtistsCloud');
  const postsGrid = document.getElementById('analyticsPostsGrid');

  if (!kpiGrid || !statsContainer) return;

  const activeData = surveyCrossFilter
    ? surveyData.filter(item => matchesSurveyFilter(item, surveyCrossFilter))
    : surveyData;

  const total = activeData.length;
  if (badge) {
    badge.textContent = surveyCrossFilter
      ? `${total} / ${surveyData.length} респондентів`
      : `${total} респондентів`;
  }

  if (banner && bannerLabel) {
    if (surveyCrossFilter) {
      banner.classList.remove('hidden');
      bannerLabel.textContent = `${surveyCrossFilter.value} (${activeData.length} з ${surveyData.length})`;
    } else {
      banner.classList.add('hidden');
    }
  }

  const fmtPct = (num, den) => {
    if (!den) return '0%';
    const v = (num / den) * 100;
    return Number.isInteger(v) ? `${v}%` : `${v.toFixed(1).replace('.', ',')}%`;
  };

  const grownCount = activeData.filter(s =>
    s.changeSince2022 && (s.changeSince2022.startsWith('Суттєво зросло') || s.changeSince2022.startsWith('Трохи зросло'))
  ).length;

  const overHalfUaCount = activeData.filter(s =>
    s.share === 'Понад 75% (майже вся музика українська)' || s.share === 'Близько 50–75%'
  ).length;

  const regularYtCount = activeData.filter(s =>
    s.youtubeFrequency === 'Щодня' || s.youtubeFrequency === 'Кілька разів на тиждень'
  ).length;

  const discoveryAnswered = activeData.filter(s => Array.isArray(s.discovery) && s.discovery.length > 0);
  const shortsCount = discoveryAnswered.filter(s =>
    s.discovery.includes('Через YouTube Shorts або тренди TikTok / Instagram Reels')
  ).length;

  kpiGrid.innerHTML = `
    <div class="analytics-kpi-card">
      <div class="mono-label">ІНДЕКС ЗРОСТАННЯ</div>
      <div class="analytics-kpi-value">${fmtPct(grownCount, total)}</div>
      <div class="analytics-kpi-title">Збільшили споживання укр. музики</div>
      <div class="analytics-kpi-sub">${grownCount} із ${total} слухачів після 2022 року</div>
    </div>
    <div class="analytics-kpi-card">
      <div class="mono-label">ЧАСТКА В ПЛЕЙЛИСТАХ</div>
      <div class="analytics-kpi-value">${fmtPct(overHalfUaCount, total)}</div>
      <div class="analytics-kpi-title">Слухають понад 50% українського</div>
      <div class="analytics-kpi-sub">${overHalfUaCount} із ${total} респондентів</div>
    </div>
    <div class="analytics-kpi-card">
      <div class="mono-label">АКТИВНІСТЬ НА YOUTUBE</div>
      <div class="analytics-kpi-value">${fmtPct(regularYtCount, total)}</div>
      <div class="analytics-kpi-title">Вмикають музику щодня або щотижня</div>
      <div class="analytics-kpi-sub">${regularYtCount} із ${total} користувачів</div>
    </div>
    <div class="analytics-kpi-card">
      <div class="mono-label">ДРАЙВЕР ВІДКРИТТІВ №1</div>
      <div class="analytics-kpi-value">${fmtPct(shortsCount, discoveryAnswered.length || total)}</div>
      <div class="analytics-kpi-title">Знаходять треки через Shorts / Reels</div>
      <div class="analytics-kpi-sub">${shortsCount} із ${discoveryAnswered.length || total} відповідей</div>
    </div>
  `;

  if (total === 0) {
    statsContainer.innerHTML = '<p class="muted">За обраним фільтром відповідей не знайдено.</p>';
  } else {
    statsContainer.innerHTML = buildSurveyMetricsHtml(activeData, total, true);
  }

  if (artistsCloud) {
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

  if (postsGrid) {
    const researchPosts = postsData.filter(p => p.category === 'research');
    if (researchPosts.length === 0) {
      postsGrid.innerHTML = '<p class="muted">Аналітичні матеріали скоро з’являться.</p>';
    } else {
      postsGrid.innerHTML = researchPosts.map(post => renderPostCardHtml(post)).join('');
    }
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
  const pagesPanel = document.getElementById('adminPagesPanel');
  const feedbacksPanel = document.getElementById('adminFeedbacksPanel');

  const postsBtn = document.getElementById('subTabPostsBtn');
  const artistsBtn = document.getElementById('subTabArtistsBtn');
  const pagesBtn = document.getElementById('subTabPagesBtn');
  const feedbacksBtn = document.getElementById('subTabFeedbacksBtn');

  postsPanel.classList.toggle('hidden', subTab !== 'posts');
  if (artistsPanel) artistsPanel.classList.toggle('hidden', subTab !== 'artists');
  pagesPanel.classList.toggle('hidden', subTab !== 'pages');
  feedbacksPanel.classList.toggle('hidden', subTab !== 'feedbacks');

  postsBtn.className = subTab === 'posts' ? 'btn btn-primary' : 'btn btn-secondary';
  if (artistsBtn) artistsBtn.className = subTab === 'artists' ? 'btn btn-primary' : 'btn btn-secondary';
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
              ? `<img src="${escapeHtml(artist.imageUrl)}" alt="${escapeHtml(artist.name)}" class="artist-avatar" loading="lazy" />`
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
    </div>
    <h2 style="font-size: 26px; margin-bottom: 10px;">${escapeHtml(artist.name)}</h2>
    ${artist.topTrack ? `<div class="artist-track-pill"><span>🎵</span><span><b>Ключовий реліз:</b> ${escapeHtml(artist.topTrack)}</span></div>` : ''}
    ${artist.imageUrl ? `<img src="${escapeHtml(artist.imageUrl)}" alt="${escapeHtml(artist.name)}" class="article-cover-full" />` : ''}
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
