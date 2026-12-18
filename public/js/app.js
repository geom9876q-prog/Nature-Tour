const API_BASE_URL = 'https://nature-tour-api.onrender.com';


const $ = selector => document.querySelector(selector);

const state = {
  tours: [],
  user: null,
  token: localStorage.getItem('northstar_token'),
  mode: 'login',
  tourRequest: 0,
  adminTours: [],
  adminBookings: []
};

const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[character]);

const toast = message => {
  const element = $('#toast');
  element.textContent = message;
  element.classList.add('show');
  setTimeout(() => element.classList.remove('show'), 3500);
};

async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_BASE_URL}/api/v1${path}`, { ...options, headers });
  let data = {};
  if (response.status !== 204) {
    try {
      data = await response.json();
    } catch {
      if (response.ok) throw new Error('The server returned an invalid response.');
    }
  }
  if (!response.ok) {
    const error = new Error(data.message || `Request failed (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return data;
}

function passwordFlowURL(path) {
  const localHost = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const useLocalBackend = location.protocol === 'file:' || (localHost && location.port !== '5000');
  const backend = useLocalBackend ? 'http://localhost:5000' : '';
  return `${backend}/api/v1${path}`;
}

async function requestPasswordReset(email) {
  const response = await fetch(passwordFlowURL('/users/forgotPassword'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email })
  });
  let data = {};
  try {
    data = await response.json();
  } catch {
    if (response.ok) throw new Error('The server returned an invalid response.');
  }
  if (!response.ok) throw new Error(data.message || `Request failed (${response.status}).`);
  return data;
}

const imageURL = image => {
  if (!image) return '';
  if (/^https?:\/\//i.test(image)) return image;
  return `/image/tours/${encodeURIComponent(image)}`;
};

const userImageURL = image => {
  if (!image) return '/image/users/default.jpg';
  if (/^https?:\/\//i.test(image)) return image;
  return `/image/users/${encodeURIComponent(image)}`;
};

const money = amount => new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0
}).format(amount);

function renderTours() {
  const search = $('#tourSearch').value.trim().toLowerCase();
  const tours = state.tours.filter(tour =>
    `${tour.name} ${tour.summary || ''}`.toLowerCase().includes(search)
  );
  $('#tourGrid').innerHTML = tours.map(tour => `
    <article class="tour-card" data-id="${escapeHTML(tour._id)}">
      <div class="tour-image" style="background-image:url('${imageURL(tour.imageCover)}')"></div>
      <div class="tour-copy">
        <p class="tour-meta">${escapeHTML(tour.difficulty)} · ${escapeHTML(tour.duration)} days</p>
        <h3>${escapeHTML(tour.name)}</h3>
        <p>${escapeHTML(tour.summary || '')}</p>
        <div class="tour-foot"><b>${money(tour.price)}</b><span>★ ${escapeHTML(tour.ratingsAverage ?? 'New')}</span></div>
      </div>
    </article>
  `).join('') || '<p>No journeys match these filters.</p>';

  document.querySelectorAll('.tour-card').forEach(card => {
    card.onclick = () => {
      location.href = `/tour.html?id=${encodeURIComponent(card.dataset.id)}`;
    };
  });
}

async function loadTours() {
  const request = ++state.tourRequest;
  const params = new URLSearchParams();
  const sort = $('#sortFilter').value;
  const difficulty = $('#difficultyFilter').value;
  const filters = [
    ['priceMin', 'price[gte]'],
    ['priceMax', 'price[lte]'],
    ['durationMin', 'duration[gte]'],
    ['durationMax', 'duration[lte]'],
    ['ratingMin', 'ratingsAverage[gte]'],
    ['reviewsMin', 'ratingsQuantity[gte]'],
    ['groupSizeMin', 'maxGroupSize[gte]'],
    ['groupSizeMax', 'maxGroupSize[lte]']
  ];

  if (sort) params.set('sort', sort);
  if (difficulty) params.set('difficulty', difficulty);
  filters.forEach(([inputId, queryKey]) => {
    const value = $(`#${inputId}`).value;
    if (value !== '') params.set(queryKey, value);
  });

  $('#tourGrid').textContent = 'Loading journeys…';
  try {
    const query = params.toString();
    const response = await api(`/tours${query ? `?${query}` : ''}`);
    if (request !== state.tourRequest) return;
    state.tours = response.data.data;
    renderTours();
    return true;
  } catch (error) {
    if (request !== state.tourRequest) return;
    $('#tourGrid').innerHTML = `<p role="alert">${escapeHTML(error.message)} <button class="outline" id="retryTours">Try again</button></p>`;
    $('#retryTours').onclick = loadTours;
    return false;
  }
}

