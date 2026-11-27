import {seats,suits,ranks,deck,parseDeal,validate,pbn,parseContract,start,legal,play,difference,pbnRecords,displayHand,normalizeHand} from "./game.js?v=7";
const $=id=>document.getElementById(id), glyph={S:"♠",H:"♥",D:"♦",C:"♣",NT:"BA"};
const rank=r=>({T:"10",Q:"D",J:"W"}[r]||r);
let active="N", records=[], history=[], worker, request=0, timer, opening="";
const handsFields=[...seats].map(s=>{
  const label=document.createElement("label");
  label.textContent=s+" — ręka";
  const input=document.createElement("input"); input.placeholder="♠AKDW  ♥10987  ♦654  ♣32"; input.autocomplete="off";
  const field=document.createElement("span"), preview=document.createElement("span");
  field.className="hand-field";preview.className="hand-colors";preview.setAttribute("aria-hidden","true");
  field.append(input,preview);label.append(field);$("editHands").append(label);
  input.addEventListener("input",drawEditor);
  return input;
});
function draft() {
  return Object.fromEntries([...seats].map((s,i)=>[s,normalizeHand(handsFields[i].value).split(".").flatMap((g,j)=>[...g].filter(r=>ranks.includes(r)&&j<4).map(r=>suits[j]+r))]));
}
function fill(hands) {pbn(hands).slice(2).split(" ").forEach((x,i)=>handsFields[i].value=displayHand(x));drawEditor();}
function button(label,fn) {const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=fn;return b;}
function cardButton(c,fn) {const b=button(glyph[c[0]]+rank(c[1]),fn);b.className="s"+c[0];return b;}
function drawEditor() {
  for(const input of handsFields){
    const preview=input.nextElementSibling, groups=normalizeHand(input.value).split(".");
    preview.replaceChildren();
    if(input.value&&groups.length===4){
      displayHand(groups.join(".")).split("  ").forEach((group,i)=>{
        const span=document.createElement("span");span.className="s"+suits[i];span.textContent=group;preview.append(span);
        if(i<3)preview.append("  ");
      });
    }
    input.classList.toggle("has-colors",preview.hasChildNodes());
  }
  const h=draft(); $("seatButtons").replaceChildren(); $("deck").replaceChildren();
  [...seats].forEach(s=>{const b=button(s+" · "+h[s].length,()=>{active=s;drawEditor();});b.setAttribute("aria-pressed",String(s===active));$("seatButtons").append(b);});
  [...suits].forEach(s=>{const row=document.createElement("div");row.className="cards";
    [...ranks].reverse().forEach(r=>{const c=s+r,owner=[...seats].find(k=>h[k].includes(c)),b=cardButton(c,()=>{
      if(owner!==active && h[active].length>=13) return;
      if(owner) h[owner]=h[owner].filter(x=>x!==c);
      if(owner!==active) h[active].push(c);
      fill(h);
    });
    if(owner){b.dataset.owned=owner;b.append(" "+owner);}
    b.classList.toggle("editor-muted",Boolean(owner)&&owner!==active);
    b.classList.toggle("editor-selected",owner===active);
    b.disabled=owner!==active&&(Boolean(owner)||h[active].length>=13);
    row.append(b);});$("deck").append(row);
  });
}
function setupRecord(item) {
  const hands=typeof item.deal==="string"?parseDeal(item.deal):validate(item.hands||item.deal);
  fill(hands); $("contract").value=/^pass$/i.test(item.contract||"")?"":item.contract||"";
  $("declarer").value=/^[NESW]$/.test(item.declarer||"")?item.declarer:"";
  const n=Number(item.board)||1; $("boardNo").value=n;
  const v=String(item.vulnerable||"").toLowerCase();
  $("vul").value=({ns:"ns",ew:"ew",all:"both",both:"both",none:"none"}[v]||vulFor(n));
  opening=deck.includes(item.lead)?item.lead:""; $("error").textContent="";
}
function vulFor(n){return ["none","ns","ew","both","ns","ew","both","none","ew","both","none","ns","both","none","ns","ew"][(n-1)%16]||"none";}
function published(data) {
  if (!Array.isArray(data.boards)) return [data];
  return data.boards.filter(b=>b.hands).flatMap(b=>(b.results?.length?b.results:[{}]).map(r=>({
    board:b.board_no,hands:b.hands,table:r.table_no,round:r.round_no,
    contract:r.contract_level?String(r.contract_level)+r.contract_strain+(r.doubled||""):"",
    declarer:r.declarer,lead:r.opening_lead
  })));
}
function loadRecords(items,selected=0){
  if(!items.length) throw Error("Nie znaleziono pełnego rozkładu.");
  records=items; $("record").replaceChildren(...items.map((x,i)=>new Option(
    "Rozdanie "+(x.board||i+1)+(x.table?" · runda "+x.round+" · stół "+x.table:""),i)));
  $("recordField").hidden=items.length<2; $("record").value=selected; setupRecord(items[selected]);
}
function report(e){$("error").textContent=e.message;}
$("record").onchange=()=>{try{setupRecord(records[+$("record").value]);}catch(e){report(e);}};
$("file").onchange=async()=>{try{const f=$("file").files[0];if(!f)return;if(f.size>5000000)throw Error("Plik jest za duży.");const t=await f.text();loadRecords(/^[\s\uFEFF]*[\[{]/.test(t)&&/\.json$/i.test(f.name)?published(JSON.parse(t)):pbnRecords(t));}catch(e){report(e);}};
$("demo").onclick=()=>{
  let seed=74343;const cards=[...deck];for(let i=51;i>0;i--){seed=(seed*16807)%2147483647;const j=seed%(i+1);[cards[i],cards[j]]=[cards[j],cards[i]];}
  loadRecords([{hands:Object.fromEntries([...seats].map((s,i)=>[s,cards.slice(i*13,i*13+13)])),board:1,contract:"3NT",declarer:"N"}]);
};
$("boardNo").onchange=()=>$("vul").value=vulFor(+$("boardNo").value);
function getWorker(){
  if(!worker){
    worker=new Worker("./solver-worker.js?v=2");
    worker.onmessage=({data})=>{
      if(data.id!==request)return; clearTimeout(timer);
      if(data.error){failure(data.error);return;}
      const g=history[history.length-1];
      if(legal(g).some(c=>!Number.isInteger(data.scores[deck.indexOf(c)])||data.scores[deck.indexOf(c)]<0||data.scores[deck.indexOf(c)]>13-g.taken[0]-g.taken[1])){failure("Silnik nie ocenił wszystkich legalnych kart.");return;}
      render(data.scores);status("Wybierz kartę ręki "+seats[g.turn]+".");
    };
    worker.onerror=()=>failure("Nie udało się uruchomić silnika DDS.");
  }
  return worker;
}
function status(s){$("status").textContent=s;}
function failure(message){clearTimeout(timer);if(worker)worker.terminate();worker=null;status(message);$("retry").hidden=false;}
function position(){
  clearTimeout(timer);
  // Interrupt old calculations rather than queue stale positions.
  if($("status").dataset.pending==="1"&&worker){worker.terminate();worker=null;}
  const g=history[history.length-1],id=++request;
  render();$("retry").hidden=true;$("status").dataset.pending="0";
  if(g.played===52){status("Koniec · wynik kontraktu: "+label(difference(g,0)));return;}
  if(!window.WebAssembly||!window.Worker){failure("Ta przeglądarka nie obsługuje silnika DDS.");return;}
  status("Obliczam możliwe zagrania…");$("status").dataset.pending="1";
  try {getWorker().postMessage({id,pbn:pbn(g.hands),trump:g.contract.strain==="NT"?4:suits.indexOf(g.contract.strain),first:g.first,trick:g.trick.map(c=>[suits.indexOf(c[0]),ranks.indexOf(c[1])+2])});timer=setTimeout(()=>failure("Obliczenie trwało zbyt długo. Spróbuj ponownie."),30000);}catch(e){failure(e.message);}
}
function label(n){return n>0?"+"+n:n===0?"=":String(n);}
function render(scores){
  if(scores)$("status").dataset.pending="0";
  const g=history[history.length-1], playable=legal(g), allowed=scores?playable:[];
  const f=document.createElement("div");f.className="layout";
  for(const s of "NWES"){
    const box=document.createElement("div");box.className="hand "+s+(seats[g.turn]===s&&g.played<52?" active":"");
    const title=document.createElement("strong");title.textContent=s+(s===seats[g.declarer]?" · rozgrywa":"");box.append(title);
    for(const k of suits){
      const row=document.createElement("div");row.className="cards";
      for(const r of [...ranks].reverse()){
        const c=k+r;if(!g.hands[s].includes(c))continue;
        const b=cardButton(c,()=>{history.push(play(g,c));position();});
        b.disabled=!allowed.includes(c);
        b.classList.add(playable.includes(c)?"playable":"muted-card");
        if(!b.disabled){const n=difference(g,scores[deck.indexOf(c)]),sup=document.createElement("sup");sup.textContent=label(n);sup.className=n>0?"plus":n<0?"minus":"equal";b.append(sup);}
        if(g.played===0&&c===opening){b.classList.add("lead");b.title="Wist zapisany przy stole";}
        row.append(b);
      }
      if(row.childElementCount)box.append(row);
    }
    f.append(box);
    if(s==="W"){
      const center=document.createElement("div");center.className="center";
      const p=document.createElement("p");p.textContent="Lewy: NS "+g.taken[0]+" · WE "+g.taken[1];center.append(p);
      const trick=g.trick.length?{cards:g.trick,first:g.first}:g.last;
      if(trick){const line=document.createElement("p");line.append(g.trick.length?"Bieżąca lewa: ":"Ostatnia lewa: ");
        trick.cards.forEach((c,i)=>{const span=document.createElement("span");span.className="s"+c[0];span.textContent=seats[(trick.first+i)%4]+" "+glyph[c[0]]+rank(c[1])+" ";line.append(span);});center.append(line);}
      f.append(center);
    }
  }
  $("table").replaceChildren(f);$("undo").disabled=$("reset").disabled=history.length<2;
}
$("start").onclick=()=>{try{
  const h=parseDeal("N:"+handsFields.map(i=>normalizeHand(i.value)).join(" "));
  const c=parseContract($("contract").value),d=$("declarer").value;
  history=[start(h,c,d)];
  $("summary").textContent="Rozdanie "+$("boardNo").value+" · "+c.level+glyph[c.strain]+c.doubled+" "+d+" · "+$("vul").selectedOptions[0].textContent;
  $("setup").hidden=true;$("analysis").hidden=false;position();
}catch(e){report(e);}};
$("undo").onclick=()=>{if(history.length>1){history.pop();position();}};
$("reset").onclick=()=>{history=history.slice(0,1);position();};
$("retry").onclick=position;
$("edit").onclick=()=>{request++;clearTimeout(timer);if(worker)worker.terminate();worker=null;$("analysis").hidden=true;$("setup").hidden=false;};
drawEditor();
const returnButton=$("returnSource");
const clubURL="https://g115-obs.github.io/ktb-konin/";
const resultsURL="https://g115-obs.github.io/wyniki-brydzowe/";
const fromResults=document.referrer.startsWith(resultsURL)||new URLSearchParams(location.hash.slice(1)).has("turniej");
const returnURL=fromResults?(document.referrer.startsWith(resultsURL)?document.referrer:resultsURL):clubURL;
returnButton.textContent=fromResults?"Wróć do wyników":"Wróć do Brydża w Koninie";
returnButton.href=returnURL;
returnButton.addEventListener("click",event=>{
  if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  if(document.referrer.startsWith(clubURL)&&window.history.length>1&&!fromResults){window.history.back();return;}
  window.close();
  setTimeout(()=>location.assign(returnURL),150);
});
(async()=>{
  const params=new URLSearchParams(location.hash.slice(1)),tid=params.get("turniej");
  if(!tid)return;
  try{
    if(!/^\d+$/.test(tid))throw Error("Nieprawidłowy numer turnieju.");
    const base="https://g115-obs.github.io/wyniki-brydzowe/";
    const read=async path=>{const res=await fetch(base+path);if(!res.ok)throw Error("Nie można pobrać danych turnieju.");return res.json();};
    const item=(await read("turnieje.json")).find(x=>String(x.id)===tid);
    if(!item||!/^turniej-[\w-]+\.json$/.test(item.file))throw Error("Nie znaleziono turnieju.");
    const items=published(await read(item.file));
    const index=items.findIndex(x=>String(x.board)===params.get("rozdanie")&&(!params.has("stol")||String(x.table)===params.get("stol"))&&(!params.has("runda")||String(x.round)===params.get("runda")));
    if(index<0)throw Error("Nie znaleziono zapisu z pełnym rozkładem.");
    loadRecords(items,index);
  }catch(e){report(e);}
})();
