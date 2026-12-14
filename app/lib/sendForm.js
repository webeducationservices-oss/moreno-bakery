// One place every form on the site posts through.
// form-notify refuses any submission without a reCAPTCHA v3 token, so the
// token is fetched here and the reply is checked: the caller only shows the
// thank-you when the bakery really received the message.

export const RECAPTCHA_SITE_KEY = "6LeIqkYuAAAAANAFH0BYiZkXhgqcSBdSh52LzX3E";
const ENDPOINT = "https://myaieditor.com/api/form-notify";

let loading;
function loadRecaptcha() {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (window.grecaptcha && window.grecaptcha.execute) return Promise.resolve();
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = `https://www.google.com/recaptcha/api.js?render=${RECAPTCHA_SITE_KEY}`;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => {
        loading = undefined;
        reject(new Error("recaptcha failed to load"));
      };
      document.head.appendChild(s);
    });
  }
  return loading;
}

function getToken() {
  return loadRecaptcha().then(
    () =>
      new Promise((resolve, reject) => {
        window.grecaptcha.ready(() => {
          window.grecaptcha
            .execute(RECAPTCHA_SITE_KEY, { action: "submit" })
            .then(resolve, reject);
        });
      })
  );
}

// Call when a form first appears so the token is quick at submit time.
export function warmForm() {
  loadRecaptcha().catch(() => {});
}

// Returns true only when form-notify accepted the submission.
export async function sendForm(fields) {
  try {
    let token = "";
    try {
      token = await getToken();
    } catch {
      /* sent without a token; form-notify decides */
    }
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...fields, recaptcha_token: token }),
    });
    if (!res.ok) return false;
    const json = await res.json().catch(() => null);
    return !!(json && json.accepted !== false && json.success !== false);
  } catch {
    return false;
  }
}

export const SEND_FAILED_MESSAGE =
  "Sorry, we could not send your request. Please try again, or call us at 813.689.0320.";
