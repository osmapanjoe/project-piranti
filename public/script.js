function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const KEY_USER = 'pirantireka_session_user';
const KEY_MODULES = 'pirantireka_modules_v1';
const KEY_ATTENDANCE = 'pirantireka_attendance_v1';

let siteConfig = {
  portalName: 'PirantiReka',
  schoolName: 'Teknik Komputer & Jaringan — MAN 8 Jombang',
  contactEmail: 'faizhilal86@gmail.com',
  announcement: 'Memuat data dari server...',
};
let newsList = [];
let tasks = [];
let modulesList = loadLocalJson(KEY_MODULES, [
  {
    id: 'mod-1',
    title: 'Modul Praktikum VLAN & Inter-VLAN Routing',
    subject: 'Administrasi Infrastruktur Jaringan',
    targetClass: 'Semua Kelas',
    description: 'Panduan langkah konfigurasi trunking, access port, dan router-on-a-stick pada Cisco Packet Tracer.',
    fileName: 'Modul-VLAN-InterVLAN.pdf',
    fileUrl: '',
    link: '',
    authorId: '1988041201',
    authorName: 'Guru Produktif TKJ',
    createdAt: '05 Des 2026',
  },
]);
let attendanceLogs = loadLocalJson(KEY_ATTENDANCE, []);

let currentUser = JSON.parse(localStorage.getItem(KEY_USER)) || null;
let selectedTaskId = null;
let currentView = 'home';
let currentEditingImage = '';

function loadLocalJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_) {
    return fallback;
  }
}

function saveLocalJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function normalizeTaskOwner(task) {
  return {
    ...task,
    authorId: task.authorId || task.teacherId || task.createdById || null,
    authorName: task.authorName || task.teacherName || task.createdByName || 'Guru TKJ',
  };
}

function isTaskOwnedByTeacher(task, teacherUser) {
  if (!teacherUser || teacherUser.role !== 'guru') return false;
  const ownerId = task.authorId || task.teacherId || task.createdById;
  if (!ownerId) {
    // Tugas lama yang belum memiliki penanda pembuat tetap dapat diakses guru aktif
    return true;
  }
  return String(ownerId) === String(teacherUser.id);
}

// ==================== FORMAT TANGGAL DEADLINE KALENDER ====================
function formatDeadlineDate(rawValue) {
  if (!rawValue) return '-';
  const parsed = new Date(rawValue);
  if (isNaN(parsed.getTime())) return rawValue;

  return (
    parsed.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }) + ' WIB'
  );
}

// ==================== SINKRONISASI DATA DARI BACKEND ====================
async function syncFromServer() {
  try {
    const res = await fetch('/api/bootstrap');
    const data = await res.json();
    siteConfig = data.config;
    newsList = data.news || [];
    tasks = (data.tasks || []).map(normalizeTaskOwner);

    if (Array.isArray(data.modules) && data.modules.length > 0) {
      modulesList = data.modules;
      saveLocalJson(KEY_MODULES, modulesList);
    }

    if (Array.isArray(data.attendance)) {
  attendanceLogs = data.attendance;
  saveLocalJson(KEY_ATTENDANCE, attendanceLogs);
  }

    if (!selectedTaskId && tasks.length > 0) {
      selectedTaskId = tasks[0].id;
    }

    applySiteConfig();
    renderPublicNews();
    updateBadges();

    if (currentView === 'tasks') renderStudentTasksView();
    if (currentView === 'attendance') renderAttendanceView();
    if (currentView === 'teacher') renderTeacherView();
    if (currentView === 'admin') renderAdminView();
  } catch (err) {
    console.error('Gagal terhubung ke server:', err);
    if (!selectedTaskId && tasks.length > 0) {
      selectedTaskId = tasks[0].id;
    }
    applySiteConfig();
    renderPublicNews();
    updateBadges();
    showToast('Mode lokal aktif (server backend tidak merespons).');
  }
}

// ==================== THEME (DEFAULT DARK MODE) ====================
const htmlEl = document.documentElement;
if (localStorage.theme === 'light') {
  htmlEl.classList.remove('dark');
} else {
  htmlEl.classList.add('dark');
}

function toggleTheme() {
  htmlEl.classList.toggle('dark');
  localStorage.theme = htmlEl.classList.contains('dark') ? 'dark' : 'light';
}

document.getElementById('theme-toggle').addEventListener('click', toggleTheme);
document.getElementById('mobile-theme-toggle').addEventListener('click', toggleTheme);

// ==================== APPLY SITE CONFIG ====================
function applySiteConfig() {
  const brandTitleEl = document.getElementById('brand-title');
  if (siteConfig.portalName === 'PirantiReka') {
    brandTitleEl.innerHTML = 'Piranti<span class="text-[#6C151E] dark:text-[#E89B93]">Reka</span>';
  } else {
    brandTitleEl.textContent = siteConfig.portalName;
  }

  document.getElementById('hero-school-badge').innerHTML = `<span class="w-2 h-2 rounded-full bg-[#6C151E] dark:bg-[#F5DABF]"></span>${siteConfig.schoolName}`;
  document.getElementById('admin-announcement-bar').textContent = siteConfig.announcement;

  const emailEl = document.getElementById('contact-email-display');
  if (emailEl) {
    emailEl.textContent = siteConfig.contactEmail;
    emailEl.parentElement.href = `mailto:${siteConfig.contactEmail}`;
  }
}

// ==================== PRATINJAU FOTO BERITA ====================
function updateNewsPhotoPreview(src) {
  const box = document.getElementById('news-photo-preview-box');
  const img = document.getElementById('news-photo-preview-img');
  const removeBtn = document.getElementById('remove-news-photo-btn');

  if (src) {
    img.src = src;
    box.classList.remove('hidden');
    removeBtn.classList.remove('hidden');
  } else {
    img.src = '';
    box.classList.add('hidden');
    removeBtn.classList.add('hidden');
  }
}

document.getElementById('news-photo-file').addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  document.getElementById('news-photo-url').value = '';
  updateNewsPhotoPreview(URL.createObjectURL(file));
});

document.getElementById('news-photo-url').addEventListener('input', (e) => {
  const urlVal = e.target.value.trim();
  if (urlVal) {
    document.getElementById('news-photo-file').value = '';
    updateNewsPhotoPreview(urlVal);
  } else {
    updateNewsPhotoPreview('');
  }
});

function clearNewsPhoto() {
  currentEditingImage = '';
  document.getElementById('news-photo-file').value = '';
  document.getElementById('news-photo-url').value = '';
  updateNewsPhotoPreview('');
}

