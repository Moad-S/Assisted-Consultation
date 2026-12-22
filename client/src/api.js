import { auth } from "./auth";

// fetch() with the login token. If the server rejects the token, sign out and go
// to the login page instead of letting the caller render an error body as data.
export async function apiFetch(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: { ...options.headers, Authorization: `Bearer ${auth.token()}` },
  });
  if (res.status !== 401) return res;

  // Parallel requests can all be rejected; only the first one redirects
  const role = auth.role();
  if (role) {
    auth.clear();
    window.location.replace(role === "doctor" ? "/login/doctor" : "/login/patient");
  }
  return new Promise(() => {}); // the page is navigating away
}

async function readJson(res) {
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data;
}

export async function getJson(path) {
  return readJson(await apiFetch(path));
}

export async function postJson(path, body = {}) {
  return readJson(
    await apiFetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
  );
}

// Keep the account's language in step with the UI, because the summary and
// profile are written in it. Not fatal: the UI has already switched.
export async function saveLanguage(language) {
  auth.setLanguage(language);
  try {
    await fetch("/api/auth/language", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${auth.token()}`,
      },
      body: JSON.stringify({ language }),
    });
  } catch {
    // The next sign-in sends it again
  }
}
