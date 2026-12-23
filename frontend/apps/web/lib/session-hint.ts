const STORAGE_KEY = "signed_in";

export function saveSessionHint(signedIn: boolean): void {
  try {
    if (signedIn) localStorage.setItem(STORAGE_KEY, "true");
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // localStorage unavailable, e.g. private browsing.
  }
}

// Runs in <head>, so the first paint already has the right frame for someone who was signed in.
export const sessionHintScript = `(function(){try{if(localStorage.getItem("${STORAGE_KEY}")==="true")document.documentElement.dataset.signedIn="";}catch(e){}})();`;
