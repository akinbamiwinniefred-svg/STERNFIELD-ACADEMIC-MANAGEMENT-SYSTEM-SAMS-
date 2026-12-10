document.addEventListener('DOMContentLoaded', () => {
  document.querySelector('.menu')?.addEventListener('click', () => document.querySelector('.links')?.classList.toggle('open'));
  document.querySelectorAll('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });
  const API = (window.SAMS_CONFIG && window.SAMS_CONFIG.API_BASE_URL) || '';
  const areaMatch = location.pathname.match(/\/(admin|teacher|class-teacher|subject-teacher|student)\/(login|signup)\.html$/);
  async function callApi(path, body) {
    const response = await fetch(API + path, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || 'Something went wrong. Please try again.');
    return data;
  }

  // Backend email-based password recovery. The localStorage-only preview cannot send email.
  document.querySelectorAll('a[onclick*="Password reset will be connected"]').forEach(link => {
    link.removeAttribute('onclick');
    link.addEventListener('click', event => {
      event.preventDefault();
      if (!API) {
        window.alert('Password recovery requires the SAMS backend. Open SAMS through its local server to use this feature.');
        return;
      }
      let panel = document.querySelector('.sams-forgot-panel');
      if (!panel) {
        panel = document.createElement('section');
        panel.className = 'sams-forgot-panel';
        panel.setAttribute('aria-label', 'Forgot password');
        panel.style.cssText = 'margin:16px 0;padding:16px;border:1px solid var(--line,#ddd);border-radius:12px;background:var(--surface,#f8fafc)';
        panel.innerHTML = '<h3 style="margin:0 0 8px">Reset your password</h3>' +
          '<p style="margin:0 0 12px;color:var(--muted,#64748b)">Enter your registered email. We will send a six-digit reset code if an eligible account exists.</p>' +
          '<div class="field"><label for="samsResetEmail">Email address</label><input id="samsResetEmail" type="email" autocomplete="email" maxlength="255" required placeholder="Enter your registered email"></div>' +
          '<button type="button" id="samsRequestReset" style="width:100%;margin-top:8px">Send reset code</button>' +
          '<div id="samsResetFields" hidden>' +
          '<div class="field" style="margin-top:12px"><label for="samsResetCode">Six-digit reset code</label><input id="samsResetCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="Enter code"></div>' +
          '<div class="field" style="margin-top:12px"><label for="samsNewPassword">New password</label><input id="samsNewPassword" type="password" minlength="8" maxlength="200" autocomplete="new-password" placeholder="At least 10 characters"></div>' +
          '<button type="button" id="samsSubmitReset" style="width:100%;margin-top:8px">Save new password</button></div>' +
          '<p id="samsResetStatus" role="status" aria-live="polite" style="margin:10px 0 0"></p>';
        const form = link.closest('form');
        if (form) form.insertAdjacentElement('afterend', panel);
        else link.insertAdjacentElement('afterend', panel);
        panel.querySelector('#samsRequestReset').addEventListener('click', async () => {
          const button = panel.querySelector('#samsRequestReset');
          const status = panel.querySelector('#samsResetStatus');
          const email = panel.querySelector('#samsResetEmail').value.trim().toLowerCase();
          if (!email) { status.textContent = 'Enter your registered email address.'; return; }
          button.disabled = true;
          try {
            const result = await callApi('/api/auth/forgot-password', { email });
            status.textContent = result.message || 'If an eligible account exists, a reset code will be sent.';
            status.style.color = '#167647';
            panel.querySelector('#samsResetFields').hidden = false;
          } catch (error) {
            status.textContent = error.message;
            status.style.color = '#b42318';
          } finally { button.disabled = false; }
        });
        panel.querySelector('#samsSubmitReset').addEventListener('click', async () => {
          const button = panel.querySelector('#samsSubmitReset');
          const status = panel.querySelector('#samsResetStatus');
          const email = panel.querySelector('#samsResetEmail').value.trim().toLowerCase();
          const code = panel.querySelector('#samsResetCode').value.trim();
          const newPassword = panel.querySelector('#samsNewPassword').value;
          if (!/^[0-9]{6}$/.test(code)) { status.textContent = 'Enter the six-digit reset code.'; status.style.color = '#b42318'; return; }
          if (newPassword.length < 8 || newPassword.length > 200) { status.textContent = 'Your new password must contain between 8 and 200 characters.'; status.style.color = '#b42318'; return; }
          button.disabled = true;
          try {
            const result = await callApi('/api/auth/reset-password', { email, code, newPassword });
            status.textContent = result.message || 'Password reset successfully. You can now sign in.';
            status.style.color = '#167647';
            panel.querySelector('#samsResetFields').hidden = true;
            panel.querySelector('#samsResetCode').value = '';
            panel.querySelector('#samsNewPassword').value = '';
          } catch (error) {
            status.textContent = error.message;
            status.style.color = '#b42318';
          } finally { button.disabled = false; }
        });
      }
      panel.hidden = false;
      panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      panel.querySelector('#samsResetEmail').focus();
    });
  });
  function activeSection() { try { return new URLSearchParams(location.search).get('section') || localStorage.getItem('sams.activeSection') || 'college'; } catch (e) { return 'college'; } }
  function dashboardPath(user) {
    const section = user.section || activeSection();
    if (user.role === 'admin') return section === 'college' ? 'college-dashboard.html' : section + '-dashboard.html';
    if (user.role === 'teacher') { if (section === 'college' && user.teacherRole === 'subject') return '/college/subject-teacher/dashboard.html'; if (section === 'college') return '/college/class-teacher/dashboard.html'; return section + '-dashboard.html'; }
    return section + '-dashboard.html';
  }
  function destination(user) {
    const next = new URLSearchParams(location.search).get('next') || '';
    if (/^\/[^/\\]/.test(next) && next.indexOf('/' + user.role + '/') === 0) return next;
    return dashboardPath(user);
  }
  const LOCAL_USERS_KEY = 'sams.localPreview.accounts.v1';
  function readLocalUsers() { try { const v = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function writeLocalUsers(v) { localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(v)); }
  function toBase64(bytes) { return btoa(String.fromCharCode.apply(null, Array.from(new Uint8Array(bytes)))); }
  async function passwordHash(password, salt) {
    if (!window.crypto || !crypto.subtle || !window.isSecureContext) throw new Error('For local demo accounts, open SAMS through localhost (not by double-clicking the HTML file).');
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: Uint8Array.from(atob(salt), c => c.charCodeAt(0)), iterations: 120000, hash: 'SHA-256' }, key, 256);
    return toBase64(bits);
  }
  function localId() { return 'local-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8); }
  function localSaveSession(user) {
    const session = { id: user.id, role: user.role, email: user.email, fullName: user.fullName, admissionNumber: user.admissionNumber || '', section: user.section, teacherRole: user.teacherRole || 'class', isSubjectTeacher: user.teacherRole === 'subject', isClassTeacher: user.teacherRole !== 'subject' };
    sessionStorage.setItem('sams.session', JSON.stringify(session));
    if (user.role === 'teacher') sessionStorage.setItem('samsTeacherRole', user.teacherRole || 'class');
    localStorage.setItem('sams.activeSection', user.section);
  }
  async function localAuth(mode, form, role) {
    const section = activeSection();
    if (!window.crypto || !crypto.subtle || !window.isSecureContext) throw new Error('For local demo accounts, open SAMS through localhost (not by double-clicking the HTML file).');
    const email = form.querySelector('input[type="email"]')?.value.trim().toLowerCase();
    const password = form.querySelector('#pw') || form.querySelector('input[type="password"]');
    const message = form.querySelector('.message');
    const show = (text, color) => { if (message) { message.textContent = text; message.style.display = 'block'; message.style.color = color; } };
    const field = re => [...form.querySelectorAll('input')].find(i => re.test(i.placeholder || ''));
    const teacherRole = role === 'teacher' && sessionStorage.getItem('samsTeacherRole') === 'subject' && section === 'college' ? 'subject' : 'class';
    if (!email || !password) throw new Error('Enter your email and password.');
    const users = readLocalUsers();
    if (mode === 'signup') {
      const name = field(/full name/i), admission = field(/admission/i);
      if (role === 'student' && !admission?.value.trim()) throw new Error('Enter the student admission number.');
      if (users.some(u => u.email === email && u.role === role && u.section === section && (role !== 'teacher' || (u.teacherRole || 'class') === teacherRole))) {
        throw new Error('An account with this email already exists for this section and role. Please sign in instead.');
      }
      const saltBytes = crypto.getRandomValues(new Uint8Array(16)), salt = toBase64(saltBytes);
      const hash = await passwordHash(password.value, salt);
      // Demo email verification code (localStorage cannot send real email)
      const verifyCode = String(Math.floor(100000 + Math.random() * 900000));
      const user = { id: localId(), role, section, email, fullName: name?.value.trim() || '', admissionNumber: admission?.value.trim() || '', teacherRole, salt, hash, createdAt: new Date().toISOString(), verified: role === 'admin' ? true : false, verifyCode: role === 'admin' ? null : verifyCode };
      users.push(user); writeLocalUsers(users);
      if (role === 'admin') {
        localSaveSession(user);
        show('Account created. Opening your dashboard…', '#167647');
        setTimeout(function () { location.href = destination(user); }, 600);
        return;
      }
      // Teacher/Student: show verification step
      show('Account created. Enter the verification code shown below to continue.', '#167647');
      let panel = form.querySelector('.verify-panel');
      if (!panel) {
        panel = document.createElement('div');
        panel.className = 'verify-panel';
        panel.style.cssText = 'margin-top:14px;padding:14px;border:1px solid var(--line,#ddd);border-radius:10px;background:var(--surface,#f8fafc)';
        panel.innerHTML = '<p style="margin:0 0 8px;font-weight:600">Demo verification code (local only): <code id="demoVerifyCode" style="font-size:1.1rem;letter-spacing:.08em"></code></p><p style="margin:0 0 10px;font-size:.9rem;color:#64748b">Real email delivery requires the backend SMTP configuration. For this local demo the code is shown here.</p><div class="field"><label>Enter verification code</label><input id="verifyCodeInput" inputmode="numeric" maxlength="6" placeholder="6-digit code" required></div><button type="button" class="btn" id="verifyBtn" style="margin-top:8px">Verify & enter portal</button>';
        form.appendChild(panel);
      }
      panel.querySelector('#demoVerifyCode').textContent = verifyCode;
      panel.querySelector('#verifyBtn').onclick = function () {
        const entered = (panel.querySelector('#verifyCodeInput').value || '').trim();
        if (entered !== verifyCode) { show('Incorrect verification code. Please try again.', '#b42318'); return; }
        const all = readLocalUsers();
        const idx = all.findIndex(u => u.id === user.id);
        if (idx >= 0) { all[idx].verified = true; writeLocalUsers(all); }
        localSaveSession(user);
        show('Verified. Opening your dashboard…', '#167647');
        setTimeout(function () { location.href = destination(user); }, 500);
      };
      return;
    }
    const user = users.find(u => u.email === email && u.role === role && u.section === section && (role !== 'teacher' || (u.teacherRole || 'class') === teacherRole));
    if (!user) throw new Error('No account was found for this email, role and section. Please create an account first using Sign up.');
    if (user.verified === false) throw new Error('This account is not verified yet. Please complete sign-up verification first.');
    const admissionInput = field(/admission/i);
    if (role === 'student' && admissionInput && admissionInput.value.trim().toLowerCase() !== String(user.admissionNumber || '').trim().toLowerCase()) throw new Error('The admission number does not match this local student account.');
    const hash = await passwordHash(password.value, user.salt);
    if (hash !== user.hash) throw new Error('The password is incorrect.');
    localSaveSession(user);
    show('Signed in. Opening your section dashboard…', '#167647');
    location.href = destination(user);
  }
  if (API) {
    document.querySelectorAll('p, small, div, span').forEach(el => {
      if (!el.children.length && /^\s*Frontend preview only/i.test(el.textContent)) el.textContent = 'Secure sign-in is active.';
    });
  }
  document.querySelectorAll('[data-auth]').forEach(form => form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    // The main password box can be switched to type="text" by the Show/Hide button, so find it by id first.
    const password = form.querySelector('#pw') || form.querySelector('input[type="password"]');
    const confirmPassword = [...form.querySelectorAll('input[type="password"]')].find(input => input !== password && /confirm/i.test(input.closest('.field')?.textContent || input.name || input.id || ''));
    const message = form.querySelector('.message');
    const show = (text, color) => { message.textContent = text; message.style.display = 'block'; message.style.color = color; };
    if (confirmPassword && password && password.value !== confirmPassword.value) {
      show('The passwords do not match. Please check them and try again.', '#b42318');
      confirmPassword.focus();
      return;
    }
    if (!areaMatch) return;
    const routeRole = areaMatch[1], role = (routeRole === 'class-teacher' || routeRole === 'subject-teacher') ? 'teacher' : routeRole, mode = areaMatch[2];
    if (routeRole === 'subject-teacher') sessionStorage.setItem('samsTeacherRole', 'subject');
    if (routeRole === 'class-teacher') sessionStorage.setItem('samsTeacherRole', 'class');
    if (!API) {
      const button = form.querySelector('button[type="submit"]'); const label = button ? button.textContent : '';
      if (button) { button.disabled = true; button.textContent = 'Please wait…'; }
      try { await localAuth(mode, form, role); } catch (error) { show(error.message, '#b42318'); }
      finally { if (button) { button.disabled = false; button.textContent = label; } }
      return;
    }
    const field = re => [...form.querySelectorAll('input')].find(i => re.test(i.placeholder || ''));
    const email = form.querySelector('input[type="email"]');
    const button = form.querySelector('button[type="submit"]');
    const label = button ? button.textContent : '';
    if (button) { button.disabled = true; button.textContent = 'Please wait…'; }
    show(mode === 'login' ? 'Signing you in…' : 'Creating your account…', '#475569');
    try {
      if (mode === 'login') {
        const admission = field(/admission/i);
        const data = await callApi('/api/auth/login', { email: email.value, password: password.value, role, section: activeSection(), teacherRole: role === 'teacher' && sessionStorage.getItem('samsTeacherRole') === 'subject' ? 'subject' : 'class', admissionNumber: admission ? admission.value : '' });
        if (!data.user || data.user.role !== role) {
          show('This account cannot sign in on this portal. Use the correct Admin, Teacher or Student sign-in page.', '#b42318');
          return;
        }
        if (window.SAMS_AUTH && window.SAMS_AUTH.saveLocalSession) window.SAMS_AUTH.saveLocalSession(data.user);
        try { sessionStorage.setItem('sams.session', JSON.stringify({ id: data.user.id, role: data.user.role, email: data.user.email })); } catch (e) {}
        show('Signed in. Opening your dashboard…', '#167647');
        location.href = destination(data.user);
      } else {
        const name = field(/full name/i), admission = field(/admission/i);
        const data = await callApi('/api/auth/signup', { role, section: activeSection(), teacherRole: role === 'teacher' && sessionStorage.getItem('samsTeacherRole') === 'subject' ? 'subject' : 'class', fullName: name ? name.value : '', email: email.value, password: password.value, admissionNumber: admission ? admission.value : '' });
        if (data.verification_required) {
          show(data.message || 'Enter the six-digit code sent to your email.', '#167647');
          let panel = form.querySelector('.verify-panel');
          if (!panel) {
            panel = document.createElement('div');
            panel.className = 'verify-panel';
            panel.style.cssText = 'margin-top:14px;padding:14px;border:1px solid var(--line,#ddd);border-radius:10px;background:var(--surface,#f8fafc)';
            panel.innerHTML = '<p style="margin:0 0 10px;font-weight:600">Verify your email address</p><p style="margin:0 0 10px;font-size:.9rem;color:var(--muted,#64748b)">Enter the six-digit code sent to your email. The code expires in 10 minutes.</p><div class="field"><label for="samsEmailOtp">Verification code</label><input id="samsEmailOtp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="6-digit code" required></div><button type="button" id="samsVerifyEmailBtn" style="width:100%;margin-top:8px">Verify email →</button><button type="button" class="alt" id="samsResendEmailOtpBtn" style="width:100%;margin-top:8px">Resend code</button><p class="otp-status" role="status" style="margin:8px 0 0"></p>';
            form.appendChild(panel);
          }
          const otpInput = panel.querySelector('#samsEmailOtp');
          const verifyButton = panel.querySelector('#samsVerifyEmailBtn');
          const resendButton = panel.querySelector('#samsResendEmailOtpBtn');
          const otpStatus = panel.querySelector('.otp-status');
          const registeredEmail = data.email || email.value.trim().toLowerCase();
          verifyButton.onclick = async function () {
            const code = otpInput.value.trim();
            if (!/^[0-9]{6}$/.test(code)) { otpStatus.textContent = 'Enter all six digits of the code.'; otpStatus.style.color = '#b42318'; return; }
            verifyButton.disabled = true;
            try {
              const verified = await callApi('/api/auth/verify-email', { email: registeredEmail, code: code });
              if (!verified.user) throw new Error(verified.message || 'Email verification could not be completed.');
              if (window.SAMS_AUTH && window.SAMS_AUTH.saveLocalSession) window.SAMS_AUTH.saveLocalSession(verified.user);
              try { sessionStorage.setItem('sams.session', JSON.stringify({ id: verified.user.id, role: verified.user.role, email: verified.user.email })); } catch (e) {}
              show('Email verified successfully. Opening your dashboard…', '#167647');
              setTimeout(function () { location.href = destination(verified.user); }, 600);
            } catch (error) {
              otpStatus.textContent = error.message;
              otpStatus.style.color = '#b42318';
            } finally { verifyButton.disabled = false; }
          };
          resendButton.onclick = async function () {
            resendButton.disabled = true;
            try {
              const resent = await callApi('/api/auth/resend-verification', { email: registeredEmail });
              otpStatus.textContent = resent.message || 'A new code has been requested.';
              otpStatus.style.color = resent.ok ? '#167647' : '#b42318';
            } catch (error) {
              otpStatus.textContent = error.message;
              otpStatus.style.color = '#b42318';
            } finally { resendButton.disabled = false; }
          };
          otpInput.focus();
        } else if (data.user) {
          // Backward-compatible handling if an older backend response is encountered.
          if (window.SAMS_AUTH && window.SAMS_AUTH.saveLocalSession) window.SAMS_AUTH.saveLocalSession(data.user);
          try { sessionStorage.setItem('sams.session', JSON.stringify({ id: data.user.id, role: data.user.role, email: data.user.email })); } catch (e) {}
          show(data.message || 'Account created. Opening your dashboard…', '#167647');
          setTimeout(function () { location.href = destination(data.user); }, 600);
        } else {
          show(data.message || 'Account created. You can now sign in.', '#167647');
          form.reset();
        }
      }
    } catch (error) {
      show(error.message, '#b42318');
    } finally {
      if (button) { button.disabled = false; button.textContent = label; }
    }
  }));
  document.querySelectorAll('[data-show]').forEach(button => button.addEventListener('click', () => {
    const input = document.getElementById(button.dataset.show);
    if (input) { input.type = input.type === 'password' ? 'text' : 'password'; button.textContent = input.type === 'password' ? 'Show' : 'Hide'; }
  }));
});