function avatar(user) {
  return user && user.photo
    ? `<img class="nav-avatar" src="${escapeHTML(userImageURL(user.photo))}" alt="">`
    : '';
}

function updateNavigation() {
  if (!state.user) return;
  $('#authButton').innerHTML = `${avatar(state.user)}${escapeHTML(state.user.name.split(' ')[0])}`;
}

function openAuth() {
  $('#authDialog').showModal();
}

async function me() {
  if (!state.token) return;
  try {
    state.user = (await api('/users/me')).data.data;
    updateNavigation();
    await account();
  } catch (error) {
    if (error.status === 401) {
      state.token = null;
      state.user = null;
      localStorage.removeItem('northstar_token');
    }
    toast(error.message);
  }
}

function bookingMarkup(booking) {
  const status = escapeHTML(booking.paymentStatus || 'unknown');
  const cancel = booking.paymentStatus === 'pending'
    ? ` <button class="outline cancel" data-id="${escapeHTML(booking._id)}">Cancel booking</button>`
    : '';
  return `<div class="review"><b>${escapeHTML(booking.tour?.name || 'Tour')}</b><br>Status: <strong>${status}</strong>${cancel}</div>`;
}

function reviewMarkup(review) {
  return `<div class="review"><b>${escapeHTML(review.tour?.name || 'Tour')}</b> · ★ ${escapeHTML(review.rating)}<br>${escapeHTML(review.review)}<br><button class="outline delete-review" data-id="${escapeHTML(review._id)}">Delete</button></div>`;
}

async function account() {
  if (!state.user) return;
  $('#account').classList.remove('hidden');
  $('#accountContent').innerHTML = `
    <div class="account-grid">
      <section class="facts">
        <h3>Your profile</h3>
        <img class="profile-avatar" src="${escapeHTML(userImageURL(state.user.photo))}" alt="${escapeHTML(state.user.name)}">
        <form id="profileForm">
          <label>Name<input name="name" value="${escapeHTML(state.user.name || '')}" required></label>
          <label>Email<input name="email" type="email" value="${escapeHTML(state.user.email || '')}" required></label>
          <label>Profile photo<input name="photo" type="file" accept="image/*"></label>
          <button class="button">Save profile <span>→</span></button>
        </form>
        <hr>
        <form id="passwordForm">
          <h3>Change password</h3>
          <label>Current password<input name="passwordCurrent" type="password" required></label>
          <label>New password<input name="password" type="password" minlength="8" required></label>
          <label>Confirm password<input name="passwordConfirm" type="password" minlength="8" required></label>
          <button class="outline">Update password</button>
        </form>
      </section>
      <section>
        <h3>Your bookings</h3><div id="bookingList">Loading…</div>
        <h3>Your reviews</h3><div id="myReviews">Loading…</div>
      </section>
    </div>
    ${state.user.role === 'admin' ? `
      <section class="admin-dashboard" id="adminDashboard">
        <p class="eyebrow">Admin tools</p>
        <h3>Tour management</h3>
        <div id="adminDashboardMessage" role="status">Loading tours and bookings…</div>
        <h4>Bookings by tour</h4>
        <div id="adminTourSummary"></div>
        <label>View bookings for
          <select id="adminTourSelect"><option value="">Select a tour</option></select>
        </label>
        <div id="adminBookingCount"></div>
        <div id="adminBookingList"></div>
        <hr>
        <h4>Upload tour images</h4>
        <form id="tourImageForm">
          <label>Tour
            <select id="uploadTourSelect" required><option value="">Select a tour</option></select>
          </label>
          <label>Cover image<input type="file" name="imageCover" accept="image/*"></label>
          <label>Additional images (up to 3)<input type="file" name="images" accept="image/*" multiple></label>
          <progress id="tourUploadProgress" max="100" value="0" hidden></progress>
          <button class="button" type="submit">Upload images <span>→</span></button>
          <p id="tourUploadMessage" class="form-message" role="status"></p>
        </form>
      </section>
    ` : ''}`;

  $('#profileForm').onsubmit = saveProfile;
  $('#passwordForm').onsubmit = updatePassword;
  if (state.user.role === 'admin') {
    loadAdminDashboard().catch(error => {
      $('#adminDashboardMessage').textContent = error.message;
    });
  }

  try {
    const bookings = (await api('/bookings/my-bookings')).data.data;
    $('#bookingList').innerHTML = bookings.map(bookingMarkup).join('') || '<p>No bookings yet.</p>';
    document.querySelectorAll('.cancel').forEach(button => {
      button.onclick = () => cancelBooking(button.dataset.id);
    });
  } catch (error) {
    $('#bookingList').innerHTML = `<p role="alert">${escapeHTML(error.message)}</p>`;
  }

  try {
    const reviews = (await api('/reviews/my-reviews')).data.data;
    $('#myReviews').innerHTML = reviews.map(reviewMarkup).join('') || '<p>No reviews yet.</p>';
    document.querySelectorAll('.delete-review').forEach(button => {
      button.onclick = () => deleteReview(button.dataset.id);
    });
  } catch (error) {
    $('#myReviews').innerHTML = `<p role="alert">${escapeHTML(error.message)}</p>`;
  }
}

