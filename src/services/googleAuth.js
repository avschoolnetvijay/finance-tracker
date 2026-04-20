import { gapi } from 'gapi-script';

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const API_KEY = import.meta.env.VITE_GOOGLE_API_KEY;
const SCOPES = 'https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive';

let tokenClient;
let savedAccessToken = null;

// Helper to ensure Sheets API is loaded
export const ensureSheetsLoaded = async () => {
  if (!gapi.client.sheets) {
    try {
      await gapi.client.load('sheets', 'v4');
      console.log('Sheets API loaded successfully');
    } catch (e) {
      console.error('Failed to load Sheets API:', e);
    }
  }
};

// Load GIS Script dynamically
const loadGisScript = () => {
  return new Promise((resolve) => {
    if (window.google?.accounts?.oauth2) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = resolve;
    document.body.appendChild(script);
  });
};

export const initGoogleClient = async () => {
  // 1. Initialize GAPI Client (for Sheets API calls)
  await new Promise((resolve) => gapi.load('client', resolve));

  // Build init config - only include apiKey if it exists
  const initConfig = {
    discoveryDocs: ['https://sheets.googleapis.com/$discovery/rest?version=v4'],
  };
  if (API_KEY) {
    initConfig.apiKey = API_KEY;
  }

  try {
    await gapi.client.init(initConfig);
  } catch (e) {
    console.warn('gapi.client.init partial failure, will load sheets API manually:', e);
  }

  // Ensure sheets API is loaded (fallback if discovery doc didn't load)
  if (!gapi.client.sheets) {
    try {
      await gapi.client.load('sheets', 'v4');
    } catch (e) {
      console.warn('Failed to load sheets API via gapi.client.load:', e);
    }
  }

  // 2. Initialize GIS (for Auth)
  await loadGisScript();

  return new Promise((resolve) => {
    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPES,
      callback: (resp) => {
        if (resp.error !== undefined) {
          throw resp;
        }
        savedAccessToken = resp.access_token;
        // Important: Tell gapi to use this token!
        gapi.client.setToken(resp);
      },
    });
    resolve();
  });
};

// With GIS, "signing in" just means requesting a token.
// There is no persistent "Auth Instance" state like auth2 had.
export const signIn = (callback) => {
  if (!tokenClient) return;

  // We hijack the callback to notify the UI
  const originalCallback = tokenClient.callback;
  tokenClient.callback = async (resp) => {
    // Run the original internal logic
    if (resp.error !== undefined) {
      throw resp;
    }
    savedAccessToken = resp.access_token;
    gapi.client.setToken(resp);

    // Setup 55-minute session warning timer
    // Token lasts exactly 3600 seconds (60 mins)
    setTimeout(() => {
        window.dispatchEvent(new Event('session_expiring'));
    }, 55 * 60 * 1000);

    // Now that we have a token, load the Sheets API
    await ensureSheetsLoaded();

    // Notify UI
    if (callback) callback(true);
    window.dispatchEvent(new Event('auth_change'));
  };

  // Trigger popup
  tokenClient.requestAccessToken({ prompt: 'consent' });
};

export const signOut = (callback) => {
  const token = gapi.client.getToken();
  if (token !== null) {
    google.accounts.oauth2.revoke(token.access_token, () => {
      gapi.client.setToken('');
      savedAccessToken = null;
      if (callback) callback(false);
      window.dispatchEvent(new Event('auth_change'));
    });
  }
};

// Minimal profile fetch manually since auth2 is gone
export const getUserProfile = () => {
  // We can't easily get the profile (Name/Email) with just an access token 
  // without another API call (People API). 
  // For now, we'll return a placeholder to verify connection.
  if (savedAccessToken) {
    return {
      getName: () => "Authenticated User",
      getEmail: () => "Google Account Linked"
    };
  }
  return null;
};

export const isSignedIn = () => {
  return !!savedAccessToken;
};
