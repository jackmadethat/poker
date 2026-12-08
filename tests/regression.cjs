const vm = require('node:vm');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const elements = new Map();
function element(id) {
  if (!elements.has(id)) {
    const classes = new Set();
    elements.set(id, {innerText:'',innerHTML:'',value:'',disabled:false,classList:{add:(...x)=>x.forEach(v=>classes.add(v)),remove:(...x)=>x.forEach(v=>classes.delete(v)),contains:x=>classes.has(x),toggle:x=>classes.has(x)?classes.delete(x):classes.add(x),[Symbol.iterator]:()=>classes[Symbol.iterator]()}});
  }
  return elements.get(id);
}
let timers = new Map(), serial = 0;
const ctx = vm.createContext({document:{getElementById:element},console,assert,setTimeout:f=>{timers.set(++serial,f);return serial;},clearTimeout:id=>timers.delete(id)});
for(const f of ['environment','deck','rendering','table','bots','showdown','script']) vm.runInContext(fs.readFileSync(path.join(__dirname,'..','scripts',f+'.js'),'utf8'),ctx);
const run = s=>vm.runInContext(s,ctx);
function test(name, code){run('resetDeck();{'+code+'}'); console.log('PASS '+name);}
test('short blind gets cards and nominal bring-in',`players[2].chips=5; resetPlayerStakes(); setDealer(1); postBlinds(); dealHoleCards(); assert.equal(getSeat(3).hand.length,2); assert.equal(currentRoundBet,20); assert.equal(players[2].allIn,true);`);
test('cumulative short raises reopen action',`const p=players[3]; p.hasActed=true; p.lastActedBet=100; minimumRaise=100; currentRoundBet=150; assert.equal(isRaiseLocked(p),true); currentRoundBet=200; assert.equal(isRaiseLocked(p),false);`);
// block declarations are local to each test
test('illegal all-in and fractional raises leave state unchanged',`const p=players[3]; bettingRoundActive=true; currentTurnSeat=4; currentRoundBet=150; minimumRaise=100; p.currentBet=100; p.lastActedBet=100; p.hasActed=true; applyPlayerAction(p,'allin'); assert.equal(p.chips,1000); p.hasActed=false; applyPlayerAction(p,'raise',100.5); assert.equal(p.chips,1000);`);
test('single actionable player matches only real bet',`players.forEach(p=>{p.folded=true;}); const a=players[0], b=players[1]; a.folded=b.folded=false; b.allIn=true; b.chips=0; b.currentBet=5; currentRoundBet=20; assert.equal(getCallAmount(a),5); assert.equal(needsAction(a),true); a.currentBet=5; assert.equal(isBettingRoundComplete(),true);`);
test('refund unmatched wager',`players[0].currentBet=100; players[0].totalBet=100; players[0].chips=900; players[1].currentBet=40; players[1].totalBet=40; pot=140; refundUncalledBet(); assert.equal(pot,80); assert.equal(players[0].chips,960); assert.equal(players[0].totalBet,40);`);
test('reset cancels bot and resets all state',`startHand(); assert.equal(bettingRoundActive,true); resetDeck(); assert.equal(bettingRoundActive,false); assert.equal(currentTurnSeat,null); assert.equal(pendingBotAction,null); assert.equal(players.every(p=>p.chips===1000&&!p.folded),true);`);
assert.equal(timers.size,0);
test('all-in hole cards stay hidden during action',`const p=players[0]; p.allIn=true; p.chips=0; bettingRoundActive=true; getSeat(1).hand=[{rank:'Ace',suit:'Spades'},{rank:'King',suit:'Spades'}]; renderAll(); assert.match(getSeat(1).elements.cards[0].innerHTML,/cardBack/); assert.equal(getSeat(1).elements.status.innerText,'All-in'); revealPlayerCards=true; renderAll(); assert.doesNotMatch(getSeat(1).elements.cards[0].innerHTML,/cardBack/);`);
test('wheel and royal flush evaluation',`const c=(rank,suit='Spades')=>({rank,suit}); assert.equal(findBestHand(['Ace','2','3','4','5'].map(r=>c(r))).score[1],5); assert.equal(findBestHand(['Ace','King','Queen','Jack','10'].map(r=>c(r))).score[1],14);`);
test('main and side pot eligibility includes folded money',`players.forEach(p=>{p.folded=true; p.totalBet=0;}); players[0].folded=players[1].folded=players[2].folded=false; players[0].totalBet=50; players[1].totalBet=100; players[2].totalBet=100; players[3].totalBet=50; const pots=buildSidePots(); assert.equal(pots.length,2); assert.equal(pots[0].amount,200); assert.equal(pots[0].eligiblePlayers.length,3); assert.equal(pots[1].amount,100); assert.equal(pots[1].eligiblePlayers.length,2);`);
test('all-in runout completes synchronously without stale hand state',`players.forEach(p=>p.chips=0); players[0].chips=10; players[3].chips=10; startGameButtons(); assert.equal(bettingRoundActive,false); assert.equal(step,0); assert.equal(deck.inPlay.length,5); assert.equal(pot,0); assert.equal(players.reduce((n,p)=>n+p.chips,0),20);`);
let hands=0;
for(let tournament=0;tournament<30;tournament++){
 run('resetDeck()');
 for(let h=0;h<100;h++){
  if(run('getLiveSeatCount()<2 || getPlayerBySeat(playerSeat).chips===0')) break;
  run('startGameButtons()');
  let turns=0;
  while(run('bettingRoundActive')){
   if(++turns>500) throw Error('stalled hand');
   if(timers.size){const [id,f]=timers.entries().next().value;timers.delete(id);f();}
   else run(`{const p=getPlayerBySeat(currentTurnSeat); assert.equal(p.type,'human'); const a=getBotAction(p,{currentStreet}); applyPlayerAction(p,a.action,a.amount);}`);
   run('assert.equal(players.reduce((s,p)=>s+p.chips,0)+pot,6000); assert.ok(players.every(p=>Number.isSafeInteger(p.chips)&&p.chips>=0));');
  }
  run('assert.equal(step,0); assert.equal(pot,0); assert.equal(players.reduce((s,p)=>s+p.chips,0),6000)');
  hands++;
 }
}
console.log(`PASS ${hands} simulated hands across 30 tournaments`);
