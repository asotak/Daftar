import { GoogleSignIn } from '@capawesome/capacitor-google-sign-in';

// Bundled only into the isolated Android web assets. The web/PWA build does
// not load this bridge and continues to use Google Identity Services.
window.DaftarNativeGoogleSignIn = GoogleSignIn;
