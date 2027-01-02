// Portable save codec: turns the local save into a checksummed text code and back.
// Pure logic so the browser page and the Node checks share one implementation.
(function(root){
'use strict';
const SCHEMA=1, PREFIX='RW1';
const DEFAULTS={level:1,coins:60,stars:{},stats:{},music:true,sound:true,haptics:true,hints:true};
const enc=new TextEncoder(), dec=new TextDecoder();
const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
function b64(bytes){
  let s='';
  for(let i=0;i<bytes.length;i+=0x8000)s+=String.fromCharCode.apply(null,bytes.subarray(i,i+0x8000));
  return btoa(s);
}
function unb64(text){
  const bin=atob(text), out=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);
  return out;
}
function checksum(text){
  let h=0x811c9dc5;
  for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,0x01000193)}
  return (h>>>0).toString(16).padStart(8,'0');
}
function normalize(raw){
  const src=isObj(raw)?raw:{};
  const out=Object.assign({},src);
  const level=Math.round(Number(src.level));
  out.level=Number.isFinite(level)?Math.min(100,Math.max(1,level)):DEFAULTS.level;
  const coins=Number(src.coins);
  out.coins=Number.isFinite(coins)?Math.max(0,Math.floor(coins)):DEFAULTS.coins;
  out.stars=isObj(src.stars)?Object.assign({},src.stars):{};
  out.stats=isObj(src.stats)?Object.assign({},src.stats):{};
  for(const key of ['music','sound','haptics','hints']){
    out[key]=typeof src[key]==='boolean'?src[key]:DEFAULTS[key];
  }
  if('match' in out){
    const m=out.match;
    if(!isObj(m)||!Array.isArray(m.cells)||m.cells.length!==64||!Number.isFinite(Number(m.level)))delete out.match;
  }
  out.schemaVersion=SCHEMA;
  return out;
}
function encode(raw, now){
  const meta=normalize(raw);
  const payload={schemaVersion:SCHEMA,app:'rewind-match3',exportedAt:(now instanceof Date?now:new Date()).toISOString(),meta};
  const json=JSON.stringify(payload);
  return PREFIX+'.'+b64(enc.encode(json))+'.'+checksum(json);
}
function decode(code){
  const clean=String(code==null?'':code).replace(/\s+/g,'');
  if(!clean)return {ok:false,error:'请先粘贴恢复码'};
  const m=/^RW1\.([A-Za-z0-9+/=]+)\.([0-9a-f]{8})$/.exec(clean);
  if(!m)return {ok:false,error:'不是 Rewind 的恢复码，请检查是否复制完整'};
  let json;
  try{json=dec.decode(unb64(m[1]))}catch{return {ok:false,error:'恢复码无法解码，可能缺少字符'}}
  if(checksum(json)!==m[2])return {ok:false,error:'恢复码校验失败，内容可能缺字或被改动'};
  let payload;
  try{payload=JSON.parse(json)}catch{return {ok:false,error:'恢复码内容不是有效的存档'}};
  if(!isObj(payload)||!isObj(payload.meta))return {ok:false,error:'恢复码缺少存档数据'};
  const version=Number(payload.schemaVersion)||1;
  if(version>SCHEMA)return {ok:false,error:'这个恢复码来自更新的版本，请先刷新游戏再导入'};
  return {ok:true,meta:normalize(payload.meta),schemaVersion:version,exportedAt:typeof payload.exportedAt==='string'?payload.exportedAt:''};
}

// v72 前的进行中存档没有 vineMask（schema 仍为 6 不走迁移分支）。
// 恢复存档时调用：确保两个掩码都是 Set，缺失的按关卡定义重建。
function migrateMatch(match, level){
  const src=isObj(match)?match:{};
  if(!(src.crystalMask instanceof Set))
    src.crystalMask=new Set(Array.isArray(src.crystalMask)?src.crystalMask:((level&&level.crystals)||[]).map(p=>p.r*8+p.c));
  if(!(src.vineMask instanceof Set))
    src.vineMask=new Set(Array.isArray(src.vineMask)?src.vineMask:((level&&level.vines)||[]).map(p=>p.r*8+p.c));
  return src;
}

root.RWSave={normalize,encode,decode,checksum,SCHEMA,migrateMatch};
if(typeof module!=='undefined')module.exports=root.RWSave;
})(globalThis);