// ==================== RENDER BERITA PUBLIK ====================
function renderPublicNews() {
  const grid = document.getElementById('public-news-grid');
  if (!grid) return;

  if (newsList.length === 0) {
    grid.innerHTML = `<div class="liquid-glass-card md:col-span-3 p-8 rounded-3xl text-center text-sm text-[#0F3D3A]/70 dark:text-[#F5DABF]/70">Belum ada berita yang diterbitkan oleh Admin.</div>`;
    return;
  }

  grid.innerHTML = newsList
    .map(
      (item) => `
      <article class="liquid-glass-card flex flex-col justify-between rounded-3xl transition-all overflow-hidden group">
        <div>
          ${
            item.image
              ? `<div class="aspect-video w-full bg-[#081D1B] overflow-hidden">
                  <img src="${item.image}" alt="${item.title}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                </div>`
              : ''
          }
          <div class="p-6 pb-4">
            <div class="flex items-center justify-between gap-2 mb-3">
              <span class="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#6C151E] text-[#F5DABF]">${item.category}</span>
              <span class="text-[11px] font-mono text-[#0F3D3A]/65 dark:text-[#F5DABF]/65">${item.date}</span>
            </div>
            <h3 class="font-display font-bold text-base text-[#0F3D3A] dark:text-[#F5DABF] leading-snug mb-2 line-clamp-2">${item.title}</h3>
            <p class="text-xs text-[#0F3D3A]/80 dark:text-[#F5DABF]/75 leading-relaxed line-clamp-3">${item.content}</p>
          </div>
        </div>
        <div class="px-6 py-4 border-t border-[#0F3D3A]/10 dark:border-[#F5DABF]/10 flex items-center justify-between">
          <span class="text-[11px] text-[#0F3D3A]/60 dark:text-[#F5DABF]/60">${item.author}</span>
          <button type="button" onclick="openNewsModal('${item.id}')" class="text-xs font-bold text-[#6C151E] dark:text-[#F5DABF] hover:underline transition-colors">
            Baca →
          </button>
        </div>
      </article>
    `
    )
    .join('');
}

function openNewsModal(newsId) {
  const item = newsList.find((n) => n.id === newsId);
  if (!item) return;

  const imgWrapper = document.getElementById('modal-news-image-wrapper');
  const imgEl = document.getElementById('modal-news-image');
  if (item.image) {
    imgEl.src = item.image;
    imgWrapper.classList.remove('hidden');
  } else {
    imgEl.src = '';
    imgWrapper.classList.add('hidden');
  }

  document.getElementById('modal-news-category').textContent = item.category;
  document.getElementById('modal-news-meta').textContent = `${item.date} • Oleh ${item.author}`;
  document.getElementById('modal-news-title').textContent = item.title;
  document.getElementById('modal-news-content').textContent = item.content;

  const modal = document.getElementById('news-reader-modal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeNewsModal() {
  const modal = document.getElementById('news-reader-modal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

document.getElementById('news-reader-modal').addEventListener('click', (e) => {
  if (e.target.id === 'news-reader-modal') closeNewsModal();
});

// ==================== HEADER & NAVIGASI ====================
const header = document.getElementById('main-header');
window.addEventListener('scroll', () => {
  if (window.scrollY > 24) {
    header.classList.remove('h-20');
    header.classList.add('h-16', 'shadow-lg');
  } else {
    header.classList.add('h-20');
    header.classList.remove('h-16', 'shadow-lg');
  }
});

function setActiveNav(navKey) {
  document.querySelectorAll('.nav-link').forEach((link) => {
    link.classList.toggle('active', link.dataset.nav === navKey);
  });
}

function navigateTo(view, sectionId = null) {
  closeMobileMenu();

  if (view === 'teacher' && currentUser?.role !== 'guru') {
    showToast('Akses ditolak! Halaman ini khusus untuk role Guru.');
    openLoginModal('guru');
    return;
  }

  if (view === 'admin' && currentUser?.role !== 'admin') {
    showToast('Akses ditolak! Halaman ini khusus untuk role Admin.');
    openLoginModal('admin');
    return;
  }

  currentView = view;
  ['view-home', 'view-tasks', 'view-attendance', 'view-teacher', 'view-admin'].forEach((v) =>
    document.getElementById(v).classList.add('hidden')
  );

  if (view === 'tasks') {
    document.getElementById('view-tasks').classList.remove('hidden');
    setActiveNav('tugas');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    renderStudentTasksView();
  } else if (view === 'attendance') {
    document.getElementById('view-attendance').classList.remove('hidden');
    setActiveNav('presensi');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    renderAttendanceView();
  } else if (view === 'teacher') {
    document.getElementById('view-teacher').classList.remove('hidden');
    setActiveNav('teacher');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    renderTeacherView();
  } else if (view === 'admin') {
    document.getElementById('view-admin').classList.remove('hidden');
    setActiveNav('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    renderAdminView();
  } else {
    document.getElementById('view-home').classList.remove('hidden');
    setActiveNav(sectionId || 'beranda');
    if (sectionId) {
      const target = document.getElementById(sectionId);
      if (target) setTimeout(() => target.scrollIntoView({ behavior: 'smooth' }), 30);
    }
  }
}

// ==================== MOBILE DRAWER & SEARCH ====================
const mobileMenuBtn = document.getElementById('mobile-menu-btn');
const mobileCloseBtn = document.getElementById('mobile-close-btn');
const mobileDrawer = document.getElementById('mobile-drawer');
const mobileBackdrop = document.getElementById('mobile-backdrop');

function openMobileMenu() {
  mobileMenuBtn.classList.add('menu-open');
  mobileDrawer.classList.remove('translate-x-full');
  mobileBackdrop.classList.remove('opacity-0', 'pointer-events-none');
  document.body.classList.add('overflow-hidden');
}

function closeMobileMenu() {
  mobileMenuBtn.classList.remove('menu-open');
  mobileDrawer.classList.add('translate-x-full');
  mobileBackdrop.classList.add('opacity-0', 'pointer-events-none');
  document.body.classList.remove('overflow-hidden');
}

mobileMenuBtn.addEventListener('click', () => {
  const isOpen = !mobileDrawer.classList.contains('translate-x-full');
  isOpen ? closeMobileMenu() : openMobileMenu();
});
mobileCloseBtn.addEventListener('click', closeMobileMenu);
mobileBackdrop.addEventListener('click', closeMobileMenu);

const searchModal = document.getElementById('search-modal');
const searchInput = document.getElementById('search-input');

function openSearch() {
  closeMobileMenu();
  searchModal.classList.remove('hidden');
  searchModal.classList.add('flex');
  setTimeout(() => searchInput.focus(), 50);
}

function closeSearch() {
  searchModal.classList.add('hidden');
  searchModal.classList.remove('flex');
}

document.getElementById('search-btn').addEventListener('click', openSearch);
document.getElementById('mobile-search-btn').addEventListener('click', openSearch);
document.getElementById('search-close').addEventListener('click', closeSearch);
searchModal.addEventListener('click', (e) => {
  if (e.target === searchModal) closeSearch();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeSearch();
    closeLoginModal();
    closeMobileMenu();
    closeNewsModal();
  }
});

// ==================== LOGIN SESI ====================
const loginModal = document.getElementById('login-modal');

function openLoginModal(defaultRole = 'siswa') {
  closeMobileMenu();
  switchLoginRole(defaultRole);
  loginModal.classList.remove('hidden');
  loginModal.classList.add('flex');
}

function closeLoginModal() {
  loginModal.classList.add('hidden');
  loginModal.classList.remove('flex');
}

loginModal.addEventListener('click', (e) => {
  if (e.target === loginModal) closeLoginModal();
});

function switchLoginRole(role) {
  document.getElementById('login-role').value = role;
  ['siswa', 'guru', 'admin'].forEach((r) => {
    const tab = document.getElementById(`role-tab-${r}`);
    tab.className =
      r === role
        ? 'py-2 text-xs font-bold rounded-xl bg-[#6C151E] text-[#F5DABF] shadow-sm transition-colors'
        : 'py-2 text-xs font-bold rounded-xl text-[#0F3D3A]/75 dark:text-[#F5DABF]/75 transition-colors';
  });

  const labelId = document.getElementById('label-login-id');
  const inputId = document.getElementById('login-id');

  if (role === 'siswa') {
    labelId.textContent = 'NIS / Nomor Induk Siswa';
    inputId.placeholder = 'Contoh: 20261210';
  } else if (role === 'guru') {
    labelId.textContent = 'NIP / Kode Guru';
    inputId.placeholder = 'Contoh: 1988041201';
  } else {
    labelId.textContent = 'ID Administrator';
    inputId.placeholder = 'Contoh: ADM-TKJ';
  }
}

document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const role = document.getElementById('login-role').value;
  const id = document.getElementById('login-id').value.trim();
  const pin = document.getElementById('login-pin').value.trim();

  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, role, pin }),
    });

    const rawText = await res.text();
    let data = {};
    try {
      data = rawText ? JSON.parse(rawText) : {};
    } catch (_) {
      showToast(`Respons server tidak valid (HTTP ${res.status})`);
      return;
    }

    if (!res.ok || !data.success) {
      showToast(data.message || 'NIS/NIP atau PIN salah!');
      return;
    }

    currentUser = data.user;
    localStorage.setItem(KEY_USER, JSON.stringify(currentUser));
    closeLoginModal();
    renderAuthUI();
    updateBadges();

    if (role === 'guru') navigateTo('teacher');
    else if (role === 'admin') navigateTo('admin');
    else navigateTo('tasks');

    showToast(`Selamat datang, ${currentUser.name}!`);
  } catch (err) {
    showToast(`Gagal menghubungi server: ${err.message || 'koneksi terputus'}`);
  }
});

function logoutUser() {
  currentUser = null;
  localStorage.removeItem(KEY_USER);
  renderAuthUI();
  updateBadges();
  navigateTo('home', 'beranda');
  showToast('Anda telah keluar dari portal.');
}

function renderAuthUI() {
  const desktopAuth = document.getElementById('desktop-auth-area');
  const mobileAuth = document.getElementById('mobile-auth-area');

  const isTeacher = currentUser?.role === 'guru';
  const isAdmin = currentUser?.role === 'admin';

  document.getElementById('nav-teacher-panel').classList.toggle('hidden', !isTeacher);
  document.getElementById('mobile-nav-teacher').classList.toggle('hidden', !isTeacher);

  document.getElementById('nav-admin-panel').classList.toggle('hidden', !isAdmin);
  document.getElementById('mobile-nav-admin').classList.toggle('hidden', !isAdmin);

  const homeNewsBtn = document.getElementById('home-manage-news-btn');
  if (homeNewsBtn) homeNewsBtn.classList.toggle('hidden', !isAdmin);

  const welcomeBanner = document.getElementById('welcome-user-banner');
  if (welcomeBanner) {
    if (currentUser) {
      welcomeBanner.classList.remove('hidden');
      document.getElementById('welcome-user-name').textContent = currentUser.name;
      document.getElementById('welcome-user-meta').textContent = `Sesi Aktif • ${currentUser.role.toUpperCase()} (${currentUser.info})`;
    } else {
      welcomeBanner.classList.add('hidden');
    }
  }

  if (!currentUser) {
    desktopAuth.innerHTML = `
      <button type="button" onclick="openLoginModal('siswa')" class="px-4 py-2 rounded-full bg-[#6C151E] hover:bg-[#8A1C28] text-[#F5DABF] text-xs font-bold transition-all shadow-sm">
        Masuk
      </button>
    `;
    mobileAuth.innerHTML = `
      <button type="button" onclick="openLoginModal('siswa')" class="w-full py-3 rounded-full bg-[#6C151E] text-[#F5DABF] text-xs font-bold">
        Masuk Portal
      </button>
    `;
  } else {
    const initials = currentUser.name.split(' ').slice(0, 2).map((n) => n[0]).join('').toUpperCase();
    desktopAuth.innerHTML = `
      <div class="relative group">
        <button type="button" class="liquid-surface flex items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-full">
          <span class="w-7 h-7 rounded-full bg-[#6C151E] text-[#F5DABF] text-xs font-bold flex items-center justify-center">${initials}</span>
          <div class="text-left hidden lg:block">
            <p class="text-xs font-semibold text-[#0F3D3A] dark:text-[#F5DABF] leading-none">${currentUser.name.split(' ')[0]}</p>
            <p class="text-[10px] font-mono uppercase text-[#0F3D3A]/65 dark:text-[#F5DABF]/65 mt-0.5">${currentUser.role} • ${currentUser.info}</p>
          </div>
        </button>
        <div class="dropdown-menu absolute right-0 top-full pt-2 w-56 z-50">
          <div class="liquid-glass rounded-2xl shadow-2xl p-2">
            <div class="px-3 py-2 border-b border-[#0F3D3A]/15 dark:border-[#F5DABF]/15 mb-1">
              <p class="text-xs font-bold text-[#0F3D3A] dark:text-[#F5DABF] truncate">${currentUser.name}</p>
              <p class="text-[11px] font-mono text-[#0F3D3A]/65 dark:text-[#F5DABF]/65 uppercase">${currentUser.role} • ${currentUser.info}</p>
            </div>
            <button type="button" onclick="logoutUser()" class="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#6C151E] dark:text-[#E89B93] hover:bg-[#6C151E]/10">
              Keluar (Logout)
            </button>
          </div>
        </div>
      </div>
    `;

    mobileAuth.innerHTML = `
      <div class="flex items-center justify-between gap-3">
        <div class="min-w-0">
          <p class="text-xs font-bold text-[#0F3D3A] dark:text-[#F5DABF] truncate">${currentUser.name}</p>
          <p class="text-[11px] font-mono text-[#0F3D3A]/65 dark:text-[#F5DABF]/65 uppercase truncate">${currentUser.role} • ${currentUser.info}</p>
        </div>
        <button type="button" onclick="logoutUser(); closeMobileMenu();" class="px-3.5 py-2 rounded-full text-xs font-semibold text-[#F5DABF] bg-[#6C151E] shrink-0">
          Keluar
        </button>
      </div>
    `;
  }
}

// ==================== VIEW SISWA: PENGUMPULAN TUGAS & MODUL ====================
function getVisibleTasksForStudent() {
  if (!currentUser || currentUser.role !== 'siswa') return tasks;
  return tasks.filter(
    (t) =>
      t.targetClass === 'Semua Kelas' ||
      t.targetClass === currentUser.info ||
      t.targetClass === currentUser.session
  );
}

function updateBadges() {
  const visibleTasks = getVisibleTasksForStudent();
  const pendingCount =
    currentUser?.role === 'siswa'
      ? visibleTasks.filter((t) => !(t.submissions || []).some((s) => s.studentId === currentUser.id)).length
      : tasks.length;

  document.getElementById('desktop-task-badge').textContent = pendingCount;
  document.getElementById('mobile-task-badge').textContent = pendingCount;
}

function selectTask(taskId) {
  selectedTaskId = taskId;
  renderStudentTasksView();
}

function renderStudentTasksView() {
  const isStudent = currentUser?.role === 'siswa';
  document.getElementById('guest-warning-banner').classList.toggle('hidden', isStudent);

  const visibleTasks = getVisibleTasksForStudent();
  if (!visibleTasks.some((t) => t.id === selectedTaskId)) {
    selectedTaskId = visibleTasks[0]?.id || null;
  }

  const headingEl = document.getElementById('student-welcome-heading');
  if (headingEl) {
    headingEl.innerHTML = currentUser
      ? `Selamat datang, <span class="text-[#6C151E] dark:text-[#E89B93]">${currentUser.name}</span>!`
      : 'Tugas & Modul TKJ';
  }

  document.getElementById('student-task-subtitle').textContent = isStudent
    ? `Daftar tugas aktif untuk kelas ${currentUser.info}. Pilih tugas di sebelah kiri untuk mengunggah jawaban.`
    : 'Mode pratinjau. Login sebagai Siswa untuk mengirim jawaban.';

  const listContainer = document.getElementById('task-list-container');
  if (visibleTasks.length === 0) {
    listContainer.innerHTML = `<div class="liquid-glass-card p-6 rounded-3xl text-sm">Belum ada tugas untuk kelas Anda.</div>`;
    document.getElementById('task-detail-card').innerHTML = '';
  } else {
    listContainer.innerHTML = visibleTasks
      .map((task) => {
        const subs = task.submissions || [];
        const mySub = isStudent ? subs.find((s) => s.studentId === currentUser.id) : null;
        const isSelected = task.id === selectedTaskId;
        return `
          <button type="button" onclick="selectTask('${task.id}')" class="w-full text-left p-5 rounded-2xl border transition-all ${
          isSelected
            ? 'liquid-glass border-[#6C151E] dark:border-[#F5DABF] ring-2 ring-[#6C151E]/25 dark:ring-[#F5DABF]/20'
            : 'liquid-glass-card opacity-90'
        }">
            <div class="flex items-center justify-between gap-2 mb-1.5">
              <span class="text-[11px] font-mono font-semibold text-[#6C151E] dark:text-[#E89B93]">${task.subject} • ${task.targetClass}</span>
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                mySub
                  ? 'bg-[#0F3D3A] text-[#F5DABF] dark:bg-[#F5DABF] dark:text-[#0F3D3A]'
                  : 'bg-[#6C151E] text-[#F5DABF]'
              }">
                ${mySub ? (mySub.grade ? `Dinilai: ${mySub.grade}` : 'Terkirim') : 'Belum Dikirim'}
              </span>
            </div>
            <h3 class="font-display font-bold text-sm text-[#0F3D3A] dark:text-[#F5DABF]">${task.title}</h3>
            <p class="text-[11px] text-[#0F3D3A]/65 dark:text-[#F5DABF]/65 mt-1">Guru: ${task.authorName} • Tenggat: ${task.deadline}</p>
          </button>
        `;
      })
      .join('');

    const activeTask = visibleTasks.find((t) => t.id === selectedTaskId) || visibleTasks[0];
    const subs = activeTask.submissions || [];
    const mySubmission = isStudent ? subs.find((s) => s.studentId === currentUser.id) : null;
    const detailCard = document.getElementById('task-detail-card');

    if (mySubmission) {
      detailCard.innerHTML = `
        <div class="pb-5 mb-5 border-b border-[#0F3D3A]/15 dark:border-[#F5DABF]/15 flex items-start justify-between gap-3">
          <div>
            <span class="text-xs font-mono font-semibold text-[#6C151E] dark:text-[#E89B93]">${activeTask.subject} • ${activeTask.authorName}</span>
            <h2 class="font-display font-bold text-xl text-[#0F3D3A] dark:text-[#F5DABF] mt-0.5">${activeTask.title}</h2>
          </div>
          ${
            mySubmission.grade
              ? `<span class="px-3.5 py-1.5 rounded-full bg-[#6C151E] text-[#F5DABF] text-xs font-bold shrink-0">Nilai: ${mySubmission.grade}/100</span>`
              : `<span class="px-3 py-1 rounded-full bg-[#0F3D3A] text-[#F5DABF] dark:bg-[#F5DABF] dark:text-[#0F3D3A] text-xs font-semibold shrink-0">Menunggu Penilaian</span>`
          }
        </div>
        <p class="text-sm text-[#0F3D3A]/80 dark:text-[#F5DABF]/80 mb-6 leading-relaxed">${activeTask.description}</p>
        <div class="liquid-surface p-5 rounded-2xl space-y-2 mb-5">
          <p class="text-xs font-mono font-bold uppercase text-[#6C151E] dark:text-[#E89B93]">Jawaban Anda</p>
          <p class="text-sm font-semibold text-[#0F3D3A] dark:text-[#F5DABF]">
            Berkas: ${mySubmission.fileUrl ? `<a href="${mySubmission.fileUrl}" target="_blank" class="underline">${mySubmission.fileName}</a>` : mySubmission.fileName}
          </p>
          ${mySubmission.link ? `<p class="text-xs text-[#0F3D3A]/75 dark:text-[#F5DABF]/75">Tautan: <a href="${mySubmission.link}" target="_blank" class="underline">${mySubmission.link}</a></p>` : ''}
          ${mySubmission.note ? `<p class="text-xs text-[#0F3D3A]/75 dark:text-[#F5DABF]/75">Catatan: ${mySubmission.note}</p>` : ''}
          <p class="text-[11px] font-mono text-[#0F3D3A]/60 dark:text-[#F5DABF]/60">Dikirim pada ${mySubmission.submittedAt}</p>
        </div>
        <button type="button" onclick="cancelStudentSubmission('${activeTask.id}')" class="px-4 py-2 rounded-full border border-[#6C151E] text-[#6C151E] dark:border-[#E89B93] dark:text-[#E89B93] text-xs font-semibold hover:bg-[#6C151E] hover:text-[#F5DABF]">
          Batalkan & Kirim Ulang
        </button>
      `;
    } else {
      const disabledAttr = !isStudent ? 'disabled' : '';
      detailCard.innerHTML = `
        <div class="pb-5 mb-5 border-b border-[#0F3D3A]/15 dark:border-[#F5DABF]/15">
          <span class="text-xs font-mono font-semibold text-[#6C151E] dark:text-[#E89B93]">${activeTask.subject} • Guru: ${activeTask.authorName} • Target: ${activeTask.targetClass}</span>
          <h2 class="font-display font-bold text-xl text-[#0F3D3A] dark:text-[#F5DABF] mt-0.5">${activeTask.title}</h2>
        </div>
        <p class="text-sm text-[#0F3D3A]/80 dark:text-[#F5DABF]/80 mb-6 leading-relaxed">${activeTask.description}</p>
        <form onsubmit="handleStudentSubmit(event, '${activeTask.id}')" class="space-y-4 ${!isStudent ? 'opacity-50 pointer-events-none' : ''}">
          <div>
            <label class="block text-xs font-semibold text-[#0F3D3A] dark:text-[#F5DABF] mb-1.5">Unggah File Tugas</label>
            <input id="task-file-input" type="file" ${disabledAttr} class="w-full text-xs text-[#0F3D3A]/70 dark:text-[#F5DABF]/70 file:mr-4 file:py-2.5 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-[#6C151E] file:text-[#F5DABF]" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-[#0F3D3A] dark:text-[#F5DABF] mb-1.5">Tautan Google Drive / GitHub (Opsional)</label>
            <input id="task-link-input" type="url" ${disabledAttr} placeholder="https://..." class="w-full px-3.5 py-2.5 text-sm rounded-xl" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-[#0F3D3A] dark:text-[#F5DABF] mb-1.5">Catatan untuk Guru</label>
            <textarea id="task-note-input" rows="2" ${disabledAttr} placeholder="Catatan singkat..." class="w-full px-3.5 py-2.5 text-sm rounded-xl"></textarea>
          </div>
          <button type="submit" ${disabledAttr} class="px-6 py-3 rounded-full bg-[#6C151E] hover:bg-[#8A1C28] text-[#F5DABF] text-xs font-bold shadow-md">
            Kirim Jawaban ke Server
          </button>
        </form>
      `;
    }
  }

  renderStudentModulesGrid();
}

function renderStudentModulesGrid() {
  const grid = document.getElementById('student-modules-grid');
  if (!grid) return;

  const visibleModules =
    currentUser?.role === 'siswa'
      ? modulesList.filter(
          (m) =>
            m.targetClass === 'Semua Kelas' ||
            m.targetClass === currentUser.info ||
            m.targetClass === currentUser.session
        )
      : modulesList;

  if (visibleModules.length === 0) {
    grid.innerHTML = `<div class="liquid-glass-card col-span-full p-6 rounded-3xl text-sm text-[#0F3D3A]/70 dark:text-[#F5DABF]/70">Belum ada modul pembelajaran yang diunggah.</div>`;
    return;
  }

  grid.innerHTML = visibleModules
    .map(
      (mod) => `
      <div class="liquid-glass-card p-6 rounded-3xl flex flex-col justify-between gap-4">
        <div>
          <div class="flex items-center justify-between gap-2 mb-2">
            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#6C151E] text-[#F5DABF]">${mod.subject}</span>
            <span class="text-[11px] font-mono text-[#0F3D3A]/60 dark:text-[#F5DABF]/60">${mod.targetClass}</span>
          </div>
          <h3 class="font-display font-bold text-base text-[#0F3D3A] dark:text-[#F5DABF] mb-1.5">${mod.title}</h3>
          <p class="text-xs text-[#0F3D3A]/75 dark:text-[#F5DABF]/75 leading-relaxed">${mod.description}</p>
        </div>
        <div class="pt-3 border-t border-[#0F3D3A]/10 dark:border-[#F5DABF]/10 flex items-center justify-between gap-2">
          <span class="text-[11px] text-[#0F3D3A]/65 dark:text-[#F5DABF]/65 truncate">Oleh ${mod.authorName}</span>
          <div class="flex items-center gap-2 shrink-0">
            ${
              mod.fileUrl
                ? `<a href="${mod.fileUrl}" target="_blank" download="${mod.fileName}" class="px-3 py-1.5 rounded-full bg-[#6C151E] text-[#F5DABF] text-[11px] font-bold">Unduh</a>`
                : mod.fileName
                ? `<span class="px-2.5 py-1 rounded-full liquid-surface text-[10px] font-mono">${mod.fileName}</span>`
                : ''
            }
            ${
              mod.link
                ? `<a href="${mod.link}" target="_blank" class="px-3 py-1.5 rounded-full liquid-surface text-[11px] font-bold">Buka Link</a>`
                : ''
            }
          </div>
        </div>
      </div>
    `
    )
    .join('');
}

async function handleStudentSubmit(e, taskId) {
  e.preventDefault();
  if (currentUser?.role !== 'siswa') return;

  const fileInput = document.getElementById('task-file-input');
  const linkVal = document.getElementById('task-link-input').value.trim();
  const noteVal = document.getElementById('task-note-input').value.trim();

  if ((!fileInput.files || !fileInput.files[0]) && !linkVal) {
    showToast('Pilih file atau masukkan tautan tugas terlebih dahulu.');
    return;
  }

  const formData = new FormData();
  formData.append('studentId', currentUser.id);
  formData.append('studentName', currentUser.name);
  formData.append('studentClass', currentUser.info);
  formData.append('link', linkVal);
  formData.append('note', noteVal);
  if (fileInput.files?.[0]) {
    formData.append('taskFile', fileInput.files[0]);
  }

  try {
    await fetch(`/api/tasks/${taskId}/submit`, { method: 'POST', body: formData });
    await syncFromServer();
    showToast('Jawaban tugas berhasil dikirim ke server!');
  } catch (_) {
    const fileObj = fileInput.files?.[0];
    const fileUrl = fileObj ? URL.createObjectURL(fileObj) : '';
    const fileName = fileObj ? fileObj.name : 'Tautan Proyek';
    tasks = tasks.map((t) => {
      if (t.id !== taskId) return t;
      const filtered = (t.submissions || []).filter((s) => s.studentId !== currentUser.id);
      return {
        ...t,
        submissions: [
          ...filtered,
          {
            studentId: currentUser.id,
            studentName: currentUser.name,
            studentClass: currentUser.info,
            fileName,
            fileUrl,
            link: linkVal,
            note: noteVal,
            submittedAt: new Date().toLocaleString('id-ID'),
            grade: '',
          },
        ],
      };
    });
    renderStudentTasksView();
    updateBadges();
    showToast('Jawaban tugas tercatat di sesi lokal!');
  }
}

async function cancelStudentSubmission(taskId) {
  if (currentUser?.role !== 'siswa') return;
  try {
    await fetch(`/api/tasks/${taskId}/submit/${currentUser.id}`, { method: 'tasks', headers: { 'x-user-role': currentUser?.role || '', 'x-user-id': currentUser?.id || '' } });
    await syncFromServer();
  } catch (_) {
    tasks = tasks.map((t) =>
      t.id === taskId
        ? { ...t, submissions: (t.submissions || []).filter((s) => s.studentId !== currentUser.id) }
        : t
    );
    renderStudentTasksView();
    updateBadges();
  }
  showToast('Pengumpulan dibatalkan.');
}

// ==================== PRESENSI PER SESI (DIINPUT GURU) ====================
let attendanceStudentsCache = [];
let attendanceRosterDraft = {}; // key: studentId -> { status, note }

function getSelectedAttendanceSessionLabel() {
  const sel = document.getElementById('att-session')?.value || 'Sesi 1';
  if (sel === 'CUSTOM') {
    const customVal = (document.getElementById('att-session-custom')?.value || '').trim();
    return customVal || 'Sesi Kustom';
  }
  return sel;
}

function toggleCustomSessionInput() {
  const sel = document.getElementById('att-session')?.value;
  const wrap = document.getElementById('att-custom-session-wrap');
  if (!wrap) return;
  wrap.classList.toggle('hidden', sel !== 'CUSTOM');
}

function encodeAttendanceNote(sessionName, teacherName, teacherId, rawNote) {
  const cleanNote = (rawNote || '').trim();
  const teacherTag = teacherName ? `${teacherName}${teacherId ? ` #${teacherId}` : ''}` : 'Guru TKJ';
  const meta = `[Sesi: ${sessionName}] [Guru: ${teacherTag}]`;
  return cleanNote ? `${meta} ${cleanNote}` : meta;
}

function parseAttendanceRecord(log) {
  const rawNote = log.note || '';
  const sessionMatch = rawNote.match(/\[Sesi:\s*([^\]]+)\]/i);
  const teacherMatch = rawNote.match(/\[Guru:\s*([^\]]+)\]/i);

  let sessionLabel = sessionMatch ? sessionMatch[1].trim() : '';
  if (!sessionLabel && typeof log.subject === 'string' && log.subject.includes('•')) {
    sessionLabel = log.subject.split('•').slice(1).join('•').trim();
  }
  if (!sessionLabel) sessionLabel = 'Sesi 1';

  const teacherFull = teacherMatch ? teacherMatch[1].trim() : '';
  const teacherIdMatch = teacherFull.match(/#([^\s]+)$/);
  const teacherId = teacherIdMatch ? teacherIdMatch[1].trim() : '';
  const teacherName = teacherIdMatch
    ? teacherFull.replace(/#([^\s]+)$/, '').trim()
    : teacherFull;

  const cleanNote = rawNote
    .replace(/\[Sesi:\s*[^\]]+\]/gi, '')
    .replace(/\[Guru:\s*[^\]]+\]/gi, '')
    .trim();

  return {
    ...log,
    sessionLabel,
    teacherName,
    teacherId,
    cleanNote,
  };
}

async function loadStudentsForAttendance() {
  attendanceStudentsCache = [];
  try {
    const res = await fetch('/api/users');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.users) && data.users.length > 0) {
        attendanceStudentsCache = data.users
          .filter((u) => u.role === 'siswa')
          .map(({ id, name, role, info, session }) => ({
            id,
            name,
            role,
            info,
            session,
          }));
      }
    }
  } catch (_) {
    // Biarkan kosong jika gagal memuat data siswa dari database
  }
  populateAttendanceClassOptions();
}

function populateAttendanceClassOptions() {
  const selectEl = document.getElementById('att-class');
  if (!selectEl) return;

  const prevValue = selectEl.value || '12-1';
  const classSet = new Set(["X-1","X-2","X-3","X-4","X-5","X-6","X-7","X-8","X-9","X-10","XI-1","XI-2","XI-3","XI-4","XI-5","XI-6","XI-7","XI-8","XI-9","12-1","12-2","12-3","12-4","12-5","12-6","12-7","12-8","12-9"]);

  attendanceStudentsCache.forEach((u) => {
    const cls = String(u.info || '').trim();
    if (cls) classSet.add(cls);
  });

  if (currentUser?.info) {
    classSet.add(String(currentUser.info).trim());
  }

  const sortedClasses = Array.from(classSet).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
  );

  const existingValues = Array.from(selectEl.options).map((opt) => opt.value);
  const isSameOptions =
    existingValues.length === sortedClasses.length &&
    existingValues.every((val, idx) => val === sortedClasses[idx]);

  if (!isSameOptions) {
    selectEl.innerHTML = sortedClasses
      .map((cls) => `<option value="${cls.replace(/"/g, '&quot;')}">${cls}</option>`)
      .join('');
  }

  if (sortedClasses.includes(prevValue)) {
    selectEl.value = prevValue;
  } else if (sortedClasses.includes('12-1')) {
    selectEl.value = '12-1';
  }
}

