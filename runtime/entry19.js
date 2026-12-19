// SPDX-License-Identifier: MIT
(function(){
 const root=new URL('../',document.currentScript.src);
 const key='mm.consented.web24';
 function accepted(){
  for(const store of ['localStorage','sessionStorage'])try{
   const c=JSON.parse(window[store].getItem(key));
   if(c&&c.v==='20261219-web24'&&c.agreed===true&&Number.isInteger(c.flags)&&c.at>0)return true;
  }catch{}
  return false;
 }
 function route(){
  const capture=/^#(capture|record)(\b|$)/.test(location.hash);
  if(!capture&&accepted())return;
  const language=new URLSearchParams(location.search).get('lang')||document.documentElement.lang;
  const page=new URL('device-check.html',root);
  page.searchParams.set('lang',language==='en'?'en':'ja');
  const local='/'+location.pathname.slice(root.pathname.length);
  if(!capture&&local!=='/'&&!/^\/(?:index|en)(?:\.html)?$/.test(local)){
   const target=new URL(location.href);
   for(const key of [...target.searchParams.keys()])if(!['view','test','scene','lang','mode','district','pace','from','go'].includes(key))target.searchParams.delete(key);
   page.searchParams.set('next',target.pathname+target.search+target.hash);
  }
  document.documentElement.hidden=true;window.stop();location.replace(page.href);
 }
 window.addEventListener('pageshow',route);window.addEventListener('hashchange',route);
 window.addEventListener('storage',e=>{if(e.key===null||e.key===key)route()});
 route();
})();
