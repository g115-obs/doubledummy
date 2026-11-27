import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import {runInNewContext} from "node:vm";
import {seats,suits,ranks,deck,parseDeal,pbn,parseContract,start,legal,play,difference,pbnRecords} from "./game.js";
const js=new URL("./engine/dds.js",import.meta.url);
const c={module:{exports:{}},require:createRequire(js),__dirname:new URL("./engine/",import.meta.url).pathname,process,console,Buffer,setTimeout,clearTimeout,WebAssembly};
runInNewContext(readFileSync(js,"utf8"),c);
const dds=await (c.createDDS||c.module.exports)({wasmBinary:readFileSync(new URL("./engine/dds.wasm",import.meta.url))});
const ptr=dds._malloc(208);
function solve(g){
  for(let i=0;i<52;i++)dds.setValue(ptr+4*i,-99,"i32");
  const slots=g.trick.flatMap(c=>[suits.indexOf(c[0]),ranks.indexOf(c[1])+2]);
  while(slots.length<6)slots.push(0,0);
  assert.equal(dds.ccall("evaluate","number",["string",...Array(9).fill("number")],[pbn(g.hands),g.contract.strain==="NT"?4:suits.indexOf(g.contract.strain),g.first,...slots,ptr]),1);
  return Object.fromEntries(legal(g).map(c=>[c,dds.getValue(ptr+4*deck.indexOf(c),"i32")]));
}
const deal="N:AKQJT98765432... .AKQJT98765432.. ..AKQJT98765432. ...AKQJT98765432";
const h=parseDeal(deal);
assert.equal(pbn(h),deal);
assert.equal(pbnRecords('[Board "1"]\n[Deal "'+deal+'"]\n[Board "2"]\n[Deal "'+deal+'"]').length,2);
assert.throws(()=>parseDeal(deal.replace("AKQJ","AAQJ")),/52/);
const root=start(h,parseContract("7S"),"N"); let g=root;
for(let i=0;i<52;i++){
  const scores=solve(g), moves=legal(g);
  assert.ok(Object.keys(scores).length);
  for(const card of moves) {
    assert.ok(scores[card]>=0);
    assert.equal(difference(g,scores[card]),0);
  }
  g=play(g,moves[0]);
}
assert.deepEqual(g.taken,[13,0]);assert.equal(root.hands.N.length,13);
let seed=74343;const shuffled=[...deck];for(let i=51;i>0;i--){seed=seed*16807%2147483647;const j=seed%(i+1);[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
g=start(Object.fromEntries([...seats].map((s,i)=>[s,shuffled.slice(13*i,13*i+13)])),parseContract("3BA"),"W");
let previousBest=null;
for(let i=0;i<52;i++){
  const scores=solve(g), moves=legal(g), delta=moves.map(c=>difference(g,scores[c]));
  const best=(g.turn%2===g.declarer%2?Math.max:Math.min)(...delta);
  if(previousBest!==null)assert.equal(best,previousBest);
  previousBest=best;
  assert.ok(delta.every(n=>n>=-9&&n<=4));
  const card=moves[delta.indexOf(best)];g=play(g,card);
  if(i===0)assert.equal(seats[g.turn],"E");
  if(i===51)assert.equal(difference(g,0),best);
}
dds._free(ptr);
console.log("DDS: 104 oceny pozycji, pełne 13 lew w dwóch rozdaniach, import i walidacja OK.");