function getStudentsByClass(className) {
  const target = String(className || '').trim().toUpperCase();
  return attendanceStudentsCache.filter(
    (s) => String(s.info || '').trim().toUpperCase() === target
  );
}

function canAccessAttendance() {
  const role = String(currentUser?.role || '').trim().toLowerCase();
  return role === 'guru' || role === 'admin';
}

function initAttendanceDefaults() {
  const dateInput = document.getElementById('att-date');
  if (dateInput && !dateInput.value) {
    dateInput.value = new Date().toISOString().split('T')[0];
  }
  populateAttendanceClassOptions();
  toggleCustomSessionInput();
}

function syncRosterDraftFromDom() {
  const rows = document.querySelectorAll('[data-roster-student-id]');
  rows.forEach((row) => {
    const sid = row.getAttribute('data-roster-student-id');
    const statusEl = row.querySelector('.roster-status-select');
    const noteEl = row.querySelector('.roster-note-input');
    if (sid && statusEl) {
      attendanceRosterDraft[sid] = {
        status: statusEl.value || 'Hadir',
        note: noteEl ? noteEl.value : '',
      };
    }
  });
}

function markAllAttendanceHadir() {
  if (!canAccessAttendance()) return;
  const selectEls = document.querySelectorAll('#att-student-roster .roster-status-select');
  selectEls.forEach((sel) => {
    sel.value = 'Hadir';
  });
  syncRosterDraftFromDom();
  showToast('Semua siswa pada daftar sesi diset Hadir.');
}

