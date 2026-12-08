import { esc, icon, group, prettyDate, requestCard, emptyState } from './cards.mjs';
const metric = (n, label) =>
  `<div class="dash-metric"><strong>${esc(n)}</strong><span>${esc(label)}</span></div>`;
export function memberList(data, q = '') {
  return (
    data.members
      .filter((u) =>
        (u.name + ' ' + u.email + ' ' + u.role).toLowerCase().includes(q.toLowerCase()),
      )
      .map(
        (u) =>
          `<div class="item-row"><div><strong>${esc(u.name)} <span class="status-badge ${u.disabled ? 'closed' : ''}">${esc(u.role)}${u.disabled ? ' · suspended' : ''}</span></strong><p>${esc(u.email)}</p></div>${u.id !== data.user.id ? `<button class="small-btn" data-action="member" data-id="${Number(u.id)}" data-disabled="${!u.disabled}">${u.disabled ? 'Restore' : 'Suspend'}</button>` : ''}</div>`,
      )
      .join('') ||
    emptyState('No matching members', 'Try a different name, role, or email address.')
  );
}
function myRequests(data) {
  return (
    data.requests
      .map(
        (r) =>
          `<article class="dash-manager"><div class="request-top"><span class="urgency ${esc(r.urgency.toLowerCase())}"><i></i>${esc(r.urgency)}</span><span class="status-badge ${r.status === 'Fulfilled' ? 'closed' : ''}">${esc(r.status)}</span></div><h4 style="margin-top:8px">${group(r.bloodGroup)} · ${esc(r.hospital)}</h4><p>${Number(r.units)} unit${r.units > 1 ? 's' : ''} · ${esc(r.area)}, ${esc(r.district)} · Needed by ${prettyDate(r.neededBy)}</p><div class="inline-actions"><button class="small-btn" data-tab="offers">${icon('Bell')}${Number(r.offers)} donor ${r.offers === 1 ? 'reply' : 'replies'}</button>${r.status === 'Open' ? `<button class="small-btn" data-action="confirm-fulfill" data-id="${Number(r.id)}">${icon('CheckCheck')}Mark fulfilled</button>` : ''}</div></article>`,
      )
      .join('') ||
    emptyState(
      'No requests yet',
      'Post your first request so matching donors can find you.',
      'post',
      'Post a request',
    )
  );
}
function offerList(data) {
  return (
    data.offers
      .map(
        (o) =>
          `<article class="dash-manager"><div class="request-top"><h4>${data.user.role === 'donor' ? 'Your donation offer' : esc(o.name)}</h4><span class="status-badge ${o.status === 'Fulfilled' ? 'closed' : ''}">${esc(o.status)}</span></div><p>${group(o.bloodGroup)} · ${esc(o.hospital)}</p>${data.user.role === 'donor' ? '<p>Your contact details have been shared with this seeker.</p>' : `<div class="offer-contact">${o.phone ? `<a href="tel:${esc(o.phone)}">${icon('Phone')}${esc(o.phone)}</a>` : ''}<a href="mailto:${esc(o.email)}">${icon('Mail')}${esc(o.email)}</a></div>`}</article>`,
      )
      .join('') ||
    emptyState(
      data.user.role === 'donor' ? 'No offers sent yet' : 'No donor replies yet',
      data.user.role === 'donor'
        ? 'Open a matching request and choose “I Can Donate”.'
        : 'When an eligible donor offers help, their contact details will appear here.',
    )
  );
}
export function workspace(data, tab = 'overview') {
  const { user, profile, history, requests, offers, members } = data;
  let tabs, content;
  const donor = user.role === 'donor',
    admin = user.role === 'admin';
  if (donor) {
    tabs = [
      ['overview', 'Overview'],
      ['matching', 'Matching requests'],
      ['offers', `My offers (${offers.length})`],
    ];
    content =
      tab === 'offers'
        ? `<div class="dash-list">${offerList(data)}</div>`
        : tab === 'matching'
          ? `<div class="dash-list">${requests.map(requestCard).join('') || emptyState('No matching requests', 'New requests for your blood group will appear here.')}</div>`
          : `<div class="dash-summary">${metric(profile.bloodGroup, 'Blood group')}${metric(history.length, 'Donations recorded')}${metric(profile.cooldown ? `${profile.cooldown} days` : profile.isAvailable ? 'Available' : 'Paused', profile.cooldown ? 'Cooldown remaining' : 'Directory status')}</div><div class="notice ${profile.cooldown ? 'warm' : ''}">${icon(profile.cooldown ? 'Clock3' : 'ShieldCheck')}<span>${profile.cooldown ? `Your next eligible date is <strong>${prettyDate(new Date(Date.parse(profile.lastDonationDate) + 90 * 86400000).toISOString())}</strong>. Exactly <strong>${Number(profile.cooldown)} days</strong> remain in your 90-day interval.` : profile.isAvailable ? 'Your profile is available in the donor directory. A hospital will confirm your medical suitability before each donation.' : 'Your availability is paused. Turn it on to appear in the donor directory.'}</span></div><div class="availability-row"><div><strong>Willing to donate</strong><p>${profile.cooldown ? 'Your cooldown still applies when this is switched on.' : 'Let nearby seekers find your donor profile.'}</p></div><button class="switch ${profile.isAvailable ? 'on' : ''}" role="switch" aria-checked="${!!profile.isAvailable}" aria-label="Willing to donate" data-action="availability"></button></div><div class="modal-section-title">${icon('History')}Donation history<button class="small-btn" style="margin-left:auto" data-action="log-donation" ${profile.cooldown ? 'disabled title="Wait until the recovery period ends"' : ''}>${icon('Plus')}Log donation</button></div>${history.length ? history.map((h) => `<div class="item-row"><div><strong>${esc(h.hospital)}</strong><p>${prettyDate(h.donationDate)}</p></div>${icon('Heart', 'history-heart')}</div>`).join('') : emptyState('Your donation story starts here', 'Your completed donations will be recorded here.')}`;
  } else if (admin) {
    tabs = [
      ['overview', 'Requests'],
      ['members', `Members (${members.length})`],
      ['offers', 'Donor replies'],
    ];
    content =
      tab === 'members'
        ? `<input id="member-search" class="form-control dashboard-search" aria-label="Search members" placeholder="Search by name, role, or email"><div id="member-list">${memberList(data)}</div>`
        : tab === 'offers'
          ? `<div class="dash-list">${offerList(data)}</div>`
          : `<div class="dash-summary">${metric(members.length, 'Registered members')}${metric(requests.filter((r) => r.status === 'Open').length, 'Open requests')}${metric(offers.length, 'Donation offers')}</div><div class="dash-list">${myRequests(data)}</div>`;
  } else {
    tabs = [
      ['overview', 'My requests'],
      ['offers', `Donor replies (${offers.length})`],
    ];
    content =
      tab === 'offers'
        ? `<div class="notice" style="margin-bottom:13px">${icon('LockKeyhole')}These details are private. Contact volunteers only to coordinate their offered donation.</div><div class="dash-list">${offerList(data)}</div>`
        : `<div class="dash-summary">${metric(requests.filter((r) => r.status === 'Open').length, 'Open requests')}${metric(offers.length, 'Donor replies')}${metric(requests.filter((r) => r.status === 'Fulfilled').length, 'Fulfilled requests')}</div><div class="dash-list">${myRequests(data)}</div>`;
  }
  return `<div class="dashboard-welcome"><div><h3>Hello, ${esc(user.name.split(' ')[0])}.</h3><p>${admin ? 'Manage your community network.' : donor ? 'Thank you for being part of the network.' : 'Coordinate your requests and donor replies.'}</p></div>${user.role === 'seeker' ? `<button class="btn btn-primary" data-action="post">${icon('Plus')}New request</button>` : ''}</div><div class="dashboard-tabs" role="tablist">${tabs.map(([id, label]) => `<button role="tab" aria-selected="${id === tab}" data-tab="${id}" class="${id === tab ? 'selected' : ''}">${esc(label)}</button>`).join('')}</div><div role="tabpanel">${content}</div><div class="item-row" style="margin-top:18px;border-bottom:0"><span class="fine-print">${esc(user.email)}</span><button class="small-btn" data-action="logout">${icon('LogOut')}Log out</button></div>`;
}
