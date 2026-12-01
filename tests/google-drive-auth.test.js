'use strict';
const assert = require('node:assert/strict');
const Auth = require('../js/google-drive-auth');
const data = new Map();
const storage = { getItem: k => data.get(k) || null, setItem: (k,v) => data.set(k,v), removeItem: k => data.delete(k) };
let callback, promptSeen, revokeSeen;
const gis = { initTokenClient: config => { callback=config.callback; return { requestAccessToken: opts => { promptSeen=opts && opts.prompt; } }; },
  revoke: token => { revokeSeen=token; } };
let profileSub = 'google-sub-1';
const fetch = async () => ({ ok:true, json:async()=>({sub:profileSub,email:profileSub === 'google-sub-1' ? 'owner@example.com' : 'other@example.com',email_verified:true}) });
const auth = Auth.create({clientId:'test-client.apps.googleusercontent.com',gis,fetch,storage});
(async()=>{
  const connected = auth.connect();
  assert.equal(promptSeen,'consent select_account');
  await callback({access_token:'token-one',expires_in:3600,scope:'openid email '+Auth.DRIVE_SCOPE});
  assert.equal((await connected).account.email,'owner@example.com');
  assert.equal(auth.getAccessToken(),'token-one');

  const noScopeAuth = Auth.create({clientId:'test-client.apps.googleusercontent.com',gis,fetch,storage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}}});
  const noScopeConnect = noScopeAuth.connect();
  await callback({access_token:'token-no-scope',expires_in:3600});
  assert.equal((await noScopeConnect).account.email,'owner@example.com',
    'GIS may omit the scope echo when all requested scopes were granted');
  assert.equal(noScopeAuth.getAccessToken(),'token-no-scope');

  assert.equal(JSON.parse(data.get(Auth.STORAGE_KEY)).sub,'google-sub-1');
  const same = Auth.create({clientId:'test-client.apps.googleusercontent.com',gis,fetch,storage});
  assert.equal(same.getAccount().sub,'google-sub-1');
  profileSub = 'google-sub-2';
  const mismatch = same.authorize();
  assert.equal(promptSeen,'select_account','reauthorization must allow explicit account selection');
  await callback({access_token:'token-two',expires_in:3600,scope:'openid email '+Auth.DRIVE_SCOPE});
  await assert.rejects(mismatch,/google-account-mismatch-disconnect-first/);
  assert.throws(()=>same.getAccessToken(),/google-token-expired-reauthorize/);
  same.disconnect();
  assert.equal(data.has(Auth.STORAGE_KEY),false);
  assert.equal(revokeSeen,undefined); // access token is memory-only and reload lost it
  await assert.rejects(()=>Auth.create({clientId:'',gis}).connect(),/google-oauth-client-id-missing/);
  const networkAuth = Auth.create({clientId:'test-client.apps.googleusercontent.com',gis,fetch:async()=>{throw new Error('private network detail');},storage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}}});
  const networkConnect = networkAuth.connect();
  await callback({access_token:'token-network',expires_in:3600,scope:'openid email '+Auth.DRIVE_SCOPE});
  await assert.rejects(networkConnect,/google-account-identity-network-error/);
  const scopeAuth = Auth.create({clientId:'test-client.apps.googleusercontent.com',gis,fetch,storage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}}});
  const scopeConnect = scopeAuth.connect();
  await callback({access_token:'token-scope',expires_in:3600,scope:'openid email'});
  await assert.rejects(scopeConnect,/google-required-scope-not-granted/);
  // Native Capacitor path: the plugin supplies an Android access token and account identity.
  profileSub = 'google-sub-1';
  const previousCapacitor = global.Capacitor;
  global.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android' };
  let nativeInit, nativeSignInCount = 0, nativeSignOutCount = 0;
  const nativePlugin = {
    initialize: async options => { nativeInit = options; },
    signIn: async () => { nativeSignInCount++; return { userId: 'google-sub-1', email: 'owner@example.com', accessToken: 'native-drive-token' }; },
    signOut: async () => { nativeSignOutCount++; }
  };
  const nativeAuth = Auth.create({ clientId: 'test-client.apps.googleusercontent.com', nativeGoogle: nativePlugin, fetch: async () => ({ ok: true, json: async () => ({ sub: 'google-sub-1', email: 'owner@example.com', email_verified: true }) }), storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } });
  const nativeConnected = await nativeAuth.connect();
  assert.equal(nativeConnected.account.email, 'owner@example.com');
  assert.deepEqual(nativeInit.scopes, [Auth.DRIVE_SCOPE, 'openid', 'email']);
  assert.equal(nativeAuth.getAccessToken(), 'native-drive-token');
  const nativeReauth = await nativeAuth.authorize();
  assert.equal(nativeReauth.account.sub, 'google-sub-1');
  assert.equal(nativeSignInCount, 1, 'a still-valid native token should be reused until expiry');
  const nativeFailureAuth = Auth.create({
    clientId: 'test-client.apps.googleusercontent.com',
    nativeGoogle: {
      initialize: async () => {},
      signIn: async () => { const error = new Error('activity is cancelled by the user'); error.code = 'SIGN_IN_CANCELED'; throw error; }
    },
    fetch,
    storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} }
  });
  await assert.rejects(nativeFailureAuth.connect(), error =>
    /google-native-sign-in-failed/.test(error.message) &&
    /SIGN_IN_CANCELED/.test(error.message) &&
    /activity is cancelled by the user/.test(error.message));
  nativeAuth.disconnect();
  await Promise.resolve();
  assert.equal(nativeSignOutCount, 1);
  if (previousCapacitor === undefined) delete global.Capacitor; else global.Capacitor = previousCapacitor;

  console.log('Google Drive auth regression tests passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});
