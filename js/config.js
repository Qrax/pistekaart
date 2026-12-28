// In de Android-app zit de hele kaart in de app zelf; die draait op dit vaste adres.
export const APP = location.hostname === 'appassets.androidplatform.net';
// Waar de actuele stand vandaan komt. De eerste die antwoordt wint; stand.json naast de site is de terugval.
export const STAND = ['https://raw.githubusercontent.com/Qrax/pistekaart/stand/stand.json', ...(APP ? [] : ['./stand.json'])];
export const APK = 'https://github.com/Qrax/pistekaart/releases/latest/download/pistekaart.apk';
export const APKVERSIE = 'https://raw.githubusercontent.com/Qrax/pistekaart/main/apk.json';
// Het adres dat in gedeelde links komt.
export const SITE = 'https://piste.koelman.dev/';
export const BASIS = APP ? SITE : location.origin + location.pathname;
// De groepsserver. Bij testen op je eigen machine is dat test/server_groep.mjs.
export const GROEP = location.hostname === '127.0.0.1' ? 'http://127.0.0.1:8932' : 'https://groep.koelman.dev';

// Mag iedereen zelf een groep maken? Zelfde stand als MAKEN bij de groepsserver.
export const MAKEN = false;

// Inloggen met Google. Leeg = de knop is er niet. Zelfde waarde als GOOGLE_ID bij de groepsserver.
export const GOOGLE_ID = '';
export const GOOGLE_AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';
