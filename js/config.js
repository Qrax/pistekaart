// In de Android-app zit de hele kaart in de app zelf; die draait op dit vaste adres.
export const APP = location.hostname === 'appassets.androidplatform.net';
// Waar de actuele stand vandaan komt. De eerste die antwoordt wint; stand.json naast de site is de terugval.
export const STAND = ['https://raw.githubusercontent.com/Qrax/pistekaart/stand/stand.json', ...(APP ? [] : ['./stand.json'])];
export const APK = 'https://github.com/Qrax/pistekaart/releases/latest/download/pistekaart.apk';
export const APKVERSIE = 'https://raw.githubusercontent.com/Qrax/pistekaart/main/apk.json';
