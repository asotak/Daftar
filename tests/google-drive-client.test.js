'use strict';
const assert = require('node:assert/strict');
const Client = require('../js/google-drive-client');
const envelope = JSON.stringify({format:'daftar-encrypted-backup',version:1,kdf:'PBKDF2-SHA-256',iterations:310000,cipher:'AES-256-GCM',salt:'AAAAAAAAAAAAAAAAAAAAAA==',iv:'AAAAAAAAAAAAAAAA',ciphertext:'AAAAAAAAAAAAAAAAAAAAAA=='});
const calls=[];
function response(data, text) { return {ok:true,status:200,json:async()=>data,text:async()=>text}; }
const fetch = async (url, init) => {
  calls.push({url,init});
  if (url.includes('/files?spaces=')) return response({files:[{id:'FileId0123456789',name:'Daftar-backup-a.json',mimeType:Client.MIME,appProperties:{daftarBackup:'1'}},{id:'other',mimeType:'application/pdf'}]});
  if (url.includes('uploadType=multipart')) return response({id:'FileId0123456789',name:'Daftar-backup-a.json',mimeType:Client.MIME});
  if (url.includes('alt=media')) return response(null,envelope);
  // Google files.get may omit optional name/appProperties even though listBackups verified them.
  return response({id:'FileId0123456789',mimeType:Client.MIME,trashed:false});
};
(async()=>{
  const api=Client.create({getAccessToken:()=> 'ephemeral-token',fetch,validateEnvelope:value=>{if(value!==envelope)throw new Error('invalid-envelope');}});
  assert.equal((await api.listBackups()).length,1);
  assert.equal((await api.createBackup(envelope)).mimeType,Client.MIME);
  const restored = await api.getBackup('FileId0123456789');
  assert.equal(restored.encryptedText,envelope);
  assert.equal(restored.name,'Daftar-backup-a.json');
  await assert.rejects(()=>api.getBackup('OtherFileId012345'),/google-drive-backup-not-in-current-list/);
  assert.ok(calls.every(x=>x.init.headers.Authorization==='Bearer ephemeral-token'));
  assert.ok(calls.some(x=>x.url.includes('spaces=appDataFolder')));
  const uploadCall = calls.find(x=>x.init.method==='POST' && x.url.includes('uploadType=multipart'));
  assert.ok(uploadCall && uploadCall.init.body.includes(envelope));
  assert.ok(uploadCall.url.startsWith('https://www.googleapis.com/upload/drive/v3/files?'), 'multipart upload uses the documented upload endpoint');
  const boundaryMatch = /boundary=([^;]+)/.exec(uploadCall.init.headers['Content-Type']);
  assert.ok(boundaryMatch, 'multipart content type declares its boundary');
  assert.ok(uploadCall.init.body.endsWith('--' + boundaryMatch[1] + '--'), 'multipart closing delimiter matches documented framing');
  assert.ok(!uploadCall.init.body.endsWith('--' + boundaryMatch[1] + '--\r\n'), 'no CRLF follows closing delimiter');
  await assert.rejects(()=>api.createBackup('{"cases":[]}'),/invalid-envelope/);
  await assert.rejects(()=>api.getBackup('../bad'),/invalid-drive-file-id/);
  const forbidden = Client.create({
    getAccessToken:()=> 'ephemeral-token',
    fetch:async()=>({ok:false,status:403,json:async()=>({error:{message:'private detail must not surface',errors:[{reason:'insufficientPermissions'}]}})}),
    validateEnvelope:()=>{}
  });
  await assert.rejects(()=>forbidden.listBackups(),/google-drive-request-failed-403-insufficientPermissions\|private detail must not surface/);
  const unauthorized = Client.create({
    getAccessToken:()=> 'ephemeral-token',
    fetch:async()=>({ok:false,status:401,json:async()=>({error:{errors:[{reason:'authError'}]}})}),
    validateEnvelope:()=>{}
  });
  await assert.rejects(()=>unauthorized.listBackups(),/google-token-expired-reauthorize/);

  const networkFailure = Client.create({
    getAccessToken:()=> 'ephemeral-token',
    fetch:async()=>{ throw new Error('Failed to fetch'); },
    validateEnvelope:()=>{}
  });
  await assert.rejects(()=>networkFailure.getBackup('FileId0123456789'),/google-drive-network-error\|Failed to fetch/);
  const textError = Client.create({
    getAccessToken:()=> 'ephemeral-token',
    fetch:async()=>({ok:false,status:404,text:async()=>JSON.stringify({error:{message:'File not found',errors:[{reason:'notFound'}]}})}),
    validateEnvelope:()=>{}
  });
  await assert.rejects(()=>textError.listBackups(),/google-drive-request-failed-404-notFound\|File not found/);

  console.log('Google Drive client regression tests passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});