function renderAttendanceSessionRoster() {
  const isTeacher = canAccessAttendance();
  const formEl = document.getElementById('teacher-attendance-session-form');
  const noticeEl = document.getElementById('att-non-teacher-notice');
  const rosterEl = document.getElementById('att-student-roster');
  const classLabelEl = document.getElementById('att-roster-class-label');

  if (!rosterEl) return;

  const selectedClass = document.getElementById('att-class')?.value || '12-1';
  if (classLabelEl) classLabelEl.textContent = selectedClass;

  if (!isTeacher) {
    if (formEl) formEl.classList.add('hidden');
    if (noticeEl) noticeEl.classList.remove('hidden');
    return;
  }

  if (formEl) formEl.classList.remove('hidden');
  if (noticeEl) noticeEl.classList.add('hidden');

  const students = getStudentsByClass(selectedClass);
  const selectedDate = document.getElementById('att-date')?.value || '';
  const selectedSession = getSelectedAttendanceSessionLabel();

  if (students.length === 0) {
    rosterEl.innerHTML = `<p class="text-xs opacity-70">Belum ada akun siswa terdaftar untuk kelas <span class="font-semibold">${selectedClass}</span> di database.</p>`;
    return;
  }

  const existingMap = new Map();
  attendanceLogs.forEach((raw) => {
    const parsed = parseAttendanceRecord(raw);
    if (
      parsed.userClass === selectedClass &&
      (!selectedDate || parsed.date === selectedDate) &&
      parsed.sessionLabel.toLowerCase() === selectedSession.toLowerCase()
    ) {
      existingMap.set(parsed.userId, parsed);
    }
  });

  rosterEl.innerHTML = students
    .map((stu, idx) => {
      const draft = attendanceRosterDraft[stu.id];
      const existing = existingMap.get(stu.id);
      const currentStatus = draft?.status || existing?.status || 'Hadir';
      const currentNote = draft?.note ?? existing?.cleanNote ?? '';

      return `
        <div data-roster-student-id="${stu.id}" class="liquid-surface p-3 rounded-2xl space-y-2">
          <div class="flex items-center justify-between gap-2">
            <div class="min-w-0">
              <p class="font-display font-bold text-xs sm:text-sm text-[#0F3D3A] dark:text-[#F5DABF] truncate">
                ${idx + 1}. ${stu.name}
              </p>
              <p class="text-[11px] font-mono opacity-65">${stu.info}${stu.session ? ` • ${stu.session}` : ''} • ID: ${stu.id}</p>
            </div>
            <select class="roster-status-select px-2.5 py-1.5 text-xs font-semibold rounded-xl shrink-0" onchange="syncRosterDraftFromDom()">
              <option value="Hadir" ${currentStatus === 'Hadir' ? 'selected' : ''}>Hadir</option>
              <option value="Izin" ${currentStatus === 'Izin' ? 'selected' : ''}>Izin</option>
              <option value="Sakit" ${currentStatus === 'Sakit' ? 'selected' : ''}>Sakit</option>
              <option value="Alpha" ${currentStatus === 'Alpha' ? 'selected' : ''}>Alpha</option>
            </select>
          </div>
          <input type="text" value="${currentNote.replace(/"/g, '&quot;')}" oninput="syncRosterDraftFromDom()" placeholder="Catatan opsional (misal: terlambat / surat izin)..." class="roster-note-input w-full px-3 py-1.5 text-xs rounded-xl" />
        </div>
      `;
    })
    .join('');
}

