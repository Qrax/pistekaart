// In de Android-app zit de hele kaart in de app zelf; die draait op dit vaste adres.
const hier = globalThis.location; // in node, bij de tests, is er geen adres
export const APP = hier?.hostname === 'appassets.androidplatform.net';
// Waar de actuele stand vandaan komt. De eerste die antwoordt wint; stand.json naast de site is de terugval.
export const STAND = ['https://raw.githubusercontent.com/Qrax/pistekaart/stand/stand.json', ...(APP ? [] : ['./stand.json'])];
// Hoeveel mensen er op de webcams staan, alleen getallen. Komt van bouw/webcams/stuur.sh; staat dat uit, dan is het bestand er niet en laat de kaart alleen de webcams zien.
export const DRUKTE = 'https://raw.githubusercontent.com/Qrax/pistekaart/drukte/drukte.json';
export const APK = 'https://github.com/Qrax/pistekaart/releases/latest/download/pistekaart.apk';
// Het adres dat in gedeelde links komt.
export const SITE = 'https://piste.koelman.dev/';
export const BASIS = APP || !hier ? SITE : hier.origin + hier.pathname;
// De groepsserver. Bij testen op je eigen machine is dat test/server_groep.mjs.
export const GROEP = hier?.hostname === '127.0.0.1' ? 'http://127.0.0.1:8932' : 'https://groep.koelman.dev';

// De Worker die een vraag aan Harry door Claude laat beantwoorden (server/hulp), zonder schuine streep erachter. Leeg = uit: niemand ziet er iets van en Harry antwoordt zelf.
// Vul je hem in, draai dan 07_inpakken.py: die zet het adres ook bij wat de pagina mag.
export const HULP = 'https://hulp.koelman.dev';

// Wachttijden delen met iedereen die de kaart heeft (rijdeel.js en de Worker, /rij en /rijen). Uit: er gaat niets heen en er komt niets op, er is geen schakelaar en de teksten zeggen er niets over.
// De drukte zelf blijft dan gewoon werken, met de verwachting, de webcams en wat je zelf zet. Pas aan als Quincy ja zegt.
export const RIJ_DELEN = false;

// Mag iedereen zelf een groep maken? Zelfde stand als MAKEN bij de groepsserver.
export const MAKEN = true;

// Inloggen met Google. Leeg = de knop is er niet. Zelfde waarde als GOOGLE_ID bij de groepsserver.
export const GOOGLE_ID = '';
export const GOOGLE_AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';