async function fetchAllPages(path) {
  const records = [];
  const pageSize = 100;
  let page = 1;
  while (true) {
    const response = await api(`${path}?page=${page}&limit=${pageSize}`);
    const pageRecords = response.data.data;
    if (!Array.isArray(pageRecords)) throw new Error(`The server returned an invalid ${path} list.`);
    records.push(...pageRecords);
    if (pageRecords.length < pageSize) return records;
    page += 1;
  }
}

function formatBookingAmount(booking) {
  const amount = booking.paid ? Number(booking.price || 0) : 0;
  const currency = booking.currency || 'INR';
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(amount);
  } catch {
    return `${escapeHTML(currency)} ${amount.toFixed(2)}`;
  }
}

function renderAdminDashboard() {
  const bookingCounts = new Map();
  state.adminBookings.forEach(booking => {
    const tourId = booking.tour?._id;
    if (tourId) bookingCounts.set(String(tourId), (bookingCounts.get(String(tourId)) || 0) + 1);
  });

  $('#adminTourSummary').innerHTML = state.adminTours.length
    ? `<div class="admin-table-wrap"><table class="admin-table">
        <thead><tr><th>Tour</th><th>Total bookings</th></tr></thead>
        <tbody>${state.adminTours.map(tour => `
          <tr><td>${escapeHTML(tour.name)}</td><td>${bookingCounts.get(String(tour._id)) || 0}</td></tr>
        `).join('')}</tbody>
      </table></div>`
    : '<p>No tours found.</p>';

  const priorTour = $('#adminTourSelect').value;
  const priorUploadTour = $('#uploadTourSelect').value;
  const options = `<option value="">Select a tour</option>${state.adminTours.map(tour =>
    `<option value="${escapeHTML(tour._id)}">${escapeHTML(tour.name)}</option>`
  ).join('')}`;
  $('#adminTourSelect').innerHTML = options;
  $('#uploadTourSelect').innerHTML = options;
  if (state.adminTours.some(tour => String(tour._id) === priorTour)) {
    $('#adminTourSelect').value = priorTour;
  }
  if (state.adminTours.some(tour => String(tour._id) === priorUploadTour)) {
    $('#uploadTourSelect').value = priorUploadTour;
  }
  $('#adminTourSelect').onchange = renderSelectedTourBookings;
  $('#tourImageForm').onsubmit = uploadTourImages;
  renderSelectedTourBookings();
}

function renderSelectedTourBookings() {
  const tourId = $('#adminTourSelect').value;
  const tour = state.adminTours.find(item => String(item._id) === tourId);
  if (!tour) {
    $('#adminBookingCount').textContent = '';
    $('#adminBookingList').innerHTML = '<p>Select a tour to view its bookings.</p>';
    return;
  }

  const bookings = state.adminBookings.filter(booking => String(booking.tour?._id) === tourId);
  $('#adminBookingCount').textContent = `Total bookings for ${tour.name}: ${bookings.length}`;
  $('#adminBookingList').innerHTML = bookings.length
    ? `<div class="admin-table-wrap"><table class="admin-table">
        <thead><tr><th>User</th><th>Email</th><th>Tour</th><th>Booking date</th><th>Status</th><th>Amount paid</th></tr></thead>
        <tbody>${bookings.map(booking => {
          const date = new Date(booking.createdAt);
          const bookingDate = Number.isNaN(date.getTime()) ? 'Unknown' : date.toLocaleString();
          return `<tr>
            <td>${escapeHTML(booking.user?.name || 'Unknown user')}</td>
            <td>${escapeHTML(booking.user?.email || 'Unavailable')}</td>
            <td>${escapeHTML(booking.tour?.name || tour.name)}</td>
            <td>${escapeHTML(bookingDate)}</td>
            <td>${escapeHTML(booking.paymentStatus || 'unknown')}</td>
            <td>${formatBookingAmount(booking)}</td>
          </tr>`;
        }).join('')}</tbody>
      </table></div>`
    : '<p>No bookings for this tour.</p>';
}