document.getElementById('teacher-attendance-session-form')?.addEventListener('submit', async (e) => {
  if (!canAccessAttendance()) {
    showToast('Akses ditolak: fitur presensi khusus Guru dan Admin.');
    return;
  }
  e.preventDefault();
  if (!currentUser || (currentUser.role !== 'guru' && currentUser.role !== 'admin')) {
    showToast('Hanya akun guru yang dapat menginput presensi per sesi.');
    openLoginModal('guru');
    return;
  }

  const dateVal = document.getElementById('att-date').value;
  const classVal = document.getElementById('att-class').value;
  const subjectRaw = document.getElementById('att-subject').value.trim();
  const sessionVal = getSelectedAttendanceSessionLabel();
  const timeStr =
    new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';

  const rowEls = Array.from(document.querySelectorAll('#att-student-roster [data-roster-student-id]'));
  if (rowEls.length === 0) {
    showToast('Tidak ada daftar siswa untuk disimpan.');
    return;
  }

  const students = getStudentsByClass(classVal);
  const studentById = new Map(students.map((s) => [s.id, s]));

  const records = rowEls.map((rowEl, idx) => {
    const sid = rowEl.getAttribute('data-roster-student-id');
    const stu = studentById.get(sid) || { id: sid, name: `Siswa ${idx + 1}`, info: classVal };
    const statusVal = rowEl.querySelector('.roster-status-select')?.value || 'Hadir';
    const noteVal = rowEl.querySelector('.roster-note-input')?.value || '';

    return {
      id: `att-${Date.now()}-${idx}`,
      date: dateVal,
      subject: `${subjectRaw} • ${sessionVal}`,
      status: statusVal,
      note: encodeAttendanceNote(sessionVal, currentUser.name, currentUser.id, noteVal),
      userId: stu.id,
      userName: stu.name,
      userClass: classVal,
      userRole: 'siswa',
      recordedAt: timeStr,
    };
  });

  try {
    const res = await fetch('/api/attendance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        actorRole: currentUser?.role || '',
        actorId: currentUser?.id || '',
        records,
      }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      showToast(errData.message || 'Gagal menyimpan presensi ke server.');
      return;
    }
  } catch (_) {
    // Fallback penyimpanan lokal bila koneksi terganggu
  }

  attendanceLogs = [...records, ...attendanceLogs];
  saveLocalJson(KEY_ATTENDANCE, attendanceLogs);
  attendanceRosterDraft = {};
  renderAttendanceView();
  showToast(`Presensi ${classVal} (${sessionVal}) tersimpan untuk ${records.length} siswa.`);
});

