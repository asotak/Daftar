/* Google Identity Services token-flow boundary for Daftar.
 * Stores only the explicitly connected account identity; access tokens remain
 * in memory and must be reacquired by a user gesture after expiry/reload.
 */
(function (root) {
  'use strict';
  var DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
  var IDENTITY_SCOPE = 'openid email';
  var STORAGE_KEY = 'daftar-google-drive-account-v1';

  function create(options) {
    options = options || {};
    var clientId = String(options.clientId || '').trim();
    var gis = options.gis || function () { return root.google && root.google.accounts && root.google.accounts.oauth2; };
    var fetcher = options.fetch || root.fetch;
    var storage = options.storage || root.localStorage;
    var tokenClient = null;
    var tokenApi = null;
    var accessToken = null;
    var tokenExpiresAt = 0;
    var connectedAccount = null;
    var pending = null;
    var nativeGoogle = options.nativeGoogle || null;
    var nativeReady = null;

    function readAccount() {
      try {
        var raw = storage && storage.getItem(STORAGE_KEY);
        var value = raw && JSON.parse(raw);
        if (value && typeof value.sub === 'string' && value.sub && typeof value.email === 'string') return value;
      } catch (error) {}
      return null;
    }
    function writeAccount(value) {
      connectedAccount = value;
      try {
        if (storage) {
          if (value) storage.setItem(STORAGE_KEY, JSON.stringify(value));
          else storage.removeItem(STORAGE_KEY);
        }
      } catch (error) { throw new Error('account-storage-unavailable'); }
    }
    connectedAccount = readAccount();

    function isNativeAndroid() {
      try { return !!(root.Capacitor && root.Capacitor.isNativePlatform && root.Capacitor.isNativePlatform() && root.Capacitor.getPlatform && root.Capacitor.getPlatform() === 'android'); }
      catch (error) { return false; }
    }
    async function nativeSignIn() {
      if (!clientId) throw new Error('google-oauth-client-id-missing');
      var plugin = nativeGoogle || root.DaftarNativeGoogleSignIn;
      if (!plugin || typeof plugin.initialize !== 'function' || typeof plugin.signIn !== 'function') {
        throw new Error('google-native-sign-in-unavailable');
      }
      function nativeFailure(stage, error) {
        var details = {
          stage: stage,
          name: error && error.name ? String(error.name) : 'Error',
          code: error && (error.code || error.errorCode) ? String(error.code || error.errorCode) : '',
          message: error && error.message ? String(error.message) : String(error || 'unknown')
        };
        // Never log access tokens, account identifiers, or profile data.
        try { if (root.console && typeof root.console.error === 'function') root.console.error('[Daftar Google Sign-In diagnostic]', details); } catch (ignore) {}
        var diagnostic = 'google-native-' + stage + '-failed: ' + details.name +
          (details.code ? ' [' + details.code + ']' : '') + ': ' + details.message;
        var failure = new Error(diagnostic);
        failure.stage = stage;
        failure.nativeCode = details.code;
        throw failure;
      }
      if (!nativeReady) {
        nativeReady = Promise.resolve().then(function () {
          return plugin.initialize({ clientId: clientId, scopes: [DRIVE_SCOPE, 'openid', 'email'] });
        }).catch(function (error) {
          nativeReady = null;
          nativeFailure('initialize', error);
        });
      }
      try { await nativeReady; } catch (error) {
        if (error && error.stage === 'initialize') throw error;
        nativeFailure('initialize', error);
      }
      var response;
      try { response = await plugin.signIn(); }
      catch (error) { nativeFailure('sign-in', error); }
      if (!response || !response.accessToken) throw new Error('google-required-scope-not-granted');
      var result;
      try {
        result = await fetcher('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: 'Bearer ' + response.accessToken }
        });
      } catch (error) { throw new Error('google-account-identity-network-error'); }
      if (!result || !result.ok) throw new Error('google-account-identity-unavailable');
      var profile = await result.json();
      if (!profile || !profile.sub || !profile.email || profile.email_verified !== true) {
        throw new Error('google-account-identity-invalid');
      }
      var identity = { sub: String(profile.sub), email: String(profile.email) };
      if (response.userId && String(response.userId) !== identity.sub) throw new Error('google-account-identity-invalid');
      if (connectedAccount && connectedAccount.sub !== identity.sub) {
        accessToken = null; tokenExpiresAt = 0;
        throw new Error('google-account-mismatch-disconnect-first');
      }
      if (!connectedAccount) writeAccount(identity);
      accessToken = response.accessToken;
      tokenExpiresAt = Date.now() + 3600 * 1000;
      return { account: connectedAccount, expiresAt: tokenExpiresAt };
    }
    function ensureConfigured() {
      if (!clientId) throw new Error('google-oauth-client-id-missing');
      var api = typeof gis === 'function' ? gis() : gis;
      if (!api || typeof api.initTokenClient !== 'function') throw new Error('google-identity-services-unavailable');
      return api;
    }
    function requestToken(prompt) {
      var api = ensureConfigured();
      tokenApi = api;
      if (pending) throw new Error('google-auth-request-pending');
      return new Promise(function (resolve, reject) {
        pending = { resolve: resolve, reject: reject };
        try {
          if (!tokenClient) tokenClient = api.initTokenClient({
            client_id: clientId,
            scope: IDENTITY_SCOPE + ' ' + DRIVE_SCOPE,
            callback: handleToken,
            error_callback: function (error) {
              var p = pending; pending = null;
              if (p) p.reject(new Error(error && error.type || 'google-auth-failed'));
            }
          });
          tokenClient.requestAccessToken(prompt ? { prompt: prompt } : {});
        } catch (error) {
          var p = pending; pending = null;
          if (p) p.reject(error);
        }
      });
    }
    async function handleToken(response) {
      var p = pending; pending = null;
      if (!p) return;
      if (!response || response.error || !response.access_token) {
        p.reject(new Error(response && response.error || 'google-auth-failed'));
        return;
      }
      try {
        var granted = typeof response.scope === 'string' && response.scope.trim()
          ? response.scope.trim().split(/\s+/) : null;
        if (granted && [DRIVE_SCOPE, 'openid', 'email'].some(function (scope) { return granted.indexOf(scope) < 0; })) {
          throw new Error('google-required-scope-not-granted');
        }
        if (!granted && tokenApi && typeof tokenApi.hasGrantedAllScopes === 'function' &&
            !tokenApi.hasGrantedAllScopes(response, DRIVE_SCOPE, 'openid', 'email')) {
          throw new Error('google-required-scope-not-granted');
        }
        var result;
        try {
          result = await fetcher('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: { Authorization: 'Bearer ' + response.access_token }
          });
        } catch (networkError) {
          throw new Error('google-account-identity-network-error');
        }
        if (!result || !result.ok) throw new Error('google-account-identity-unavailable');
        var profile = await result.json();
        if (!profile || typeof profile.sub !== 'string' || !profile.sub ||
            typeof profile.email !== 'string' || !profile.email || profile.email_verified !== true) {
          throw new Error('google-account-identity-invalid');
        }
        var identity = { sub: profile.sub, email: profile.email };
        if (connectedAccount && connectedAccount.sub !== identity.sub) {
          accessToken = null; tokenExpiresAt = 0;
          throw new Error('google-account-mismatch-disconnect-first');
        }
        if (!connectedAccount) writeAccount(identity);
        accessToken = response.access_token;
        tokenExpiresAt = Date.now() + Math.max(0, Number(response.expires_in) || 0) * 1000;
        p.resolve({ account: connectedAccount, expiresAt: tokenExpiresAt });
      } catch (error) { p.reject(error); }
    }

    return {
      getAccount: function () { return connectedAccount && { sub: connectedAccount.sub, email: connectedAccount.email }; },
      isConnected: function () { return !!connectedAccount; },
      connect: async function () {
        if (connectedAccount) throw new Error('google-account-already-connected');
        return isNativeAndroid() ? nativeSignIn() : requestToken('consent select_account');
      },
      authorize: async function () {
        if (!connectedAccount) throw new Error('google-account-not-connected');
        if (accessToken && tokenExpiresAt > Date.now() + 30000) return { account: connectedAccount, expiresAt: tokenExpiresAt };
        return isNativeAndroid() ? nativeSignIn() : requestToken('select_account');
      },
      getAccessToken: function () {
        if (!accessToken || tokenExpiresAt <= Date.now()) throw new Error('google-token-expired-reauthorize');
        return accessToken;
      },
      disconnect: function () {
        var oldToken = accessToken;
        accessToken = null; tokenExpiresAt = 0; tokenClient = null; tokenApi = null;
        writeAccount(null);
        var nativePlugin = nativeGoogle || root.DaftarNativeGoogleSignIn;
        if (isNativeAndroid() && nativePlugin && typeof nativePlugin.signOut === 'function') {
          nativePlugin.signOut().catch(function () {});
          nativeReady = null;
        }
        var api = typeof gis === 'function' ? gis() : gis;
        if (!isNativeAndroid() && oldToken && api && typeof api.revoke === 'function') {
          api.revoke(oldToken, function () {});
        }
        return true;
      }
    };
  }

  var api = { DRIVE_SCOPE: DRIVE_SCOPE, IDENTITY_SCOPE: IDENTITY_SCOPE, STORAGE_KEY: STORAGE_KEY, create: create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DaftarGoogleDriveAuth = api;
})(typeof window !== 'undefined' ? window : globalThis);
