// A card is suit first, e.g. ST is the ten of spades.
export const seats = "NESW", suits = "SHDC", ranks = "23456789TJQKA";
export const deck = [...suits].flatMap(s => [...ranks].map(r => s+r));
export function parseDeal(text) {
  const m = /^([NESW]):\s*(.+)$/i.exec(text.trim());
  if (!m) throw Error("Podaj cztery ręce w formacie PBN.");
  const fields = m[2].toUpperCase().split(/\s+/), hands = {};
  if (fields.length !== 4) throw Error("Rozdanie musi mieć cztery ręce.");
  fields.forEach((hand,i) => {
    const groups = hand.split(".");
    if (groups.length !== 4) throw Error("Oddziel kolory kropkami: piki.kiery.kara.trefle.");
    hands[seats[(seats.indexOf(m[1].toUpperCase())+i)%4]] = groups.flatMap((g,j) => [...g.replace(/^-$|\s/g,"").replace(/10/g,"T")].map(r=>suits[j]+r));
  });
  return validate(hands);
}
export function validate(hands) {
  const cards = [...seats].flatMap(s => {
    if (!Array.isArray(hands[s]) || hands[s].length !== 13) throw Error("Każda ręka musi mieć 13 kart.");
    return hands[s];
  });
  if (new Set(cards).size !== 52 || cards.some(c=>!deck.includes(c))) throw Error("Potrzeba 52 różnych, prawidłowych kart.");
  return hands;
}
export const suitGlyphs = "♠♥♦♣";
export function displayHand(hand) {
  return [...suitGlyphs].map((symbol,i)=>symbol+hand.split(".")[i].replace(/Q/g,"D").replace(/J/g,"W").replace(/T/g,"10")).join("  ");
}
export function normalizeHand(hand) {
  let value=hand.toUpperCase().replace(/[\uFE0E\uFE0F]/g,"");
  const groups=value.match(/^\s*♠([^♥.]*)♥([^♦.]*)♦([^♣.]*)♣(.*)$/);
  if(groups)value=groups.slice(1).join(".");
  return value.replace(/[♠♥♦♣\s]/g,"").replace(/10/g,"T").replace(/D/g,"Q").replace(/W/g,"J");
}
export function pbn(hands) {
  return "N:"+[...seats].map(s=>[...suits].map(k=>[...ranks].reverse().filter(r=>hands[s].includes(k+r)).join("")).join(".")).join(" ");
}
export function parseContract(value) {
  const m = /^([1-7])(NT|BA|[SHDC])(XX|X)?$/i.exec(String(value).replace(/\s/g,""));
  if (!m) throw Error("Podaj kontrakt, np. 4S, 3BA lub 2HX.");
  return {level:Number(m[1]), strain:m[2].toUpperCase().replace("BA","NT"), doubled:(m[3]||"").toUpperCase()};
}
export function start(hands, contract, declarer) {
  validate(hands);
  if (!/^[NESW]$/.test(declarer)) throw Error("Wybierz rozgrywającego.");
  const first=(seats.indexOf(declarer)+1)%4;
  return {hands, contract, declarer:seats.indexOf(declarer), first, turn:first, trick:[], taken:[0,0], played:0, last:null};
}
export function legal(g) {
  const hand=g.hands[seats[g.turn]], suit=g.trick[0]?.[0], follow=hand.filter(c=>c[0]===suit);
  return follow.length?follow:hand;
}
export function play(g,card) {
  if (!legal(g).includes(card)) throw Error("Ta karta nie jest legalna.");
  const hands={...g.hands,[seats[g.turn]]:g.hands[seats[g.turn]].filter(c=>c!==card)};
  const trick=[...g.trick,card], h={...g,hands,trick,turn:(g.turn+1)%4,played:g.played+1};
  if (trick.length===4) {
    let win=0;
    const strength=c=>(c[0]===g.contract.strain?32:c[0]===trick[0][0]?16:0)+ranks.indexOf(c[1]);
    for(let i=1;i<4;i++) if(strength(trick[i])>strength(trick[win])) win=i;
    h.first=h.turn=(g.first+win)%4;
    h.taken=[...g.taken]; h.taken[h.turn%2]++;
    h.last={cards:trick,first:g.first,winner:h.turn}; h.trick=[];
  }
  return h;
}
export function difference(g,score) {
  const side=g.declarer%2, remaining=13-g.taken[0]-g.taken[1];
  return g.taken[side]+(side===g.turn%2?score:remaining-score)-6-g.contract.level;
}
export function pbnRecords(text) {
  const records=[]; let record={};
  for(const match of text.matchAll(/^\s*\[([A-Za-z]+)\s+"([^"]*)"\]/gm)) {
    const key=match[1].toLowerCase();
    if ((key==="event" && record.deal) || (key==="board" && record.deal) || (key==="deal" && record.deal)) {records.push(record);record={};}
    record[key]=match[2];
  }
  if(record.deal) records.push(record);
  return records.length?records:[{deal:text}];
}