async function renderAttendanceView() {
  initAttendanceDefaults();
  await loadStudentsForAttendance();
  renderAttendanceSessionRoster();

  const filterClass = document.getElementById('att-filter-class')?.value || 'ALL';
  const filterSession = document.getElementById('att-filter-session')?.value || 'ALL';
  const filterTeacherQuery = (document.getElementById('att-filter-teacher')?.value || '')
    .trim()
    .toLowerCase();
  const onlyMineWrap = document.getElementById('att-only-mine-wrap');
  const onlyMineChecked = Boolean(document.getElementById('att-filter-mine')?.checked);

  if (onlyMineWrap) {
    onlyMineWrap.classList.toggle('hidden', currentUser?.role !== 'guru');
  }

  const summaryEl = document.getElementById('attendance-summary-pills');
  const listEl = document.getElementById('attendance-log-list');
  if (!summaryEl || !listEl) return;

  const parsedLogs = attendanceLogs.map(parseAttendanceRecord);

  const visibleLogs = parsedLogs.filter((log) => {
    if (filterClass !== 'ALL' && log.userClass !== filterClass) return false;
    if (filterSession !== 'ALL' && log.sessionLabel.toLowerCase() !== filterSession.toLowerCase()) {
      return false;
    }
    if (currentUser?.role === 'guru' && onlyMineChecked) {
      const sameId = log.teacherId && log.teacherId === currentUser.id;
      const sameName =
        log.teacherName &&
        log.teacherName.toLowerCase() === String(currentUser.name || '').toLowerCase();
      if (!sameId && !sameName) return false;
    }
    if (filterTeacherQuery) {
      const hay = `${log.teacherName || ''} ${log.teacherId || ''}`.toLowerCase();
      if (!hay.includes(filterTeacherQuery)) return false;
    }
    if (currentUser?.role === 'siswa') {
      return log.userId === currentUser.id || log.userClass === currentUser.info;
    }
    return true;
  });

  const hadirCount = visibleLogs.filter((l) => l.status === 'Hadir').length;
  const izinCount = visibleLogs.filter((l) => l.status === 'Izin').length;
  const sakitCount = visibleLogs.filter((l) => l.status === 'Sakit').length;
  const alphaCount = visibleLogs.filter((l) => l.status === 'Alpha').length;

  summaryEl.innerHTML = `
    <div class="liquid-surface p-3 rounded-2xl text-center">
      <p class="text-[10px] font-mono uppercase opacity-70">Hadir</p>
      <p class="font-display font-extrabold text-lg text-[#0F3D3A] dark:text-[#F5DABF] mt-0.5">${hadirCount}</p>
    </div>
    <div class="liquid-surface p-3 rounded-2xl text-center">
      <p class="text-[10px] font-mono uppercase opacity-70">Izin</p>
      <p class="font-display font-extrabold text-lg text-[#6C151E] dark:text-[#E89B93] mt-0.5">${izinCount}</p>
    </div>
    <div class="liquid-surface p-3 rounded-2xl text-center">
      <p class="text-[10px] font-mono uppercase opacity-70">Sakit</p>
      <p class="font-display font-extrabold text-lg text-[#0F3D3A] dark:text-[#F5DABF] mt-0.5">${sakitCount}</p>
    </div>
    <div class="liquid-surface p-3 rounded-2xl text-center">
      <p class="text-[10px] font-mono uppercase opacity-70">Alpha</p>
      <p class="font-display font-extrabold text-lg text-[#6C151E] dark:text-[#E89B93] mt-0.5">${alphaCount}</p>
    </div>
  `;

  if (visibleLogs.length === 0) {
    listEl.innerHTML = `<p class="text-xs text-[#0F3D3A]/65 dark:text-[#F5DABF]/65">Belum ada data presensi yang sesuai dengan filter sesi/kelas.</p>`;
    return;
  }

  // Kelompokkan per Kelas + Tanggal + Sesi agar guru mudah membaca rekap sesi
  const groupsMap = new Map();
  visibleLogs.forEach((log) => {
    const groupKey = `${log.userClass || '-'}|${log.date || '-'}|${log.sessionLabel || 'Sesi 1'}|${log.teacherName || ''}`;
    if (!groupsMap.has(groupKey)) {
      groupsMap.set(groupKey, {
        userClass: log.userClass || '-',
        date: log.date || '-',
        sessionLabel: log.sessionLabel || 'Sesi 1',
        teacherName: log.teacherName || 'Guru TKJ',
        recordedAt: log.recordedAt || '',
        items: [],
      });
    }
    groupsMap.get(groupKey).items.push(log);
  });

  listEl.innerHTML = Array.from(groupsMap.values())
    .map((grp) => {
      const grpHadir = grp.items.filter((x) => x.status === 'Hadir').length;
      const grpAbsen = grp.items.length - grpHadir;

      return `
        <div class="liquid-surface p-4 rounded-2xl space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#6C151E] text-[#F5DABF]">${grp.userClass}</span>
                <span class="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#0F3D3A] text-[#F5DABF] dark:bg-[#F5DABF] dark:text-[#0F3D3A]">${grp.sessionLabel}</span>
                <span class="text-[11px] font-mono opacity-70">${grp.date} • ${grp.recordedAt}</span>
              </div>
              <p class="text-[11px] opacity-75 mt-1">Guru Pengabsen: <span class="font-semibold">${grp.teacherName}</span></p>
            </div>
            <div class="text-right text-[11px] font-mono">
              <span class="font-bold text-[#0F3D3A] dark:text-[#F5DABF]">${grpHadir} Hadir</span>
              ${grpAbsen > 0 ? `<span class="opacity-70"> • ${grpAbsen} Lainnya</span>` : ''}
            </div>
          </div>

          <div class="space-y-2">
            ${grp.items
              .map(
                (item) => `
              <div class="flex items-center justify-between gap-3 text-xs py-1">
                <div class="min-w-0">
                  <p class="font-semibold text-[#0F3D3A] dark:text-[#F5DABF] truncate">${item.userName}</p>
                  <p class="text-[11px] opacity-70 truncate">${item.subject}${item.cleanNote ? ` — "${item.cleanNote}"` : ''}</p>
                </div>
                <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                  item.status === 'Hadir'
                    ? 'bg-[#0F3D3A] text-[#F5DABF] dark:bg-[#F5DABF] dark:text-[#0F3D3A]'
                    : 'bg-[#6C151E] text-[#F5DABF]'
                }">${item.status}</span>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `;
    })
    .join('');
}
// ==================== VIEW GURU: TUGAS PRIBADI, MODUL & PRESENSI ====================
document.getElementById('teacher-create-task-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (currentUser?.role !== 'guru') return;

  const rawDeadline = document.getElementById('new-task-deadline').value;
  const formattedDeadline = formatDeadlineDate(rawDeadline);

  const payload = {
    subject: document.getElementById('new-task-subject').value.trim(),
    title: document.getElementById('new-task-title').value.trim(),
    targetClass: document.getElementById('new-task-class').value,
    deadline: formattedDeadline,
    description: document.getElementById('new-task-desc').value.trim(),
    authorId: currentUser.id,
    authorName: currentUser.name,
  };

  try {
    await fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    await syncFromServer();
  } catch (_) {
    tasks = [
      {
        id: `task-${Date.now()}`,
        ...payload,
        submissions: [],
      },
      ...tasks,
    ];
    renderTeacherView();
    updateBadges();
  }

  e.target.reset();
  showToast('Tugas baru berhasil diterbitkan untuk akun Anda!');
});

document.getElementById('teacher-upload-module-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (currentUser?.role !== 'guru') return;

  const fileInput = document.getElementById('new-module-file');
  const fileObj = fileInput.files?.[0];
  const linkVal = document.getElementById('new-module-link').value.trim();

  if (!fileObj && !linkVal) {
    showToast('Pilih file modul atau masukkan tautan materi terlebih dahulu.');
    return;
  }

  const newModule = {
    id: `mod-${Date.now()}`,
    title: document.getElementById('new-module-title').value.trim(),
    subject: document.getElementById('new-module-subject').value.trim(),
    targetClass: document.getElementById('new-module-class').value,
    description: document.getElementById('new-module-desc').value.trim(),
    fileName: fileObj ? fileObj.name : '',
    fileUrl: fileObj ? URL.createObjectURL(fileObj) : '',
    link: linkVal,
    authorId: currentUser.id,
    authorName: currentUser.name,
    createdAt: new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }),
  };

  try {
    const fd = new FormData();
    Object.entries(newModule).forEach(([k, v]) => fd.append(k, v));
    if (fileObj) fd.append('moduleFile', fileObj);
    await fetch('/api/modules', { method: 'POST', headers: { 'x-user-role': currentUser?.role || '', 'x-user-id': currentUser?.id || '' }, body: fd });
  } catch (_) {
    // Simpan ke lokal jika endpoint belum tersedia
  }

  modulesList = [newModule, ...modulesList];
  saveLocalJson(KEY_MODULES, modulesList);
  e.target.reset();
  renderTeacherView();
  showToast('Modul pembelajaran berhasil diunggah!');
});

function deleteModule(moduleId) {
  if (currentUser?.role !== 'guru') return;
  modulesList = modulesList.filter((m) => m.id !== moduleId);
  saveLocalJson(KEY_MODULES, modulesList);
  renderTeacherView();
  showToast('Modul dihapus.');
}

async function handleBulkImportTasks() {
  if (currentUser?.role !== 'guru') return;
  const rawText = document.getElementById('bulk-tasks-input').value.trim();
  if (!rawText) return;

  const lines = rawText.split('\n').filter((line) => line.trim() !== '');
  const parsedTasks = [];

  for (const line of lines) {
    const parts = line.split(/\t|;/).map((p) => p.trim());
    if (parts.length >= 4) {
      parsedTasks.push({
        subject: parts[0],
        title: parts[1],
        targetClass: parts[2] || 'Semua Kelas',
        deadline: formatDeadlineDate(parts[3]),
        description: parts[4] || 'Kerjakan sesuai instruksi yang diberikan di kelas.',
        authorId: currentUser.id,
        authorName: currentUser.name,
      });
    }
  }

  if (parsedTasks.length === 0) {
    showToast('Format tidak sesuai. Gunakan: Mapel;Judul;Kelas;Tenggat;Instruksi');
    return;
  }

  try {
    await fetch('/api/tasks/bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tasks: parsedTasks, actorRole: currentUser?.role || '', actorId: currentUser?.id || '' }),
    });
    await syncFromServer();
  } catch (_) {
    const added = parsedTasks.map((pt, idx) => ({
      id: `task-bulk-${Date.now()}-${idx}`,
      ...pt,
      submissions: [],
    }));
    tasks = [...added, ...tasks];
    renderTeacherView();
    updateBadges();
  }

  document.getElementById('bulk-tasks-input').value = '';
  showToast(`${parsedTasks.length} tugas berhasil di-import untuk akun Anda!`);
}

async function deleteTask(taskId) {
  if (currentUser?.role !== 'guru') return;
  const targetTask = tasks.find((t) => t.id === taskId);
  if (!targetTask || !isTaskOwnedByTeacher(targetTask, currentUser)) {
    showToast('Akses ditolak! Tugas ini bukan milik Anda.');
    return;
  }

  try {
    await fetch(`/api/tasks/${taskId}`, { method: 'tasks', headers: { 'x-user-role': currentUser?.role || '', 'x-user-id': currentUser?.id || '' } });
    await syncFromServer();
  } catch (_) {
    tasks = tasks.filter((t) => t.id !== taskId);
    renderTeacherView();
    updateBadges();
  }
  showToast('Tugas berhasil dihapus.');
}