async function loadAdminDashboard() {
  $('#adminDashboardMessage').textContent = 'Loading tours and bookings…';
  const [tours, bookings] = await Promise.all([
    fetchAllPages('/tours'),
    fetchAllPages('/bookings')
  ]);
  state.adminTours = tours;
  state.adminBookings = bookings;
  renderAdminDashboard();
  $('#adminDashboardMessage').textContent = `${tours.length} tours and ${bookings.length} bookings loaded.`;
}

async function uploadTourImages(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const tourId = $('#uploadTourSelect').value;
  const cover = form.elements.imageCover.files[0];
  const additionalImages = [...form.elements.images.files];
  const message = $('#tourUploadMessage');
  const progress = $('#tourUploadProgress');
  const submitButton = form.querySelector('button[type="submit"]');

  if (!tourId || (!cover && additionalImages.length === 0)) {
    message.textContent = 'Select a tour and at least one image.';
    return;
  }
  if (additionalImages.length > 3) {
    message.textContent = 'Choose no more than 3 additional images.';
    return;
  }

  const formData = new FormData();
  if (cover) formData.append('imageCover', cover);
  additionalImages.forEach(file => formData.append('images', file));
  message.textContent = 'Uploading images…';
  progress.hidden = false;
  progress.value = 0;
  submitButton.disabled = true;

  const request = new XMLHttpRequest();
  request.open('PATCH', `/api/v1/tours/${encodeURIComponent(tourId)}`);
  request.setRequestHeader('Authorization', `Bearer ${state.token}`);
  request.upload.onprogress = uploadEvent => {
    if (uploadEvent.lengthComputable) {
      progress.value = Math.round(uploadEvent.loaded / uploadEvent.total * 100);
    }
  };
  request.onerror = () => {
    message.textContent = 'The image upload could not reach the server.';
    submitButton.disabled = false;
  };
  request.onload = async () => {
    let response;
    try {
      response = JSON.parse(request.responseText);
    } catch {
      message.textContent = 'The server returned an invalid response to the upload.';
      submitButton.disabled = false;
      return;
    }
    if (request.status < 200 || request.status >= 300) {
      message.textContent = response.message || `Image upload failed (${request.status}).`;
      submitButton.disabled = false;
      return;
    }

    try {
      const [tourListRefreshed] = await Promise.all([loadTours(), loadAdminDashboard()]);
      if (!tourListRefreshed) throw new Error('Tour listing could not be refreshed.');
      form.reset();
      progress.value = 100;
      message.textContent = 'Images uploaded and tour data refreshed.';
    } catch (error) {
      message.textContent = `Images uploaded, but refreshing tour data failed: ${error.message}`;
    } finally {
      submitButton.disabled = false;
    }
  };
  request.send(formData);
}

async function saveProfile(event) {
  event.preventDefault();
  try {
    const formData = new FormData(event.currentTarget);
    if (!formData.get('photo').name) formData.delete('photo');
    const response = await api('/users/updateMe', { method: 'PATCH', body: formData });
    state.user = response.data.user;
    updateNavigation();
    await account();
    toast('Profile saved.');
  } catch (error) {
    toast(error.message);
  }
}

async function updatePassword(event) {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    const response = await api('/users/updateMyPassword', {
      method: 'PATCH',
      body: JSON.stringify(Object.fromEntries(new FormData(form)))
    });
    state.token = response.token;
    localStorage.setItem('northstar_token', response.token);
    toast('Password updated.');
    form.reset();
  } catch (error) {
    toast(error.message);
  }
}

async function deleteReview(id) {
  if (!confirm('Delete this review?')) return;
  try {
    await api(`/reviews/${encodeURIComponent(id)}`, { method: 'DELETE' });
    await account();
    toast('Review deleted.');
  } catch (error) {
    await account();
    toast(error.message);
  }
}

async function cancelBooking(id) {
  try {
    await api(`/bookings/my-bookings/${encodeURIComponent(id)}/cancel`, { method: 'PATCH' });
    await account();
    toast('Booking cancelled. No refund was initiated.');
  } catch (error) {
    await account();
    toast(error.message);
  }
}

