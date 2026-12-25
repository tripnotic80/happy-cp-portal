(() => {
  const SESSION_KEY = 'happy_wan_user';

  // Supabase project credentials
  const SUPABASE_URL = 'https://mmdxrylswkpxupodagol.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_Qbkmjv9cMoI0NsYlophqPQ_nSpqa1jW';
  const isSupabaseConfigured =
    SUPABASE_URL.startsWith('https://') && SUPABASE_ANON_KEY !== 'YOUR_SUPABASE_ANON_KEY';
  const supabase =
    isSupabaseConfigured && typeof window.supabase !== 'undefined'
      ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
      : null;

  // DOM Elements
  const header = document.getElementById('app-header');
  const footer = document.getElementById('app-footer');
  const pages = {
    login: document.getElementById('page-login'),
    landing: document.getElementById('page-landing'),
    contact: document.getElementById('page-contact'),
    messages: document.getElementById('page-messages'),
  };
  const messagesList = document.getElementById('messages-list');
  const refreshMessagesBtn = document.getElementById('refresh-messages-btn');
  const navLinks = document.querySelectorAll('.nav-link');

  const loginForm = document.getElementById('login-form');
  const usernameInput = document.getElementById('username');
  const passwordInput = document.getElementById('password');
  const togglePwBtn = document.getElementById('toggle-password');
  const loginError = document.getElementById('login-error');

  const displayUsername = document.getElementById('display-username');
  const statusUsername = document.getElementById('status-username');
  const logoutBtn = document.getElementById('logout-btn');
  const landingSignoutBtn = document.getElementById('landing-signout');

  const contactForm = document.getElementById('contact-form');
  const contactStatus = document.getElementById('contact-status');

  // Auth Helpers
  function getUser() {
    return sessionStorage.getItem(SESSION_KEY);
  }

  function setUser(username) {
    sessionStorage.setItem(SESSION_KEY, username);
  }

  function clearUser() {
    sessionStorage.removeItem(SESSION_KEY);
  }

  // Router
  function navigate(route) {
    const user = getUser();
    let target = route;

    if (!user && target !== 'login' && target !== 'contact') {
      target = 'login';
    } else if (user && target === 'login') {
      target = 'landing';
    }

    Object.entries(pages).forEach(([key, el]) => {
      const isActive = key === target;
      el.classList.toggle('hidden', !isActive);
      el.classList.toggle('active', isActive);
    });

    if (user) {
      header.classList.remove('hidden');
      displayUsername.textContent = user;
      statusUsername.textContent = user;
    } else {
      header.classList.add('hidden');
    }

    if (footer) {
      footer.classList.toggle('hidden', target !== 'login');
    }

    navLinks.forEach((link) => {
      link.classList.toggle('active', link.dataset.route === target);
    });

    if (target === 'contact') {
      initMap();
    } else if (target === 'messages') {
      loadMessages();
    }

    if (window.location.hash !== `#${target}`) {
      window.location.hash = `#${target}`;
    }
  }

  let mapInstance = null;
  function initMap() {
    if (mapInstance || typeof L === 'undefined') return;
    const defaultCoords = [30.4021, -91.0529]; // 6765 Corporate Blvd, Baton Rouge, LA
    mapInstance = L.map('office-map').setView(defaultCoords, 15);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(mapInstance);

    const marker = L.marker(defaultCoords).addTo(mapInstance);
    marker.bindPopup('<strong>6765 Corporate Blvd</strong><br>Happy Wan Headquarters').openPopup();

    setTimeout(() => mapInstance.invalidateSize(), 150);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function loadMessages() {
    if (!messagesList) return;
    if (!supabase) {
      messagesList.innerHTML = '<p class="subtitle">Supabase is not configured.</p>';
      return;
    }
    messagesList.innerHTML = '<p class="subtitle">Loading messages...</p>';
    const { data, error } = await supabase
      .from('contact_messages')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      messagesList.innerHTML = `<p class="error-msg">Error loading messages: ${escapeHtml(error.message)}</p>`;
      return;
    }

    if (!data || data.length === 0) {
      messagesList.innerHTML = '<p class="subtitle">No contact messages yet.</p>';
      return;
    }

    messagesList.innerHTML = data
      .map(
        (msg) => `
        <article class="message-card">
          <div class="message-meta">
            <div>
              <span class="message-sender">${escapeHtml(msg.name)}</span>
              <a class="message-email" href="mailto:${escapeHtml(msg.email)}">(${escapeHtml(msg.email)})</a>
            </div>
            <span class="message-date">${new Date(msg.created_at).toLocaleString()}</span>
          </div>
          <p class="message-body">${escapeHtml(msg.message)}</p>
        </article>`
      )
      .join('');
  }

  if (refreshMessagesBtn) {
    refreshMessagesBtn.addEventListener('click', loadMessages);
  }

  function syncFromHash() {
    const hash = window.location.hash.replace('#', '') || 'login';
    const validRoutes = ['login', 'landing', 'contact', 'messages'];
    navigate(validRoutes.includes(hash) ? hash : 'login');
  }

  window.addEventListener('hashchange', syncFromHash);

  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const route = anchor.getAttribute('href').slice(1);
      if (['login', 'landing', 'contact', 'messages'].includes(route)) {
        e.preventDefault();
        navigate(route);
      }
    });
  });

  // Login Form
  togglePwBtn.addEventListener('click', () => {
    const isPassword = passwordInput.type === 'password';
    passwordInput.type = isPassword ? 'text' : 'password';
    togglePwBtn.textContent = isPassword ? 'Hide' : 'Show';
    togglePwBtn.setAttribute('aria-label', isPassword ? 'Hide password' : 'Show password');
  });

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = usernameInput.value.trim();
    const password = passwordInput.value;

    if (!username || !password) {
      loginError.textContent = 'Please enter both your username and password.';
      loginError.classList.remove('hidden');
      return;
    }

    loginError.classList.add('hidden');

    if (supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: username,
        password,
      });
      if (error) {
        loginError.textContent = error.message;
        loginError.classList.remove('hidden');
        return;
      }
      setUser(data.user?.email || username);
    } else {
      setUser(username);
    }

    loginForm.reset();
    navigate('landing');
  });

  // Sign Out
  async function handleSignOut() {
    if (supabase) {
      await supabase.auth.signOut();
    }
    clearUser();
    navigate('login');
  }

  logoutBtn.addEventListener('click', handleSignOut);
  landingSignoutBtn.addEventListener('click', handleSignOut);

  // Contact Form
  contactForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('contact-name').value.trim();
    const email = document.getElementById('contact-email').value.trim();
    const message = document.getElementById('contact-message').value.trim();

    if (!name || !email || !message) {
      contactStatus.textContent = 'Please fill out all fields before sending.';
      contactStatus.className = 'error-msg';
      contactStatus.classList.remove('hidden');
      return;
    }

    if (supabase) {
      const { error } = await supabase
        .from('contact_messages')
        .insert([{ name, email, message }]);
      if (error) {
        contactStatus.textContent = `Could not send message: ${error.message}`;
        contactStatus.className = 'error-msg';
        contactStatus.classList.remove('hidden');
        return;
      }
    }

    contactStatus.textContent = `Thanks, ${name}! Your message has been saved.`;
    contactStatus.className = 'success-msg';
    contactStatus.classList.remove('hidden');
    contactForm.reset();
  });

  // Moving "Happy Wan" Background Animation
  const canvas = document.getElementById('happy-wan-bg');
  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  let time = 0;
  const pointer = { x: 0.5, y: 0.5 };

  const orbs = [
    { x: 0.2, y: 0.3, r: 340, color: 'rgba(251, 146, 60, 0.38)', vx: 0.00045, vy: 0.00032 },
    { x: 0.8, y: 0.25, r: 380, color: 'rgba(250, 204, 21, 0.32)', vx: -0.00038, vy: 0.00041 },
    { x: 0.5, y: 0.78, r: 420, color: 'rgba(56, 189, 248, 0.28)', vx: 0.00031, vy: -0.00036 },
    { x: 0.15, y: 0.8, r: 300, color: 'rgba(244, 114, 182, 0.24)', vx: 0.00042, vy: -0.00028 },
  ];

  function resizeCanvas() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  }

  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('mousemove', (e) => {
    pointer.x = e.clientX / Math.max(width, 1);
    pointer.y = e.clientY / Math.max(height, 1);
  });

  function drawBackground() {
    time += 0.008;
    ctx.clearRect(0, 0, width, height);

    // Soft warm base gradient
    const baseGrad = ctx.createLinearGradient(0, 0, width, height);
    baseGrad.addColorStop(0, '#fff7ed');
    baseGrad.addColorStop(0.5, '#fefce8');
    baseGrad.addColorStop(1, '#f0f9ff');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, width, height);

    // Floating Happy Wan orbs
    orbs.forEach((orb, idx) => {
      const ox = (orb.x + Math.sin(time * (idx + 1) * 0.6) * 0.12 + (pointer.x - 0.5) * 0.06) * width;
      const oy = (orb.y + Math.cos(time * (idx + 1) * 0.5) * 0.12 + (pointer.y - 0.5) * 0.06) * height;
      const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, orb.r);
      grad.addColorStop(0, orb.color);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ox, oy, orb.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Gentle flowing ribbon waves
    for (let w = 0; w < 3; w++) {
      ctx.beginPath();
      const baseY = height * (0.45 + w * 0.16);
      ctx.moveTo(0, baseY);
      for (let x = 0; x <= width; x += 24) {
        const y =
          baseY +
          Math.sin(x * 0.004 + time * (1.2 + w * 0.3) + w) * 32 +
          Math.cos(x * 0.002 - time * 0.8) * 18;
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(234, 88, 12, ${0.08 - w * 0.02})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    requestAnimationFrame(drawBackground);
  }

  resizeCanvas();
  drawBackground();
  syncFromHash();
})();