async function gradeSubmission(taskId, studentId) {
  const targetTask = tasks.find((t) => t.id === taskId);
  if (!targetTask || !isTaskOwnedByTeacher(targetTask, currentUser)) {
    showToast('Akses ditolak! Anda hanya bisa menilai tugas milik Anda sendiri.');
    return;
  }

  const input = document.getElementById(`grade-${taskId}-${studentId}`);
  const gradeVal = input.value.trim();
  if (!gradeVal) return;

  try {
    await fetch(`/api/tasks/${taskId}/grade/${studentId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ grade: gradeVal }),
    });
    await syncFromServer();
  } catch (_) {
    tasks = tasks.map((t) => {
      if (t.id !== taskId) return t;
      return {
        ...t,
        submissions: (t.submissions || []).map((s) =>
          s.studentId === studentId ? { ...s, grade: gradeVal } : s
        ),
      };
    });
    renderTeacherView();
  }
  showToast(`Nilai ${gradeVal} berhasil disimpan!`);
}

function renderTeacherView() {
  const myTasks = tasks.filter((t) => isTaskOwnedByTeacher(t, currentUser));

  // 1. Daftar Tugas Milik Guru Bersangkutan
  const taskListEl = document.getElementById('teacher-tasks-list');
  if (taskListEl) {
    if (myTasks.length === 0) {
      taskListEl.innerHTML = `<p class="text-xs text-[#0F3D3A]/65 dark:text-[#F5DABF]/65">Belum ada tugas yang Anda terbitkan.</p>`;
    } else {
      taskListEl.innerHTML = myTasks
        .map(
          (t) => `
          <div class="liquid-surface p-4 rounded-2xl flex items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2 mb-0.5">
                <span class="text-[11px] font-mono font-semibold text-[#6C151E] dark:text-[#E89B93]">${t.subject}</span>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#0F3D3A] text-[#F5DABF] dark:bg-[#F5DABF] dark:text-[#0F3D3A]">${t.targetClass}</span>
              </div>
              <h4 class="font-display font-bold text-sm text-[#0F3D3A] dark:text-[#F5DABF] truncate">${t.title}</h4>
              <p class="text-[11px] font-mono text-[#0F3D3A]/65 dark:text-[#F5DABF]/65 mt-0.5">Tenggat: ${t.deadline} • ${(t.submissions || []).length} terkumpul</p>
            </div>
            <button type="button" onclick="deleteTask('${t.id}')" class="px-3.5 py-1.5 rounded-full bg-[#6C151E] hover:bg-[#8A1C28] text-[#F5DABF] text-xs font-semibold shrink-0 transition-colors">
              Hapus
            </button>
          </div>
        `
        )
        .join('');
    }
  }

  // 2. Jawaban Siswa Hanya untuk Tugas Milik Guru Bersangkutan
  const container = document.getElementById('teacher-submissions-list');
  const mySubmissions = [];

  myTasks.forEach((task) => {
    (task.submissions || []).forEach((sub) => {
      mySubmissions.push({ task, sub });
    });
  });

  if (mySubmissions.length === 0) {
    container.innerHTML = `<p class="text-sm text-[#0F3D3A]/65 dark:text-[#F5DABF]/65">Belum ada siswa yang mengumpulkan tugas pada tugas Anda.</p>`;
  } else {
    container.innerHTML = mySubmissions
      .map(
        ({ task, sub }) => `
        <div class="liquid-surface p-4 rounded-2xl space-y-2">
          <div class="flex items-center justify-between gap-2">
            <div>
              <span class="text-[11px] font-mono font-semibold text-[#6C151E] dark:text-[#E89B93]">${task.subject} • ${task.title}</span>
              <h4 class="font-display font-bold text-sm text-[#0F3D3A] dark:text-[#F5DABF]">${sub.studentName} (${sub.studentClass})</h4>
            </div>
            <span class="text-[11px] font-mono text-[#0F3D3A]/60 dark:text-[#F5DABF]/60">${sub.submittedAt}</span>
          </div>
          <p class="text-xs text-[#0F3D3A]/85 dark:text-[#F5DABF]/85">
            Berkas: ${sub.fileUrl ? `<a href="${sub.fileUrl}" target="_blank" class="font-bold underline text-[#6C151E] dark:text-[#E89B93]">Unduh (${sub.fileName})</a>` : `<strong>${sub.fileName}</strong>`}
            ${sub.link ? `• <a href="${sub.link}" target="_blank" class="text-[#6C151E] dark:text-[#E89B93] underline">Buka Tautan</a>` : ''}
          </p>
          ${sub.note ? `<p class="text-xs text-[#0F3D3A]/65 dark:text-[#F5DABF]/65 italic">"${sub.note}"</p>` : ''}
          <div class="pt-2 flex items-center gap-2">
            <input id="grade-${task.id}-${sub.studentId}" type="number" min="0" max="100" value="${sub.grade || ''}" placeholder="Nilai (0-100)" class="w-32 px-3 py-1.5 text-xs rounded-xl" />
            <button type="button" onclick="gradeSubmission('${task.id}', '${sub.studentId}')" class="px-4 py-1.5 rounded-full bg-[#6C151E] hover:bg-[#8A1C28] text-[#F5DABF] text-xs font-bold">
              Simpan Nilai
            </button>
          </div>
        </div>
      `
      )
      .join('');
  }

  // 3. Daftar Modul di Dashboard Guru
  const modListEl = document.getElementById('teacher-modules-list');
  if (modListEl) {
    if (modulesList.length === 0) {
      modListEl.innerHTML = `<p class="text-xs text-[#0F3D3A]/65 dark:text-[#F5DABF]/65">Belum ada modul yang diunggah.</p>`;
    } else {
      modListEl.innerHTML = modulesList
        .map(
          (m) => `
          <div class="liquid-surface p-4 rounded-2xl flex items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2 mb-0.5">
                <span class="text-[11px] font-mono font-semibold text-[#6C151E] dark:text-[#E89B93]">${m.subject}</span>
                <span class="text-[11px] font-mono opacity-65">${m.targetClass} • ${m.createdAt}</span>
              </div>
              <h4 class="font-display font-bold text-sm text-[#0F3D3A] dark:text-[#F5DABF] truncate">${m.title}</h4>
              <p class="text-[11px] text-[#0F3D3A]/70 dark:text-[#F5DABF]/70 truncate">${m.fileName || m.link || m.description}</p>
            </div>
            <button type="button" onclick="deleteModule('${m.id}')" class="px-3 py-1.5 rounded-full bg-[#6C151E] text-[#F5DABF] text-xs font-semibold shrink-0">
              Hapus
            </button>
          </div>
        `
        )
        .join('');
    }
  }

  // 4. Rekap Presensi di Dashboard Guru
  const attSummaryEl = document.getElementById('teacher-attendance-summary');
  if (attSummaryEl) {
    if (attendanceLogs.length === 0) {
      attSummaryEl.innerHTML = `<p class="text-xs text-[#0F3D3A]/65 dark:text-[#F5DABF]/65">Belum ada presensi siswa yang masuk.</p>`;
    } else {
      attSummaryEl.innerHTML = attendanceLogs
        .slice(0, 10)
        .map(
          (l) => `
          <div class="liquid-surface px-4 py-2.5 rounded-xl flex items-center justify-between gap-2 text-xs">
            <div class="truncate">
              <strong class="font-display">${l.userName}</strong> <span class="opacity-70">(${l.userClass})</span> • <span class="opacity-80">${l.subject}</span>
            </div>
            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
              l.status === 'Hadir' ? 'bg-[#0F3D3A] text-[#F5DABF] dark:bg-[#F5DABF] dark:text-[#0F3D3A]' : 'bg-[#6C151E] text-[#F5DABF]'
            }">${l.status} • ${l.date}</span>
          </div>
        `
        )
        .join('');
    }
  }
}

// ==================== VIEW ADMIN: KONFIGURASI WEB & BERITA ====================
function renderAdminView() {
  if (currentUser?.role !== 'admin') return;

  document.getElementById('cfg-portal-name').value = siteConfig.portalName;
  document.getElementById('cfg-school-name').value = siteConfig.schoolName;
  document.getElementById('cfg-contact-email').value = siteConfig.contactEmail;
  document.getElementById('cfg-announcement').value = siteConfig.announcement;

  const totalSubmissions = tasks.reduce((acc, t) => acc + (t.submissions || []).length, 0);
  document.getElementById('admin-stats-box').innerHTML = `
    <div class="flex justify-between py-2 border-b border-[#0F3D3A]/15 dark:border-[#F5DABF]/15">
      <span class="text-[#0F3D3A]/70 dark:text-[#F5DABF]/70">Total Berita Terbit</span>
      <span class="font-bold font-mono">${newsList.length} Artikel</span>
    </div>
    <div class="flex justify-between py-2 border-b border-[#0F3D3A]/15 dark:border-[#F5DABF]/15">
      <span class="text-[#0F3D3A]/70 dark:text-[#F5DABF]/70">Total Tugas Aktif</span>
      <span class="font-bold font-mono">${tasks.length} Tugas</span>
    </div>
    <div class="flex justify-between py-2 border-b border-[#0F3D3A]/15 dark:border-[#F5DABF]/15">
      <span class="text-[#0F3D3A]/70 dark:text-[#F5DABF]/70">Total Modul Ajar</span>
      <span class="font-bold font-mono">${modulesList.length} Modul</span>
    </div>
    <div class="flex justify-between py-2">
      <span class="text-[#0F3D3A]/70 dark:text-[#F5DABF]/70">Jawaban Terkumpul</span>
      <span class="font-bold font-mono">${totalSubmissions} Berkas</span>
    </div>
  `;

  renderAdminNewsList();
  renderAdminUsersList();
}

function renderAdminNewsList() {
  const container = document.getElementById('admin-news-list');
  if (!container) return;

  if (newsList.length === 0) {
    container.innerHTML = `<p class="text-xs text-[#0F3D3A]/65 dark:text-[#F5DABF]/65">Belum ada berita.</p>`;
    return;
  }

  container.innerHTML = newsList
    .map(
      (item) => `
      <div class="liquid-surface p-3.5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          ${
            item.image
              ? `<img src="${item.image}" alt="" class="w-16 h-12 rounded-xl object-cover shrink-0 border border-[#0F3D3A]/15 dark:border-[#F5DABF]/15" />`
              : `<div class="w-16 h-12 rounded-xl liquid-glass flex items-center justify-center text-[10px] shrink-0">No Foto</div>`
          }
          <div class="min-w-0">
            <div class="flex items-center gap-2 mb-0.5">
              <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#6C151E] text-[#F5DABF]">${item.category}</span>
              <span class="text-[11px] font-mono text-[#0F3D3A]/60 dark:text-[#F5DABF]/60">${item.date}</span>
            </div>
            <h4 class="font-display font-bold text-sm text-[#0F3D3A] dark:text-[#F5DABF] truncate">${item.title}</h4>
            <p class="text-xs text-[#0F3D3A]/65 dark:text-[#F5DABF]/65 truncate">${item.content}</p>
          </div>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <button type="button" onclick="startEditNews('${item.id}')" class="liquid-glass-card px-3.5 py-1.5 rounded-full text-[#0F3D3A] dark:text-[#F5DABF] text-xs font-semibold">
            Edit
          </button>
          <button type="button" onclick="deleteNews('${item.id}')" class="px-3.5 py-1.5 rounded-full bg-[#6C151E] text-[#F5DABF] text-xs font-semibold">
            Hapus
          </button>
        </div>
      </div>
    `
    )
    .join('');
}

document.getElementById('admin-news-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (currentUser?.role !== 'admin') return;

  const editId = document.getElementById('news-edit-id').value;
  const formData = new FormData();
  formData.append('title', document.getElementById('news-title-input').value.trim());
  formData.append('category', document.getElementById('news-category-input').value);
  formData.append('content', document.getElementById('news-content-input').value.trim());
  formData.append('author', currentUser.name);

  const photoFile = document.getElementById('news-photo-file').files?.[0];
  const photoUrl = document.getElementById('news-photo-url').value.trim();

  if (photoFile) {
    formData.append('photo', photoFile);
  } else if (photoUrl) {
    formData.append('photoUrl', photoUrl);
  } else if (editId) {
    formData.append('existingImage', currentEditingImage);
  }

  if (editId) {
    await fetch(`/api/news/${editId}`, { method: 'PUT', headers: { 'x-user-role': currentUser?.role || '', 'x-user-id': currentUser?.id || '' }, body: formData });
    showToast('Berita berhasil diperbarui!');
  } else {
    await fetch('/api/news', { method: 'POST', headers: { 'x-user-role': currentUser?.role || '', 'x-user-id': currentUser?.id || '' }, body: formData });
    showToast('Berita baru berhasil dipublikasikan!');
  }

  cancelEditNews();
  await syncFromServer();
});

function startEditNews(newsId) {
  if (currentUser?.role !== 'admin') return;
  const item = newsList.find((n) => n.id === newsId);
  if (!item) return;

  currentEditingImage = item.image || '';
  document.getElementById('news-edit-id').value = item.id;
  document.getElementById('news-title-input').value = item.title;
  document.getElementById('news-category-input').value = item.category;
  document.getElementById('news-content-input').value = item.content;
  document.getElementById('news-photo-url').value = item.image || '';
  updateNewsPhotoPreview(item.image || '');

  document.getElementById('news-form-heading').textContent = 'Edit Berita';
  document.getElementById('news-submit-btn').textContent = 'Simpan Perubahan Berita';
  document.getElementById('cancel-edit-news-btn').classList.remove('hidden');
  document.getElementById('news-title-input').focus();
}

function cancelEditNews() {
  document.getElementById('admin-news-form').reset();
  document.getElementById('news-edit-id').value = '';
  clearNewsPhoto();
  document.getElementById('news-form-heading').textContent = 'Terbitkan Berita Baru';
  document.getElementById('news-submit-btn').textContent = '+ Publikasikan Berita';
  document.getElementById('cancel-edit-news-btn').classList.add('hidden');
}

async function deleteNews(newsId) {
  if (currentUser?.role !== 'admin') return;
  await fetch(`/api/news/${newsId}`, { method: 'news', headers: { 'x-user-role': currentUser?.role || '', 'x-user-id': currentUser?.id || '' } });
  if (document.getElementById('news-edit-id').value === newsId) cancelEditNews();
  await syncFromServer();
  showToast('Berita berhasil dihapus.');
}

document.getElementById('admin-config-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (currentUser?.role !== 'admin') return;

  const payload = {
    portalName: document.getElementById('cfg-portal-name').value.trim(),
    schoolName: document.getElementById('cfg-school-name').value.trim(),
    contactEmail: document.getElementById('cfg-contact-email').value.trim(),
    announcement: document.getElementById('cfg-announcement').value.trim(),
  };

  await fetch('/api/config', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...payload, actorRole: currentUser?.role || '', actorId: currentUser?.id || '' }),
  });

  await syncFromServer();
  showToast('Identitas portal berhasil disimpan ke server!');
});

// ==================== TOAST HELPER ====================
let toastTimeout;
function showToast(message) {
  const toast = document.getElementById('toast');
  document.getElementById('toast-message').textContent = message;
  toast.classList.remove('translate-y-20', 'opacity-0');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.add('translate-y-20', 'opacity-0');
  }, 3000);
}

// ==================== KELOLA AKUN PENGGUNA (ADMIN) ====================
async function renderAdminUsersList() {
  const container = document.getElementById('admin-users-list');
  if (!container) return;

  const res = await fetch('/api/users');
  const { users } = await res.json();

  container.innerHTML = users
    .map(
      (u) => `
      <div class="liquid-surface p-3 rounded-2xl flex items-center justify-between gap-3">
        <div class="min-w-0">
          <div class="flex items-center gap-2">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#6C151E] text-[#F5DABF]">${escapeHtml(u.role)}</span>
            <span class="text-xs font-mono font-bold text-[#0F3D3A] dark:text-[#F5DABF]">${escapeHtml(u.id)}</span>
          </div>
          <p class="font-display font-bold text-sm text-[#0F3D3A] dark:text-[#F5DABF] truncate mt-0.5">${escapeHtml(u.name)} <span class="font-normal text-xs opacity-75">(${escapeHtml(u.info)})</span></p>
        </div>
        ${
          u.id !== 'ADM-TKJ'
            ? `<button type="button" onclick="deleteUser('${escapeHtml(u.id)}')" class="px-3 py-1 rounded-full bg-[#6C151E] text-[#F5DABF] text-xs font-semibold shrink-0">Hapus</button>`
            : `<span class="text-[11px] font-mono opacity-60 shrink-0">Utama</span>`
        }
      </div>
    `
    )
    .join('');
}

document.getElementById('admin-add-user-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (currentUser?.role !== 'admin') return;

  const payload = {
    role: document.getElementById('user-role-input').value,
    id: document.getElementById('user-id-input').value.trim(),
    name: document.getElementById('user-name-input').value.trim(),
    info: document.getElementById('user-info-input').value.trim(),
    session: document.getElementById('user-session-input').value,
    pin: document.getElementById('user-pin-input').value.trim(),
  };

  await fetch('/api/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...payload, actorRole: currentUser?.role || '', actorId: currentUser?.id || '' }),
  });

  e.target.reset();
  document.getElementById('user-pin-input').value = '1234';
  renderAdminUsersList();
  showToast(`Akun ${payload.name} berhasil disimpan!`);
});

async function handleBulkImportUsers() {
  if (currentUser?.role !== 'admin') return;
  const rawText = document.getElementById('bulk-users-input').value.trim();
  const role = document.getElementById('bulk-role-select').value;
  if (!rawText) return;

  const lines = rawText.split('\n').filter((line) => line.trim() !== '');
  const parsedUsers = [];

  for (const line of lines) {
    const parts = line.split(/\t|;|,/).map((p) => p.trim());
    if (parts.length >= 3) {
      let session = '';
      let pin = '1234';

      if (parts.length >= 5) {
        session = (parts[3] || '').trim();
        pin = (parts[4] || '').trim() || '1234';
      } else if (parts[3] && parts[3].includes(':')) {
        const colonIdx = parts[3].lastIndexOf(':');
        session = parts[3].slice(0, colonIdx).trim();
        pin = parts[3].slice(colonIdx + 1).trim() || '1234';
      } else {
        pin = (parts[3] || '').trim() || '1234';
      }

      parsedUsers.push({
        id: parts[0],
        name: parts[1],
        info: parts[2],
        session,
        pin,
        role,
      });
    }
  }

  if (parsedUsers.length === 0) {
    showToast('Format tidak sesuai. Gunakan: NIS;Nama;Kelas;PIN');
    return;
  }

  await fetch('/api/users/bulk', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ users: parsedUsers, actorRole: currentUser?.role || '', actorId: currentUser?.id || '' }),
  });

  document.getElementById('bulk-users-input').value = '';
  renderAdminUsersList();
  showToast(`${parsedUsers.length} akun berhasil di-import!`);
}

async function deleteUser(userId) {
  if (currentUser?.role !== 'admin') return;
  await fetch(`/api/users/${userId}`, { method: 'users', headers: { 'x-user-role': currentUser?.role || '', 'x-user-id': currentUser?.id || '' } });
  renderAdminUsersList();
  showToast('Akun pengguna dihapus.');
}

// ==================== INITIALIZE ====================
initAttendanceDefaults();
renderAuthUI();
syncFromServer();