async function bookTour(tour) {
  if (!state.user) return openAuth();
  try {
    const response = await api(`/bookings/create-order/${encodeURIComponent(tour._id)}`, { method: 'POST' });
    const { order, keyId } = response.data;
    if (!window.Razorpay) {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      await new Promise((resolve, reject) => {
        script.onload = resolve;
        script.onerror = () => reject(new Error('Unable to load the payment checkout.'));
        document.head.append(script);
      });
    }
    const checkout = new Razorpay({
      key: keyId,
      amount: order.amount,
      currency: order.currency,
      name: 'Northstar Escapes',
      description: tour.name,
      order_id: order.id,
      handler: async payment => {
        try {
          await api('/bookings/verify-payment', { method: 'POST', body: JSON.stringify(payment) });
          toast('Payment verified. Your journey is confirmed.');
          await account();
        } catch (error) {
          toast(error.message);
        }
      }
    });
    checkout.on('payment.failed', async event => {
      try {
        await api('/bookings/payment-failed', {
          method: 'POST',
          body: JSON.stringify({ orderId: order.id })
        });
        toast(event.error?.description || 'Payment failed.');
      } catch (error) {
        toast(error.message);
      }
    });
    checkout.open();
  } catch (error) {
    toast(error.message);
  }
}

$('#tourSearch').oninput = renderTours;
['sortFilter', 'difficultyFilter', 'priceMin', 'priceMax', 'durationMin', 'durationMax', 'ratingMin', 'reviewsMin', 'groupSizeMin', 'groupSizeMax']
  .forEach(id => {
    $(`#${id}`).addEventListener('change', loadTours);
  });
$('#clearFilters').onclick = () => {
  ['sortFilter', 'difficultyFilter', 'priceMin', 'priceMax', 'durationMin', 'durationMax', 'ratingMin', 'reviewsMin', 'groupSizeMin', 'groupSizeMax']
    .forEach(id => { $(`#${id}`).value = ''; });
  $('#tourSearch').value = '';
  loadTours();
};

$('#authButton').onclick = openAuth;
$('#logoutButton').onclick = () => {
  localStorage.removeItem('northstar_token');
  location.reload();
};
$('.dialog-close').onclick = () => $('#authDialog').close();
document.querySelectorAll('.auth-tabs button').forEach(button => {
  button.onclick = () => {
    state.mode = button.dataset.tab;
    document.querySelectorAll('.auth-tabs button').forEach(tab => {
      tab.classList.toggle('active', tab === button);
    });
    const signup = state.mode === 'signup';
    $('#nameLabel').classList.toggle('hidden', !signup);
    $('#confirmLabel').classList.toggle('hidden', !signup);
    $('#authForm [name=name]').required = signup;
    $('#authForm [name=passwordConfirm]').required = signup;
    $('#forgotLink').classList.toggle('hidden', signup);
    $('#authError').textContent = '';
  };
});

$('#forgotLink').onclick = event => {
  event.preventDefault();
  $('#authForm').classList.add('hidden');
  $('.auth-tabs').classList.add('hidden');
  $('#forgotPasswordForm').classList.remove('hidden');
  $('#forgotMessage').textContent = '';
  $('#forgotEmail').value = $('#authForm [name=email]').value;
};
$('#backToLogin').onclick = () => {
  $('#forgotPasswordForm').classList.add('hidden');
  $('#authForm').classList.remove('hidden');
  $('.auth-tabs').classList.remove('hidden');
};
$('#forgotPasswordForm').onsubmit = async event => {
  event.preventDefault();
  const message = $('#forgotMessage');
  message.textContent = '';
  try {
    const result = await requestPasswordReset($('#forgotEmail').value);
    message.textContent = result.message || 'Password reset email sent.';
  } catch (error) {
    message.textContent = error.message;
  }
};

$('#authForm').onsubmit = async event => {
  event.preventDefault();
  const payload = Object.fromEntries(new FormData(event.currentTarget));
  try {
    const response = await api(state.mode === 'login' ? '/users/login' : '/users/signup', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    state.token = response.token;
    localStorage.setItem('northstar_token', response.token);
    state.user = (await api('/users/me')).data.data;
    updateNavigation();
    await account();
    $('#authDialog').close();
    toast('You are signed in.');
  } catch (error) {
    $('#authError').textContent = error.message;
  }
};

loadTours();
me();

const currentURL = new URL(location.href);
if (currentURL.searchParams.get('passwordReset') === 'success') {
  currentURL.searchParams.delete('passwordReset');
  history.replaceState(null, '', `${currentURL.pathname}${currentURL.search}${currentURL.hash}`);
  openAuth();
  toast('Your password has been reset. Please sign in.');
}
