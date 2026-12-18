
const API_BASE_URL = 'https://nature-tour-api.onrender.com';

const $ = selector => document.querySelector(selector);
const token = localStorage.getItem('northstar_token');
let user = null;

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
  setTimeout(() => element.classList.remove('show'), 3000);
};

async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };

  if (token) headers.Authorization = `Bearer ${token}`;

  if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_BASE_URL}/api/v1${path}`, {
    ...options,
    headers
  });

  let data = {};

  if (response.status !== 204) {
    try {
      data = await response.json();
    } catch {
      if (response.ok) throw new Error('The server returned an invalid response.');
    }
  }

  if (!response.ok) {
    throw new Error(data.message || `Request failed (${response.status}).`);
  }

  return data;
}

function passwordFlowURL(path) {
  return `${API_BASE_URL}/api/v1${path}`;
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

  if (!response.ok) {
    throw new Error(data.message || `Request failed (${response.status}).`);
  }

  return data;
}

const money = amount => new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0
}).format(amount);

const imageURL = filename => {
  if (!filename) return '';
  if (/^https?:\/\//i.test(filename)) return filename;
  return `/image/tours/${encodeURIComponent(filename)}`;
};

const userImageURL = filename => {
  if (!filename) return '/image/users/default.jpg';
  if (/^https?:\/\//i.test(filename)) return filename;
  return `/image/users/${encodeURIComponent(filename)}`;
};

function reviewMarkup(review) {
  const ownerId = review.user?._id || review.user;
  const canDelete = user && (
    user.role === 'admin' ||
    String(ownerId) === String(user._id)
  );

  return `<div class="review">
    <b>${escapeHTML(review.user?.name || 'Traveller')}</b> · ★ ${escapeHTML(review.rating)}
    <br>${escapeHTML(review.review)}
    ${canDelete ? `<br><button class="outline delete-review" data-id="${escapeHTML(review._id)}">Delete</button>` : ''}
  </div>`;
}

async function showTour(id) {
  $('#tourPage').innerHTML = '<p>Loading journey…</p>';

  try {
    const tour = (await api(`/tours/${encodeURIComponent(id)}`)).data.data;
    const gallery = [tour.imageCover, ...(tour.images || [])].filter(Boolean);

    $('#tourPage').innerHTML = `
      <div class="detail-hero">
        <div class="detail-photo" style="background-image:url('${imageURL(tour.imageCover)}')"></div>
        <div class="detail-copy">
          <p class="eyebrow">${escapeHTML(tour.difficulty)} · ${escapeHTML(tour.duration)} days</p>
          <h2>${escapeHTML(tour.name)}</h2>
          <p>${escapeHTML(tour.summary || '')}</p>
          <button id="book" class="button">Book this journey <span>→</span></button>
        </div>
      </div>

      ${gallery.length > 1 ? `
        <div class="tour-gallery">
          ${gallery.slice(1).map(filename => `
            <img src="${imageURL(filename)}" alt="${escapeHTML(tour.name)}">
          `).join('')}
        </div>
      ` : ''}

      <div class="detail-grid">
        <div>
          <h2>About this journey</h2>
          <p>${escapeHTML(tour.description || '').replace(/\n/g, '<br>')}</p>

          <h3>Locations</h3>
          ${(tour.locations || []).map(location => `
            <p>${location.day ? `Day ${escapeHTML(location.day)}: ` : ''}
            ${escapeHTML(location.description || location.address || '')}</p>
          `).join('') || '<p>Location details are not available.</p>'}

          <h3>Traveller notes</h3>
          <div id="reviews">
            ${(tour.reviews || []).map(reviewMarkup).join('') || '<p>No reviews yet.</p>'}
          </div>

          ${user ? `
            <form id="reviewForm">
              <label>Your rating
                <select name="rating">
                  <option value="5">5 — Excellent</option>
                  <option value="4">4 — Great</option>
                  <option value="3">3 — Good</option>
                  <option value="2">2 — Fair</option>
                  <option value="1">1 — Poor</option>
                </select>
              </label>

              <label>Share your experience
                <textarea name="review" required></textarea>
              </label>

              <button class="button">Post review <span>→</span></button>
            </form>
          ` : ''}
        </div>

        <aside class="facts">
          <p class="eyebrow">At a glance</p>
          <div><b>${money(tour.price)}</b><br>per traveller</div>
          <div>${escapeHTML(tour.duration)} days · ${escapeHTML(tour.difficulty)}</div>
          <div>${escapeHTML(tour.maxGroupSize)} people maximum</div>
          <div>★ ${escapeHTML(tour.ratingsAverage)} from ${escapeHTML(tour.ratingsQuantity)} ratings</div>
          <div>${(tour.locations || []).length} planned stops</div>
        </aside>
      </div>
    `;

    $('#book').onclick = () => bookTour(tour);

    const form = $('#reviewForm');

    if (form) {
      form.onsubmit = async event => {
        event.preventDefault();

        try {
          await api(`/tours/${encodeURIComponent(tour._id)}/reviews`, {
            method: 'POST',
            body: JSON.stringify(Object.fromEntries(new FormData(form)))
          });

          await showTour(tour._id);
          toast('Review posted.');
        } catch (error) {
          toast(error.message);
        }
      };
    }

    document.querySelectorAll('.delete-review').forEach(button => {
      button.onclick = () => deleteReview(button.dataset.id, tour._id);
    });

  } catch (error) {
    $('#tourPage').innerHTML = `<p role="alert">${escapeHTML(error.message)}</p>`;
  }
}

async function deleteReview(reviewId, tourId) {
  if (!confirm('Delete this review?')) return;

  try {
    await api(`/reviews/${encodeURIComponent(reviewId)}`, {
      method: 'DELETE'
    });

    await showTour(tourId);
    toast('Review deleted.');

  } catch (error) {
    await showTour(tourId);
    toast(error.message);
  }
}

async function bookTour(tour) {
  if (!user) {
    $('#authDialog').showModal();
    return;
  }

  try {
    const response = await api(
      `/bookings/create-order/${encodeURIComponent(tour._id)}`,
      { method: 'POST' }
    );

    const { order, keyId } = response.data;

    if (!window.Razorpay) {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';

      await new Promise((resolve, reject) => {
        script.onload = resolve;
        script.onerror = () => reject(
          new Error('Unable to load the payment checkout.')
        );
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
          await api('/bookings/verify-payment', {
            method: 'POST',
            body: JSON.stringify(payment)
          });

          toast('Payment verified. Your journey is confirmed.');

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

$('#authButton').onclick = () => $('#authDialog').showModal();

$('.dialog-close').onclick = () => $('#authDialog').close();

$('#forgotLink').onclick = event => {
  event.preventDefault();

  $('#authForm').classList.add('hidden');
  $('#forgotPasswordForm').classList.remove('hidden');
  $('#forgotMessage').textContent = '';
  $('#forgotEmail').value = $('#authForm [name=email]').value;
};

$('#backToLogin').onclick = () => {
  $('#forgotPasswordForm').classList.add('hidden');
  $('#authForm').classList.remove('hidden');
};

$('#forgotPasswordForm').onsubmit = async event => {
  event.preventDefault();

  try {
    const response = await requestPasswordReset($('#forgotEmail').value);

    $('#forgotMessage').textContent =
      response.message || 'Password reset email sent.';

  } catch (error) {
    $('#forgotMessage').textContent = error.message;
  }
};

$('#authForm').onsubmit = async event => {
  event.preventDefault();

  try {
    const response = await api('/users/login', {
      method: 'POST',
      body: JSON.stringify(
        Object.fromEntries(new FormData(event.currentTarget))
      )
    });

    localStorage.setItem('northstar_token', response.token);
    location.reload();

  } catch (error) {
    $('#authError').textContent = error.message;
  }
};

async function init() {
  const tourId = new URLSearchParams(location.search).get('id');

  if (!tourId) {
    location.replace('/');
    return;
  }

  if (token) {
    try {
      user = (await api('/users/me')).data.data;

      $('#authButton').innerHTML = `
        ${user.photo
          ? `<img class="nav-avatar" src="${escapeHTML(userImageURL(user.photo))}" alt="">`
          : ''}
        ${escapeHTML(user.name.split(' ')[0])}
      `;

    } catch (error) {
      toast(error.message);
    }
  }

  await showTour(tourId);
}

init();
