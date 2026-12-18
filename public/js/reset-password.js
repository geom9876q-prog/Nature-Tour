
const API_BASE_URL = 'https://nature-tour-api.onrender.com';

const form = document.querySelector('#resetForm');
const message = document.querySelector('#resetMessage');
const token = location.hash.slice(1);

const resetEndpoint = `${API_BASE_URL}/api/v1/users/resetPassword`;

history.replaceState(null, '', location.pathname);

if (!token) {
  form.classList.add('hidden');
  message.textContent =
    'This reset link is invalid or has expired. Request a new one from the sign-in screen.';
}

form.onsubmit = async event => {
  event.preventDefault();

  if (!token) return;

  const values = Object.fromEntries(new FormData(form));

  if (values.password !== values.passwordConfirm) {
    message.textContent = 'The passwords do not match.';
    return;
  }

  message.textContent = '';

  try {
    const response = await fetch(
      `${resetEndpoint}/${encodeURIComponent(token)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(values)
      }
    );

    let data;

    try {
      data = await response.json();
    } catch {
      throw new Error('The server returned an invalid response.');
    }

    if (!response.ok) {
      throw new Error(data.message || 'Unable to reset the password.');
    }

    location.replace('/?passwordReset=success');

  } catch (error) {
    message.textContent = error.message;
  }
};
