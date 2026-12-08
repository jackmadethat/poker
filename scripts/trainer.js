// Poker trainer: independent of the live game state.
(() => {
    'use strict';
    const ranks = ['2','3','4','5','6','7','8','9','T','J','Q','K','A'];
    const suits = ['Hearts','Diamonds','Clubs','Spades'];
    const rankName = {T:'10', J:'Jack', Q:'Queen', K:'King', A:'Ace'};
    const deck = ranks.flatMap(r => suits.map(suit => ({rank: rankName[r] || r, suit})));
    const key = c => `${c.rank}:${c.suit}`;
    const shuffle = a => { a = [...a]; for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]];} return a; };
    const pick = a => a[Math.floor(Math.random()*a.length)];
    const int = (a,b) => a + Math.floor(Math.random()*(b-a+1));
    const pct = n => `${(n*100).toFixed(1)}%`;
    const chips = n => `${n>=0?'+':''}${n.toFixed(1)} chips`;
    const rankCode = c => ({'10':'T',Jack:'J',Queen:'Q',King:'K',Ace:'A'}[c.rank] || c.rank);
    const handType = (a,b) => { const x=rankCode(a), y=rankCode(b); return x===y?x+y:[x,y].sort((m,n)=>ranks.indexOf(n)-ranks.indexOf(m)).join('')+(a.suit===b.suit?'s':'o'); };
    const pairs = cards => cards.flatMap((a,i)=>cards.slice(i+1).map(b=>[a,b]));
    const allTypes = [...new Set(pairs(deck).map(([a,b])=>handType(a,b)))];
    const available = known => {const blocked=new Set(known.map(key)); return deck.filter(c=>!blocked.has(key(c)));};
    const countType = (type, known) => pairs(available(known)).filter(([a,b])=>handType(a,b)===type).length;
    const options = (answer, candidates, format, min=0, max=Infinity) => {
        const correct=format(answer), values=new Set([correct]);
        for(const n of shuffle(candidates)) { if(Number.isFinite(n)&&n>=min&&n<=max) values.add(format(n)); if(values.size===4) break; }
        for(let i=1;values.size<4;i++) {const n=answer+i*(max===1?.05:1); if(n<=max) values.add(format(n)); else if(answer-i*(max===1?.05:1)>=min) values.add(format(answer-i*(max===1?.05:1))); }
        return {correct, choices:shuffle([...values])};
    };
    const question = (prompt, answer, candidates, format, explanation, min=0,max=Infinity) => ({prompt,explanation,...options(answer,candidates,format,min,max)});
    const money = () => {const potBefore=int(4,40)*10, bet=int(2,Math.floor(potBefore/5))*5;return {potBefore,bet,pot:potBefore+bet};};
    function comboSpot() {
        const type=pick(allTypes); const known=shuffle(deck).slice(0,pick([0,2,7])); const n=countType(type,known);
        return {title:'Combination counting',hero:known.slice(0,2),board:known.slice(2),description:`Count the legal combinations of ${type}. ${known.length?'Exclude every visible card.':'No cards are known.'} ${type.length===2?'Pocket pair.':type.endsWith('s')?'Suited only.':'Offsuit only.'}`,
            questions:[question(`How many ${type} combinations remain?`,n,[0,1,2,3,4,6,8,9,12,16,n-1,n+1],String,()=>{const a=type[0],b=type[1],left=available(known);const x=left.filter(c=>rankCode(c)===a).length,y=left.filter(c=>rankCode(c)===b).length; const suited=suits.filter(s=>left.some(c=>rankCode(c)===a&&c.suit===s)&&left.some(c=>rankCode(c)===b&&c.suit===s)).length; return a===b?`${x} cards remain of rank ${a}. ${x} × (${x} − 1) ÷ 2 = ${n}.`:type.endsWith('s')?`${suited} suits have both ranks available, so ${n} suited combos remain.`:`${x} × ${y} = ${x*y} total combos. Subtract ${suited} suited combos = ${n} offsuit combos.`;},0,16)]};
    }
    function oddsSpot() {
        const {potBefore,bet,pot}=money(), req=bet/(pot+bet);
        return {title:'Required equity',description:`On the river, the pot is ${potBefore} chips before your opponent bets ${bet}. The pot is now ${pot}. Calling costs ${bet}.`,questions:[question('What equity do you need to break even on a call?',req,[bet/pot,bet/potBefore,pot/(pot+bet),req+.05,req-.05],pct,()=>`${bet} ÷ (${pot} + ${bet}) = ${pct(req)}. Include your call in the final pot.`,0,1)]};
    }
    function equitySpot() {
        const w=int(2,25), l=int(3,35), t=int(0,5), total=w+l+t, eq=(w+t/2)/total;
        return {title:'Actual equity',description:`Your opponent has ${w} combinations you beat, ${l} that beat you, and ${t} that tie. All combinations are equally likely.`,questions:[question('What is your actual equity?',eq,[w/total,(w+t)/total,w/(w+l),l/total,eq+.08,eq-.08],pct,()=>`(${w} + 0.5 × ${t}) ÷ ${total} = ${pct(eq)}. A heads-up tie counts as half a win.`,0,1)]};
    }
    function evSpot() {
        const {potBefore,bet,pot}=money(), eq=int(10,65)/100, ev=eq*(pot+bet)-bet;
        return {title:'Expected value',description:`River: pot ${potBefore} before the bet. Villain bets ${bet}; current pot ${pot}. Your equity is ${pct(eq)}.`,questions:[question('What is the EV of calling relative to folding?',ev,[eq*pot,eq*pot-bet,(1-eq)*pot-eq*bet,-ev,ev+10,ev-10],chips,()=>`${pct(eq)} × (${pot} + ${bet}) − ${bet} = ${chips(ev)}. Folding has EV 0.`,-Infinity)]};
    }
    function riverSpot() {
        // Build a fresh legal board, then choose a range containing winning and losing hands.
        let hero,board,groups,chosen,win,lose,tie;
        for(let attempt=0;attempt<40;attempt++) {
            const cards=shuffle(deck); hero=cards.slice(0,2);board=cards.slice(2,7);
            const score=findBestHand([...hero,...board]).score;
            groups=new Map();
            for(const [a,b] of pairs(cards.slice(7))) {
                const type=handType(a,b); if(!groups.has(type)) groups.set(type,{w:0,l:0,t:0});
                const result=compareScoreArrays(score,findBestHand([a,b,...board]).score);
                groups.get(type)[result>0?'w':result<0?'l':'t']++;
            }
            const wins=[...groups].filter(([,g])=>g.w>0), losses=[...groups].filter(([,g])=>g.l>0);
            if(!wins.length||!losses.length) continue;
            chosen=[...new Set([pick(wins)[0],pick(losses)[0],...shuffle([...groups.keys()]).slice(0,3)])];
            ({w:win,l:lose,t:tie}=chosen.reduce((s,k)=>{const g=groups.get(k);return {w:s.w+g.w,l:s.l+g.l,t:s.t+g.t};},{w:0,l:0,t:0}));break;
        }
        if(!chosen) return equitySpot();
        const total=win+lose+tie, eq=(win+tie/2)/total, {potBefore,bet,pot}=money(), req=bet/(pot+bet), ev=eq*(pot+bet)-bet;
        const breakdown=chosen.map(k=>{const g=groups.get(k);return `${k}: ${g.w} win / ${g.l} lose / ${g.t} tie`;}).join('; ');
        return {title:'Full river decision',hero,board,description:`6-max, heads-up on the river. Pot before bet: ${potBefore}. Villain bets ${bet}; current pot: ${pot}. Assume their entire betting range is ${chosen.join(', ')} with every legal combo equally weighted. No rake.`,questions:[
            question('How many total legal combos are in the range?',total,[total-2,total+2,total+4,total-4,win,lose],String,()=>`${breakdown}. Total = ${total}.`),
            question('How many combos do you beat outright?',win,[lose,tie,win+tie,win-2,win+2,win+4],String,()=>`${breakdown}. You beat ${win} combos.`,0,Infinity),
            question('What is your actual equity?',eq,[win/total,lose/total,(win+tie)/total,eq+.05,eq-.05],pct,()=>`(${win} + ${tie}/2) ÷ ${total} = ${pct(eq)}.`,0,1),
            question('What is your required equity?',req,[bet/pot,bet/potBefore,req+.05,req-.05],pct,()=>`${bet} ÷ (${pot} + ${bet}) = ${pct(req)}.`,0,1),
            question('What is the EV of calling?',ev,[eq*pot,eq*pot-bet,-ev,ev+10,ev-10],chips,()=>`${pct(eq)} × ${pot+bet} − ${bet} = ${chips(ev)}.`,-Infinity),
            {prompt:'What is the best decision in chip EV?',correct:Math.abs(ev)<1e-9?'Either (break-even)':ev>0?'Call':'Fold',choices:['Call','Fold','Either (break-even)'],explanation:()=>`Calling is worth ${chips(ev)}; folding is worth 0. ${Math.abs(ev)<1e-9?'Both are equal.':ev>0?'Call has higher EV.':'Fold has higher EV.'}`}
        ]};
    }
    const generators={combos:comboSpot,odds:oddsSpot,equity:equitySpot,ev:evSpot,river:riverSpot};
    if(typeof module!=='undefined' && module.exports) {module.exports={generators,countType,handType,deck};return;}
    const $=id=>document.getElementById(id);
    if(!$('trainer')) return;
    let spot,index=0,correct=0,answered=0,locked=false;
    const showCards=(id,cards)=>{$(id).innerHTML=(cards||[]).map(c=>renderCard(c)).join('');$(id).parentElement.hidden=!cards?.length;};
    function renderQuestion(){
        locked=false; const q=spot.questions[index]; $('trainer-progress').textContent=`Question ${index+1} of ${spot.questions.length}`;
        $('trainer-question').textContent=q.prompt; $('trainer-feedback').textContent=''; $('trainer-feedback').className=''; $('trainer-next').disabled=true;
        $('trainer-answers').replaceChildren();
        for(const choice of q.choices){const b=document.createElement('button');b.type='button';b.textContent=choice;b.addEventListener('click',()=>answer(choice,b));$('trainer-answers').append(b);}
        $('trainer-next').textContent=index+1===spot.questions.length?'Next spot':'Next question';
    }
    function answer(choice,button){if(locked)return;locked=true;const q=spot.questions[index],right=choice===q.correct;answered++;if(right)correct++;
        $('trainer-score').textContent=`${correct} / ${answered} correct (${Math.round(correct/answered*100)}%)`;
        for(const b of $('trainer-answers').children){b.disabled=true;if(b.textContent===q.correct)b.classList.add('trainer-correct');}
        if(!right)button.classList.add('trainer-wrong');
        $('trainer-feedback').textContent=`${right?'Correct!':'Incorrect. Answer: '+q.correct+'.'} ${q.explanation()}`;$('trainer-next').disabled=false;$('trainer-next').focus();
    }
    function nextSpot(){const mode=$('trainer-mode').value;spot=(generators[mode]||pick(Object.values(generators)))();index=0;$('trainer-title').textContent=spot.title;$('trainer-description').textContent=spot.description;showCards('trainer-hero',spot.hero);showCards('trainer-board',spot.board);renderQuestion();}
    $('trainer-next').addEventListener('click',()=>{if(!locked)return;if(index+1<spot.questions.length){index++;renderQuestion();}else nextSpot();});
    $('trainer-mode').addEventListener('change',nextSpot);$('trainer-skip').addEventListener('click',nextSpot);$('trainer-reset').addEventListener('click',()=>{correct=answered=0;$('trainer-score').textContent='0 / 0 correct';nextSpot();});
    $('toggleFourColorBtn').addEventListener('click',()=>{const enabled=$('trainer').classList.toggle('trainer-four-color');$('toggleFourColorBtn').setAttribute('aria-pressed',String(enabled));});
    nextSpot();
})();
