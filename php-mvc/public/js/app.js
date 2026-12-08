import {
  esc,
  icon,
  group,
  ago,
  prettyDate,
  donorCard,
  requestCard,
  emptyState,
  avatar,
} from './cards.mjs';
import { groups, today, options, authForm, requestForm, donationForm } from './forms.mjs';
import { workspace, memberList } from './workspace.mjs';
const $ = (s, root = document) => root.querySelector(s);
const initial = $('#hemolink-data');
if (!initial) throw new Error('The community directory could not be loaded.');
let data = JSON.parse(initial.textContent),
  user = null,
  csrf = '',
  visibleDonors = [...data.donors],
  allRequests = [...data.requests],
  total = data.total;
let filtersRequest,
  auth = { mode: 'login', role: 'donor', next: null },
  currentModal = '',
  lastFocus = null,
  toastTimer,
  dash = null,
  dashTab = 'overview',
  confirmAction = null,
  modalVersion = 0;
const offered = new Set();
let replyCount = null;
const json = async (response) => {
  let body;
  try {
    body = await response.json();
  } catch {
    throw new Error('Could not reach HemoLink. Please try again.');
  }
  if (!response.ok) throw new Error(body.error || 'This action could not be completed.');
  return body;
};
const get = (action, params = {}, signal) =>
  fetch('/api/network?' + new URLSearchParams({ action, ...params }), {
    credentials: 'same-origin',
    cache: 'no-store',
    signal,
    headers: { Accept: 'application/json' },
  }).then(json);
