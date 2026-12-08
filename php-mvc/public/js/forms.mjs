import { esc, icon } from './cards.mjs';
export const groups = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
export const today = (n = 0) =>
  new Date(Date.now() + 21600000 + n * 86400000).toISOString().slice(0, 10);
export const options = (items, chosen = '') =>
  items
    .map((item) => {
      const [v, t] = Array.isArray(item) ? item : [item, item];
      return `<option value="${esc(v)}" ${String(v) === String(chosen) ? 'selected' : ''}>${esc(t)}</option>`;
    })
    .join('');
const field = (name, label, control, full = false, hint = '') =>
  `<div class="form-field ${full ? 'full' : ''}"><label for="form-${esc(name)}">${esc(label)}</label>${control}${hint ? `<p class="field-hint">${esc(hint)}</p>` : ''}</div>`;
const input = (name, type, attrs = '', val = '') =>
  `<input class="form-control" id="form-${name}" name="${name}" type="${type}" ${attrs} value="${esc(val)}">`;
const select = (name, opts) =>
  `<div class="select-wrap"><select class="form-control" id="form-${name}" name="${name}" required>${opts}</select>${icon('ChevronDown', 'caret')}</div>`;
const err = '<div class="form-error" role="alert" tabindex="-1"></div>';
export function locationFields(ds, values = {}) {
  const chosen = ds.find((d) => String(d.id) === String(values.districtId));
  return (
    field(
      'districtId',
      'District',
      select(
        'districtId',
        options([['', 'Select district'], ...ds.map((d) => [d.id, d.name])], values.districtId),
      ),
    ) +
    field(
      'area',
      'Area',
      select(
        'area',
        options(
          [['', chosen ? 'Select area' : 'Choose district first'], ...(chosen?.areas || [])],
          values.area,
        ),
      ),
    )
  );
}
export function authForm(mode, role, ds, context = '', values = {}) {
  const signup = mode === 'register';
  const pass = `<div class="pass-wrap">${input('password', 'password', `required minlength="${signup ? 10 : 1}" maxlength="200" autocomplete="${signup ? 'new' : 'current'}-password" placeholder="${signup ? 'At least 10 characters' : 'Enter your password'}"`, values.password)}<button type="button" data-action="show-password" aria-label="Show password" class="icon-btn password-toggle">${icon('Eye')}</button></div>`;
  return `<p class="modal-intro">${esc(context || (signup ? 'A small step toward making a lifesaving connection.' : 'Welcome back. Log in to your community workspace.'))}</p>${signup ? `<div class="segmented" aria-label="Account type"><button type="button" class="${role === 'donor' ? 'selected' : ''}" data-action="auth-role" data-role="donor">${icon('HeartHandshake')}Blood donor</button><button type="button" class="${role === 'seeker' ? 'selected' : ''}" data-action="auth-role" data-role="seeker">${icon('Hospital')}Patient / hospital</button></div>` : ''}<form id="auth-form">${err}<input type="hidden" name="role" value="${esc(role)}">${signup ? `<div class="field-grid">${field('name', 'Full name', input('name', 'text', 'required minlength="2" maxlength="100" autocomplete="name" placeholder="Your full name"', values.name))}${field('phone', 'Mobile number', input('phone', 'tel', 'required maxlength="16" autocomplete="tel" placeholder="01XXXXXXXXX"', values.phone))}</div><div style="height:12px"></div>` : ''}${field('email', 'Email address', input('email', 'email', 'required maxlength="180" autocomplete="email" placeholder="you@example.com"', values.email))}${field('password', 'Password', pass)}${signup && role === 'donor' ? `<div class="form-divider">Donor profile</div><div class="field-grid">${field('bloodGroup', 'Blood group', select('bloodGroup', options([['', 'Select group'], ...groups], values.bloodGroup)))}${field('lastDonationDate', 'Last donation (optional)', input('lastDonationDate', 'date', `max="${today()}"`, values.lastDonationDate))}${locationFields(ds, values)}</div>` : ''}${signup ? `<label class="check-label"><input type="checkbox" name="consent" required ${values.consent ? 'checked' : ''}><span>${role === 'donor' ? 'I am 18 or older and agree to list my profile when eligible. My contact details are shared with seekers only when I offer to donate.' : 'I agree to post accurate requests and use donor contact details only to arrange a hospital-supervised donation.'}</span></label>` : ''}<button class="btn btn-primary form-submit" type="submit">${signup ? 'Create account' : 'Log in'}${icon('ArrowRight')}</button></form><p class="form-switch">${signup ? 'Already a member?' : 'New to HemoLink?'}<button data-action="auth-switch">${signup ? 'Log in' : 'Create an account'}</button></p>`;
}
export function requestForm(ds, values = {}) {
  return `<p class="modal-intro">Tell the community what is needed. Eligible donors with the same blood group can offer to help.</p><form id="request-form">${err}<div class="field-grid">${field('hospital', 'Hospital or donation centre', input('hospital', 'text', 'required minlength="3" maxlength="160" placeholder="e.g. Dhaka Medical College Hospital"'), true)}${field('bloodGroup', 'Blood group needed', select('bloodGroup', options([['', 'Select group'], ...groups], values.bloodGroup)))}${field('units', 'Units needed', input('units', 'number', 'required min="1" max="20"', '1'))}${locationFields(ds, values)}${field('urgency', 'Urgency', select('urgency', options(['Critical', 'Urgent', 'Normal'], 'Urgent')))}${field('neededBy', 'Needed by', input('neededBy', 'date', `required min="${today()}" max="${today(90)}"`, today()))}${field('notes', 'Additional details (optional)', '<textarea class="form-control" id="form-notes" name="notes" maxlength="1000" placeholder="Add a meeting point or coordination instructions. Do not include private medical information."></textarea>', true)}</div><button class="btn btn-primary form-submit" type="submit">${icon('CirclePlus')}Post blood request</button></form><p class="fine-print" style="margin-top:11px;font-size:10.5px">HemoLink is a coordination network, not an emergency service. For immediate care, contact your hospital.</p>`;
}
export function donationForm(last) {
  const min = last ? new Date(Date.parse(last) + 90 * 86400000).toISOString().slice(0, 10) : '';
  return `<p class="modal-intro">Record a completed donation. Your 90-day recovery interval starts from the donation date.</p><form id="donation-form">${err}${field('hospital', 'Hospital or donation centre', input('hospital', 'text', 'required minlength="3" maxlength="160" placeholder="Where did you donate?"'))}${field('donationDate', 'Donation date', input('donationDate', 'date', `required max="${today()}" ${min ? `min="${min}"` : ''}`, today()))}<div class="notice">${icon('ShieldCheck')}Only record a donation that has already been completed. Your profile will be hidden during the recovery interval.</div><button type="submit" class="btn btn-primary form-submit">${icon('Check')}Save donation</button></form>`;
}
