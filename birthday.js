(() => {
  const form = document.querySelector('#birthday-form');
  const accessKey = 'personal-unlocked';

  // Pages that include this script without the form (personal.html) are locked until the entrance is passed.
  if (!form) {
    if (sessionStorage.getItem(accessKey) === 'yes') {
      document.documentElement.classList.remove('birthday-locked');
    } else {
      location.replace('/birthday.html');
    }
    return;
  }

  // shortcut: the answer is stored only as a salted PBKDF2 hash, so it is not readable in the source,
  // but a static site cannot keep a secret: 366 possible dates can be tried offline. Use a server for real privacy.
  const salt = '924ab495e3e1adb2f242431823f1a791';
  const iterations = 600000;
  const expected = '3e54c70620e379a32f3c906236d1b18e566e802aa7f7451f08f6de379b764b30';

  async function digest(answer) {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', encoder.encode(answer), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
      {name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations},
      key,
      256
    );
    return Array.from(new Uint8Array(bits), byte => byte.toString(16).padStart(2, '0')).join('');
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const { month, day } = form.elements;
    const button = form.querySelector('button');
    button.disabled = true;
    const answer = `${month.valueAsNumber}-${day.valueAsNumber}`;
    if (await digest(answer) !== expected) {
      location.replace('https://www.friv.com/');
      return;
    }
    sessionStorage.setItem(accessKey, 'yes');
    location.replace('/personal.html');
  });

  const audio = document.querySelector('#birthday-audio');
  const retry = new AbortController();

  function startSoundtrack() {
    audio.play().then(
      () => retry.abort(),
      error => {
        if (error.name !== 'NotAllowedError') retry.abort();
      }
    );
  }

  for (const event of ['click', 'keydown']) {
    document.addEventListener(event, startSoundtrack, {signal: retry.signal});
  }
  startSoundtrack();
})();