async function session() {
  const v = await get('session');
  user = v.user;
  csrf = v.csrf;
  account();
  if (user?.role === 'seeker') syncReplies().catch(() => {});
  return v;
}
async function post(action, body = {}) {
  if (!csrf) await session();
  return fetch('/api/network', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrf,
      Accept: 'application/json',
    },
    body: JSON.stringify({ ...body, action }),
  }).then(json);
}
function account() {
  const el = $('#account-actions');
  if (!el) return;
  el.innerHTML = user
    ? `${user.role === 'seeker' && replyCount ? `<button class="inbox-button" data-action="inbox" aria-label="${Number(replyCount)} donor replies">${icon('Bell')}<b>${Number(replyCount)}</b></button>` : ''}<button class="btn btn-primary nav-join" data-action="dashboard">${icon('LayoutDashboard')}My dashboard</button>`
    : `<button class="btn btn-plain" data-action="login">Log in</button><button class="btn btn-primary nav-join" data-action="join">${icon('UserRoundPlus')}Join as Donor</button>`;
}
async function syncReplies() {
  const uid = user?.id;
  if (!uid || user.role !== 'seeker') return;
  const result = await get('dashboard');
  if (user?.id !== uid) return;
  const count = result.offers.length;
  if (replyCount !== null && count > replyCount)
    toast('A donor offered to help. Open Donor replies to connect.');
  replyCount = count;
  account();
  if (currentModal === 'dashboard') {
    dash = result;
    if (user?.role === 'seeker') {
      replyCount = result.offers.length;
      account();
    }
    drawDashboard();
  }
}
function toast(message, error = false) {
  clearTimeout(toastTimer);
  $('#toast-root').innerHTML =
    `<div class="toast ${error ? 'error' : ''}">${icon(error ? 'TriangleAlert' : 'CircleCheck')}${esc(message)}</div>`;
  toastTimer = setTimeout(() => $('#toast-root').replaceChildren(), 5000);
}
function nav(active) {
  document
    .querySelectorAll('.desktop-nav .nav-link')
    .forEach((b) => b.classList.toggle('active', b.dataset.action === active));
}
function closeModal(focus = true) {
  ++modalVersion;
  $('#modal-root').replaceChildren();
  document.body.classList.remove('modal-open');
  document.querySelectorAll('.site-header,main,footer').forEach((el) => (el.inert = false));
  currentModal = '';
  confirmAction = null;
  if (focus && lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
}
function modal(kind, title, symbol, body, size = '') {
  ++modalVersion;
  if (!currentModal) lastFocus = document.activeElement;
  currentModal = kind;
  document.body.classList.add('modal-open');
  document.querySelectorAll('.site-header,main,footer').forEach((el) => (el.inert = true));
  $('#modal-root').innerHTML =
    `<div class="modal-backdrop"><section class="modal ${size}" role="dialog" aria-modal="true" aria-labelledby="dialog-title"><div class="modal-head"><span class="modal-symbol">${icon(symbol)}</span><div><span class="modal-kicker">HEMOLINK COMMUNITY</span><h2 id="dialog-title" tabindex="-1">${esc(title)}</h2></div><button class="icon-btn modal-close" data-action="close" aria-label="Close dialog">${icon('X')}</button></div><div class="modal-body">${body}</div></section></div>`;
  $('#dialog-title').focus({ preventScroll: true });
}
function showError(message) {
  const err = $('.modal-body .form-error');
  if (err) {
    err.textContent = message;
    err.focus({ preventScroll: true });
    err.scrollIntoView({ block: 'nearest' });
  } else toast(message, true);
}
function renderDonors() {
  const el = $('#donor-results');
  el.innerHTML =
    visibleDonors.map(donorCard).join('') ||
    emptyState(
      'No matching donors',
      'Try another blood group or nearby area.',
      'reset',
      'Clear filters',
    );
  $('#donor-count').textContent = String(total);
  $('#load-donors').hidden = visibleDonors.length >= total;
  const filtered = ['#filter-group', '#filter-district', '#filter-area'].some(
    (id) => !!$(id).value,
  );
  $('#filter-note').innerHTML = filtered
    ? `<button class="text-link" data-action="reset">${icon('RotateCcw')}Reset filters</button>`
    : `${icon('ShieldCheck')}Eligibility checked`;
}
function areaOptions() {
  const id = $('#filter-district').value;
  const items = id
    ? data.districts.find((d) => String(d.id) === id)?.areas || []
    : [...new Set(data.districts.flatMap((d) => d.areas))].sort();
  $('#filter-area').innerHTML = options([['', 'All areas'], ...items]);
}
async function filterDonors(append = false) {
  filtersRequest?.abort();
  const ctrl = new AbortController();
  filtersRequest = ctrl;
  $('#donor-results').setAttribute('aria-busy', 'true');
  const more = $('#load-donors');
  more.disabled = true;
  try {
    const result = await get(
      'donors',
      {
        bloodGroup: $('#filter-group').value,
        district: $('#filter-district').value,
        area: $('#filter-area').value,
        limit: '4',
        offset: append ? String(visibleDonors.length) : '0',
      },
      ctrl.signal,
    );
    visibleDonors = append ? [...visibleDonors, ...result.donors] : result.donors;
    total = result.total;
    renderDonors();
  } catch (e) {
    if (e.name !== 'AbortError') {
      toast(e.message, true);
      $('#donor-results').innerHTML = emptyState(
        'Could not load donors',
        'Please check your connection and try again.',
        'retry-donors',
        'Try again',
      );
    }
  } finally {
    if (ctrl === filtersRequest) {
      $('#donor-results').setAttribute('aria-busy', 'false');
      more.disabled = false;
    }
  }
}
function renderPeek() {
  allRequests = data.requests;
  $('#request-peek').innerHTML =
    allRequests.slice(0, 3).map(requestCard).join('') ||
    emptyState('No open requests', 'New blood requests will appear here.');
  Object.entries(data.stats).forEach(([k, v]) => {
    const el = $('#stat-' + k);
    if (el) el.textContent = Number(v).toLocaleString('en-GB');
  });
}
async function refresh() {
  try {
    data = await get('overview');
    renderPeek();
    await filterDonors();
  } catch (e) {
    toast(e.message, true);
  }
}
function showAuth(mode = 'login', role = 'donor', next = null, values = {}) {
  auth = { mode, role, next };
  const ctx =
    next?.kind === 'post'
      ? 'Use a patient / hospital account to post a request and receive private donor replies.'
      : next?.kind === 'offer'
        ? 'Use a donor account to check your eligibility and send a donation offer.'
        : '';
  modal(
    'auth',
    mode === 'login'
      ? 'Welcome back'
      : role === 'donor'
        ? 'Join as a blood donor'
        : 'Create a seeker account',
    mode === 'login' ? 'LogIn' : role === 'donor' ? 'HeartHandshake' : 'Hospital',
    authForm(mode, role, data.districts, ctx, values),
    mode === 'register' ? 'medium' : '',
  );
}
async function afterAuth(next) {
  if (next?.kind === 'post') return showPost(next.values);
  if (next?.kind === 'offer') return showRequest(next.id);
  return openDashboard();
}
function showPost(values = {}) {
  if (!user) {
    showAuth('register', 'seeker', { kind: 'post', values });
    return;
  }
  if (user.role !== 'seeker') {
    modal(
      'role-info',
      'Patient / hospital account needed',
      'Hospital',
      `<p class="modal-intro">Blood requests are managed by seeker accounts, so donor replies reach the right patient or hospital. You are logged in as a ${esc(user.role)}.</p><button class="btn btn-primary form-submit" data-action="dashboard">Open my dashboard</button><button class="btn btn-secondary form-submit" data-action="switch-seeker">Use a seeker account</button>`,
    );
    return;
  }
  modal(
    'post',
    'Post a blood request',
    'CirclePlus',
    requestForm(data.districts, values),
    'medium',
  );
}
function showProfile(id) {
  const d = visibleDonors.find((x) => x.id === id);
  if (!d) return;
  modal(
    'profile',
    'Donor profile',
    'UserRound',
    `<div class="detail-person">${avatar(d)}<div><h3>${esc(d.name)}</h3><span class="location">${icon('MapPin')}${esc(d.area)}, ${esc(d.district)}</span></div><span class="group-badge">${group(d.bloodGroup)}</span></div><div class="detail-grid"><div class="detail-cell"><span>Directory status</span><strong class="available">Available to donate</strong></div><div class="detail-cell"><span>Recorded donations</span><strong>${Number(d.donationCount)}</strong></div><div class="detail-cell"><span>Blood group</span><strong>${group(d.bloodGroup)}</strong></div><div class="detail-cell"><span>Last donation</span><strong>${d.lastDonationDate ? prettyDate(d.lastDonationDate) : 'No previous donation'}</strong></div></div><div class="notice">${icon('ShieldCheck')}This donor meets the 90-day interval. Final eligibility is confirmed by the hospital.</div><h3 class="modal-section-title">Need this blood group?</h3><p class="fine-print">Post a matching request. Willing donors can offer to help and share their contact details with you privately.</p><button class="btn btn-primary form-submit" data-action="match-post" data-id="${id}">${icon('CirclePlus')}Request ${group(d.bloodGroup)} blood</button>`,
  );
}
const requestById = (id) =>
  allRequests.find((r) => r.id === id) || dash?.requests.find((r) => r.id === id);
function showRequest(id) {
  const r = requestById(id);
  if (!r) {
    toast('This request is no longer available.', true);
    return;
  }
  modal(
    'request',
    'Blood request details',
    'Siren',
    `<div class="form-error" role="alert" tabindex="-1"></div><div class="request-top"><span class="urgency ${esc(r.urgency.toLowerCase())}"><i></i>${esc(r.urgency)}</span><span class="posted-time">${icon('Clock3')}${ago(r.createdAt)}</span></div><div class="request-detail-title"><span class="request-type">${group(r.bloodGroup)}</span><div><h3>${esc(r.hospital)}</h3><span class="location">${icon('MapPin')}${esc(r.area)}, ${esc(r.district)}</span></div></div><div class="detail-grid"><div class="detail-cell"><span>Units needed</span><strong>${Number(r.units)} ${r.units === 1 ? 'unit' : 'units'}</strong></div><div class="detail-cell"><span>Needed by</span><strong>${prettyDate(r.neededBy)}</strong></div><div class="detail-cell"><span>Blood group</span><strong>${group(r.bloodGroup)}</strong></div><div class="detail-cell"><span>Request status</span><strong>${esc(r.status)}</strong></div></div>${r.notes ? `<p class="detail-notes">${esc(r.notes)}</p>` : ''}<div class="notice">${icon('LockKeyhole')}Offering to donate shares your name, email, and mobile number with this seeker so they can coordinate with you.</div><button class="btn btn-primary form-submit" data-action="offer" data-id="${id}" ${offered.has(id) || r.status !== 'Open' ? 'disabled' : ''}>${icon(offered.has(id) ? 'CheckCheck' : 'HandHeart')}${offered.has(id) ? 'Offer sent' : r.status !== 'Open' ? 'Request fulfilled' : 'I Can Donate'}</button>`,
  );
}
function requestList() {
  const bg = $('#request-group')?.value || '',
    urgency = $('#request-urgency')?.value || '';
  const list = allRequests.filter(
    (r) => (!bg || r.bloodGroup === bg) && (!urgency || r.urgency === urgency),
  );
  $('#all-requests').innerHTML =
    list.map(requestCard).join('') ||
    emptyState('No matching requests', 'Choose another blood group or urgency level.');
  $('#requests-count').textContent = String(list.length);
}
async function showRequests() {
  modal(
    'requests',
    'Blood requests',
    'Activity',
    `<p class="modal-intro">Browse open requests from patients and hospitals across the network.</p><div class="modal-filters"><div class="filter-field"><label for="request-group">Blood group</label><div class="select-wrap"><select id="request-group" class="form-control">${options([['', 'All blood groups'], ...groups])}</select>${icon('ChevronDown', 'caret')}</div></div><div class="filter-field"><label for="request-urgency">Urgency</label><div class="select-wrap"><select id="request-urgency" class="form-control">${options([['', 'All urgency levels'], 'Critical', 'Urgent', 'Normal'])}</select>${icon('ChevronDown', 'caret')}</div></div></div><div class="results-heading"><div>Open requests<span class="count-pill" id="requests-count"></span></div><button class="text-link" data-action="post">${icon('Plus')}Post a request</button></div><div class="all-requests-grid" id="all-requests"></div>`,
    'wide',
  );
  requestList();
  const version = modalVersion;
  try {
    const result = await get('requests');
    if (version !== modalVersion) return;
    allRequests = result.requests;
    requestList();
  } catch (e) {
    toast(e.message, true);
  }
}
async function openDashboard(tab = 'overview') {
  if (!user) {
    showAuth('login');
    return;
  }
  dashTab = tab;
  modal(
    'dashboard',
    'My dashboard',
    'LayoutDashboard',
    '<div class="loading-line"><span class="spinner"></span>Loading your workspace…</div>',
    'wide',
  );
  const version = modalVersion;
  try {
    const result = await get('dashboard');
    if (version !== modalVersion) return;
    dash = result;
    if (user?.role === 'seeker') {
      replyCount = result.offers.length;
      account();
    }
    drawDashboard();
  } catch (e) {
    if (version === modalVersion)
      $('.modal-body').innerHTML = emptyState(
        'Could not load your workspace',
        e.message,
        'dashboard',
        'Try again',
      );
  }
}
function drawDashboard() {
  modal(
    'dashboard',
    user.role === 'admin'
      ? 'Network administration'
      : user.role === 'donor'
        ? 'Donor dashboard'
        : 'Seeker dashboard',
    'LayoutDashboard',
    workspace(dash, dashTab),
    'wide',
  );
}
function confirmDialog(title, copy, label, fn) {
  confirmAction = fn;
  modal(
    'confirm',
    title,
    'CircleHelp',
    `<div class="form-error" role="alert" tabindex="-1"></div><p class="modal-intro">${esc(copy)}</p><div class="inline-actions"><button class="btn btn-primary" data-action="confirm">${esc(label)}</button><button class="btn btn-secondary" data-action="dashboard">Cancel</button></div>`,
  );
}
function go(action) {
  closeModal(false);
  nav(action);
  if (action === 'home') window.scrollTo({ top: 0, behavior: 'smooth' });
  else
    document
      .getElementById(action === 'finder' ? 'donor-finder' : 'how-it-works')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
async function handleAction(action, el) {
  const id = Number(el.dataset.id || 0);
  switch (action) {
    case 'home':
    case 'finder':
    case 'how':
      go(action);
      break;
    case 'close':
      closeModal();
      break;
    case 'menu':
      modal(
        'menu',
        'Explore HemoLink',
        'Menu',
        `<div class="modal-nav">${[
          ['home', 'LayoutDashboard', 'Overview'],
          ['finder', 'Search', 'Donor finder'],
          ['requests', 'Siren', 'Blood requests'],
          ['how', 'BookOpen', 'How it works'],
          [user ? 'dashboard' : 'join', 'UserRound', user ? 'My dashboard' : 'Join the network'],
        ]
          .map(([a, i, t]) => `<button data-action="${a}">${icon(i)}${t}</button>`)
          .join('')}</div>`,
      );
      break;
    case 'login':
      showAuth('login');
      break;
    case 'join':
      showAuth('register');
      break;
    case 'auth-role': {
      const values = Object.fromEntries(new FormData($('#auth-form')));
      showAuth('register', el.dataset.role, auth.next, values);
      break;
    }
    case 'auth-switch': {
      const values = Object.fromEntries(new FormData($('#auth-form')));
      showAuth(auth.mode === 'login' ? 'register' : 'login', auth.role, auth.next, {
        email: values.email,
        name: values.name,
      });
      break;
    }
    case 'show-password': {
      const p = $('#form-password');
      p.type = p.type === 'password' ? 'text' : 'password';
      el.innerHTML = icon(p.type === 'password' ? 'Eye' : 'EyeOff');
      el.setAttribute('aria-label', p.type === 'password' ? 'Show password' : 'Hide password');
      break;
    }
    case 'post':
      showPost();
      break;
    case 'requests':
      await showRequests();
      break;
    case 'profile':
      showProfile(id);
      break;
    case 'request':
      showRequest(id);
      break;
    case 'match-post': {
      const d = visibleDonors.find((v) => v.id === id);
      if (d)
        showPost({
          bloodGroup: d.bloodGroup,
          districtId: data.districts.find((x) => x.name === d.district)?.id,
          area: d.area,
        });
      break;
    }
    case 'more':
      await filterDonors(true);
      break;
    case 'retry-donors':
      await filterDonors();
      break;
    case 'reset':
      $('#filter-group').value = '';
      $('#filter-district').value = '';
      areaOptions();
      await filterDonors();
      break;
    case 'offer':
      if (!user) {
        showAuth('register', 'donor', { kind: 'offer', id });
        break;
      }
      el.disabled = true;
      try {
        await post('offer', { requestId: id });
        offered.add(id);
        showRequest(id);
        toast('Offer sent. The seeker can now contact you.');
      } finally {
        if (el.isConnected) el.disabled = offered.has(id);
      }
      break;
    case 'dashboard':
      await openDashboard();
      break;
    case 'inbox':
      await openDashboard('offers');
      break;
    case 'availability':
      el.disabled = true;
      try {
        await post('availability', { isAvailable: !dash.profile.isAvailable });
        await openDashboard();
        await refresh();
        toast('Your availability has been updated.');
      } finally {
        el.disabled = false;
      }
      break;
    case 'log-donation':
      modal(
        'donation',
        'Log a completed donation',
        'Droplet',
        donationForm(dash?.profile?.lastDonationDate),
      );
      break;
    case 'confirm-fulfill':
      confirmDialog(
        'Mark request as fulfilled?',
        'This request will leave the public emergency queue. Its donor replies will stay in your dashboard.',
        'Mark fulfilled',
        async () => {
          await post('fulfill', { requestId: id });
          await refresh();
          await openDashboard();
          toast('Request fulfilled. Thank you for updating the community.');
        },
      );
      break;
    case 'confirm':
      if (confirmAction) {
        const fn = confirmAction;
        el.disabled = true;
        try {
          await fn();
        } finally {
          el.disabled = false;
        }
      }
      break;
    case 'member': {
      const disabled = el.dataset.disabled === 'true';
      confirmDialog(
        disabled ? 'Suspend this member?' : 'Restore this member?',
        disabled
          ? 'The account will be signed out and its donor profile hidden.'
          : 'The member will be able to log in again.',
        disabled ? 'Suspend account' : 'Restore account',
        async () => {
          await post('memberStatus', { userId: id, disabled });
          await openDashboard('members');
          await refresh();
          toast('Account status updated.');
        },
      );
      break;
    }
    case 'logout':
    case 'switch-seeker':
      await post('logout');
      user = null;
      dash = null;
      replyCount = null;
      offered.clear();
      account();
      closeModal();
      if (action === 'switch-seeker') showAuth('login', 'seeker', { kind: 'post' });
      else toast('You have been logged out.');
      break;
    case 'eligibility':
      modal(
        'eligibility',
        'Understanding eligibility',
        'ShieldCheck',
        `<div class="notice">${icon('ShieldCheck')}The directory uses a 90-day minimum interval between donations.</div><div class="compact-copy"><h3>Who appears in the finder?</h3><p>Donors must switch on their availability and have no previous donation, or have completed at least 90 days since their last donation.</p><h3>When can I donate again?</h3><p>Your donor dashboard shows the exact days remaining and your next eligible date. Recording a donation automatically updates your interval.</p><h3>Hospital screening still matters</h3><p>Directory eligibility is not medical clearance. A qualified healthcare professional must assess suitability before every donation.</p></div>`,
      );
      break;
    case 'privacy':
      modal(
        'privacy',
        'Privacy & safety',
        'LockKeyhole',
        `<div class="compact-copy"><p>HemoLink helps donors and seekers coordinate hospital-supervised blood donation. This preview includes illustrative community profiles and requests.</p><h3>Your profile</h3><p>Available donors share their display name, blood group, neighbourhood, and donation history summary. Phone numbers and email addresses are not published in the directory.</p><h3>Private donor replies</h3><p>Choosing “I Can Donate” shares your contact details with the owner of that request. Use those details only to coordinate the donation.</p><h3>Safe coordination</h3><p>Confirm the need directly with the hospital. Never pay for a donor introduction or share private medical records in a public request.</p><h3>In an emergency</h3><p>Contact your hospital or local emergency service immediately. This network does not dispatch ambulances or guarantee donor availability.</p></div>`,
      );
      break;
  }
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action],[data-tab]');
  if (el) {
    if (el.disabled) return;
    if (el.dataset.tab) {
      dashTab = el.dataset.tab;
      if (dash) drawDashboard();
      return;
    }
    e.preventDefault();
    handleAction(el.dataset.action, el).catch((err) => showError(err.message));
    return;
  }
  if (e.target.classList.contains('modal-backdrop')) closeModal();
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.id === 'filter-district') {
    areaOptions();
    filterDonors();
  } else if (['filter-area', 'filter-group'].includes(el.id)) filterDonors();
  else if (el.id === 'form-districtId') {
    const d = data.districts.find((x) => String(x.id) === el.value);
    $('#form-area').innerHTML = options([
      ['', d ? 'Select area' : 'Choose district first'],
      ...(d?.areas || []),
    ]);
  } else if (['request-urgency', 'request-group'].includes(el.id)) requestList();
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'member-search' && dash)
    $('#member-list').innerHTML = memberList(dash, e.target.value);
});
document.addEventListener('submit', async (e) => {
  const form = e.target;
  if (!['auth-form', 'request-form', 'donation-form'].includes(form.id)) return;
  e.preventDefault();
  const btn = $('[type="submit"]', form);
  if (btn.disabled) return;
  const old = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span>Processing…';
  const err = $('.form-error', form);
  if (err) err.textContent = '';
  const values = Object.fromEntries(new FormData(form).entries());
  try {
    if (form.id === 'auth-form') {
      values.consent = values.consent === 'on';
      const result = await post(auth.mode === 'login' ? 'login' : 'register', values);
      user = result.user;
      account();
      const next = auth.next;
      toast(
        auth.mode === 'login' ? 'Welcome back to HemoLink.' : 'Your community account is ready.',
      );
      await afterAuth(next);
      await refresh();
    } else if (form.id === 'request-form') {
      values.units = Number(values.units);
      await post('createRequest', values);
      await refresh();
      await openDashboard();
      toast('Your blood request is live. Matching donors can now reply.');
    } else {
      await post('donation', values);
      await refresh();
      await openDashboard();
      toast('Donation recorded. Your 90-day interval has been updated.');
    }
  } catch (error) {
    showError(error.message);
  } finally {
    if (btn.isConnected) {
      btn.disabled = false;
      btn.innerHTML = old;
    }
  }
});
document.addEventListener('keydown', (e) => {
  if (!currentModal) return;
  if (e.key === 'Escape') {
    closeModal();
    return;
  }
  if (e.key === 'Tab') {
    const focusables = [
      ...document.querySelectorAll(
        '.modal button:not([disabled]),.modal input:not([type="hidden"]),.modal select,.modal textarea,.modal a[href]',
      ),
    ].filter((el) => el.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0],
      last = focusables.at(-1);
    if (
      e.shiftKey &&
      (document.activeElement === first || document.activeElement.id === 'dialog-title')
    ) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
});
areaOptions();
renderDonors();
renderPeek();
session().catch((e) => toast(e.message, true));
setInterval(() => {
  if (document.hidden) return;
  if (!currentModal) refresh();
  if (user?.role === 'seeker' && (!currentModal || currentModal === 'dashboard'))
    syncReplies().catch(() => {});
  else if (currentModal === 'dashboard' && dashTab === 'offers')
    get('dashboard')
      .then((r) => {
        if (currentModal === 'dashboard' && dashTab === 'offers') {
          dash = r;
          drawDashboard();
        }
      })
      .catch(() => {});
}, 60000);
