// Dashboard (served by the desktop daemon): Google Identity Services button in a sheet.
import Constants from 'expo-constants';

const CLIENT_ID = Constants.expoConfig?.extra?.googleWebClientId;

const loadGis = () =>
  new Promise<any>((ok, fail) => {
    const g = (window as any).google;
    if (g?.accounts?.id) return ok(g);
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.onload = () => ok((window as any).google);
    s.onerror = () => fail(new Error("Couldn't load Google sign-in. Check the connection."));
    document.head.appendChild(s);
  });

/** Google ID token, or null if the user closed the sheet. */
export async function googleIdToken(): Promise<string | null> {
  // Google only accepts http://localhost, not 127.0.0.1.
  if (location.hostname === '127.0.0.1') {
    location.replace(location.href.replace('127.0.0.1', 'localhost'));
    return null;
  }
  const google = await loadGis();
  return new Promise((ok) => {
    const sheet = document.createElement('div');
    sheet.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.6)';
    const box = document.createElement('div');
    box.style.cssText = 'padding:24px;border-radius:16px;background:#131815';
    sheet.appendChild(box);
    const done = (token: string | null) => (sheet.remove(), ok(token));
    sheet.onclick = (e) => e.target === sheet && done(null);
    document.body.appendChild(sheet);
    google.accounts.id.initialize({ client_id: CLIENT_ID, callback: (r: { credential: string }) => done(r.credential) });
    google.accounts.id.renderButton(box, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with' });
  });
}
