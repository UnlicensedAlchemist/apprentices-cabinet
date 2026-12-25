// Small, deterministic orders; every order is solvable with the unlimited tray.
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;else root.KittyJewelry=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const GEMS=['diamond','emerald','ruby','sapphire','amethyst','citrine'];
  const KEY='kittyJewelryV1';
  function orderFor(index){
    index=Math.max(0,Math.floor(Number(index)||0));
    const start=['diamond','ruby','emerald','sapphire','amethyst','citrine'];
    if(index<6)return {[start[index]]:1+Math.floor(index/2)};
    const types=index<12?2:3;
    const total=Math.min(6,types+1+Math.floor((index-6)/3));
    const order={};
    for(let i=0;i<types;i++)order[GEMS[(index+i*2)%GEMS.length]]=1;
    for(let i=types;i<total;i++){
      const gem=GEMS[(index+((i-types+index)%types)*2)%GEMS.length];order[gem]++;
    }
    return order;
  }
  function empty(index){return Array(Object.values(orderFor(index)).reduce((a,b)=>a+b,0)).fill(null)}
  function counts(slots){
    const result={};for(const gem of slots)if(GEMS.includes(gem))result[gem]=(result[gem]||0)+1;return result;
  }
  function matches(order,slots){
    const actual=counts(slots);
    return slots.every(g=>GEMS.includes(g)) && GEMS.every(g=>(order[g]||0)===(actual[g]||0));
  }
  function init(index=0,muted=false){return {index,slots:empty(index),muted}}
  function restore(raw){
    try{
      const s=JSON.parse(raw);
      if(!s||!Number.isSafeInteger(s.index)||s.index<0||s.index>1e9)return init();
      const slots=empty(s.index);
      if(Array.isArray(s.slots)&&s.slots.length===slots.length)
        s.slots.forEach((g,i)=>{if(GEMS.includes(g))slots[i]=g});
      return {index:s.index,slots,muted:s.muted===true};
    }catch{return init()}
  }
  function place(s,gem,i){
    if(!GEMS.includes(gem)||matches(orderFor(s.index),s.slots))return false;
    if(i==null)i=s.slots.indexOf(null);
    if(!Number.isInteger(i)||i<0||i>=s.slots.length)return false;
    s.slots[i]=gem;return true;
  }
  function remove(s,i){
    if(matches(orderFor(s.index),s.slots)||!Number.isInteger(i)||i<0||i>=s.slots.length||s.slots[i]===null)return false;
    s.slots[i]=null;return true;
  }
  function advance(s){return matches(orderFor(s.index),s.slots)?init(s.index>=1e9?12:s.index+1,s.muted):s}
  return {GEMS,KEY,orderFor,empty,counts,matches,init,restore,place,remove,advance};
});
