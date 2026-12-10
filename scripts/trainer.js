
// Poker trainer: independent of the live game state.
(() => {
    'use strict';

    const ranks = ['2','3','4','5','6','7','8','9','T','J','Q','K','A'];
    const suits = ['Hearts','Diamonds','Clubs','Spades'];
    const rankName = {T:'10', J:'Jack', Q:'Queen', K:'King', A:'Ace'};

    const deck = ranks.flatMap(r =>
        suits.map(suit => ({
            rank: rankName[r] || r,
            suit
        }))
    );

    const key = c => `${c.rank}:${c.suit}`;

    const shuffle = a => {
        a = [...a];

        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }

        return a;
    };

    const pick = a => a[Math.floor(Math.random() * a.length)];
    const int = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
    const pct = n => `${(n * 100).toFixed(1)}%`;
    const chips = n => `${n >= 0 ? '+' : ''}${n.toFixed(1)} chips`;

    const rankCode = c => ({
        '10': 'T',
        Jack: 'J',
        Queen: 'Q',
        King: 'K',
        Ace: 'A'
    }[c.rank] || c.rank);

    const handType = (a, b) => {
        const x = rankCode(a);
        const y = rankCode(b);

        return x === y
            ? x + y
            : [x, y]
                .sort((m, n) => ranks.indexOf(n) - ranks.indexOf(m))
                .join('') + (a.suit === b.suit ? 's' : 'o');
    };

    const pairs = cards =>
        cards.flatMap((a, i) =>
            cards.slice(i + 1).map(b => [a, b])
        );

    const allTypes = [
        ...new Set(
            pairs(deck).map(([a, b]) => handType(a, b))
        )
    ];

    const available = known => {
        const blocked = new Set(known.map(key));

        return deck.filter(c => !blocked.has(key(c)));
    };

    const countType = (type, known) =>
        pairs(available(known))
            .filter(([a, b]) => handType(a, b) === type)
            .length;


    // ==========================================
    // MULTIPLE CHOICE GENERATION
    // ==========================================

    const options = (
        answer,
        candidates,
        format,
        min = 0,
        max = Infinity
    ) => {
        const correct = format(answer);
        const values = new Set([correct]);

        for (const n of shuffle(candidates)) {
            if (
                Number.isFinite(n) &&
                n >= min &&
                n <= max
            ) {
                values.add(format(n));
            }

            if (values.size === 4) break;
        }

        for (let i = 1; values.size < 4; i++) {
            const increment = max === 1 ? 0.05 : 1;
            const n = answer + i * increment;

            if (n <= max) {
                values.add(format(n));
            } else if (answer - i * increment >= min) {
                values.add(format(answer - i * increment));
            }
        }

        return {
            correct,
            choices: shuffle([...values])
        };
    };

    const question = (
        prompt,
        answer,
        candidates,
        format,
        explanation,
        min = 0,
        max = Infinity
    ) => ({
        prompt,
        explanation,
        ...options(answer, candidates, format, min, max)
    });

    const money = () => {
        const potBefore = int(4, 40) * 10;
        const bet = int(2, Math.floor(potBefore / 5)) * 5;

        return {
            potBefore,
            bet,
            pot: potBefore + bet
        };
    };


    // ==========================================
    // COMBO COUNTING
    // ==========================================

    function comboSpot() {
        const type = pick(allTypes);
        const known = shuffle(deck).slice(0, pick([0, 2, 7]));
        const n = countType(type, known);

        return {
            title: 'Combination counting',
            hero: known.slice(0, 2),
            board: known.slice(2),

            description:
                `Count the legal combinations of ${type}. ` +
                `${known.length
                    ? 'Exclude every visible card.'
                    : 'No cards are known.'} ` +
                `${type.length === 2
                    ? 'Pocket pair.'
                    : type.endsWith('s')
                        ? 'Suited only.'
                        : 'Offsuit only.'}`,

            questions: [
                question(
                    `How many ${type} combinations remain?`,
                    n,
                    [0, 1, 2, 3, 4, 6, 8, 9, 12, 16, n - 1, n + 1],
                    String,

                    () => {
                        const a = type[0];
                        const b = type[1];
                        const left = available(known);

                        const x = left.filter(
                            c => rankCode(c) === a
                        ).length;

                        const y = left.filter(
                            c => rankCode(c) === b
                        ).length;

                        const suited = suits.filter(s =>
                            left.some(c =>
                                rankCode(c) === a && c.suit === s
                            ) &&
                            left.some(c =>
                                rankCode(c) === b && c.suit === s
                            )
                        ).length;

                        if (a === b) {
                            return `${x} cards remain of rank ${a}. ` +
                                `${x} × (${x} − 1) ÷ 2 = ${n}.`;
                        }

                        if (type.endsWith('s')) {
                            return `${suited} suits have both ranks available, ` +
                                `so ${n} suited combos remain.`;
                        }

                        return `${x} × ${y} = ${x * y} total combos. ` +
                            `Subtract ${suited} suited combos = ${n} offsuit combos.`;
                    },

                    0,
                    16
                )
            ]
        };
    }


    // ==========================================
    // REQUIRED EQUITY / POT ODDS
    // ==========================================

    function oddsSpot() {
        const {potBefore, bet, pot} = money();
        const req = bet / (pot + bet);

        return {
            title: 'Required equity',

            description:
                `On the river, the pot is ${potBefore} chips ` +
                `before your opponent bets ${bet}. ` +
                `The pot is now ${pot}. Calling costs ${bet}.`,

            questions: [
                question(
                    'What equity do you need to break even on a call?',
                    req,

                    [
                        bet / pot,
                        bet / potBefore,
                        pot / (pot + bet),
                        req + 0.05,
                        req - 0.05
                    ],

                    pct,

                    () =>
                        `${bet} ÷ (${pot} + ${bet}) = ${pct(req)}. ` +
                        `Include your call in the final pot.`,

                    0,
                    1
                )
            ]
        };
    }


    // ==========================================
    // ACTUAL EQUITY
    // ==========================================

    function equitySpot() {
        const w = int(2, 25);
        const l = int(3, 35);
        const t = int(0, 5);

        const total = w + l + t;
        const eq = (w + t / 2) / total;

        return {
            title: 'Actual equity',

            description:
                `Your opponent has ${w} combinations you beat, ` +
                `${l} that beat you, and ${t} that tie. ` +
                `All combinations are equally likely.`,

            questions: [
                question(
                    'What is your actual equity?',
                    eq,

                    [
                        w / total,
                        (w + t) / total,
                        w / (w + l),
                        l / total,
                        eq + 0.08,
                        eq - 0.08
                    ],

                    pct,

                    () =>
                        `(${w} + 0.5 × ${t}) ÷ ${total} = ${pct(eq)}. ` +
                        `A heads-up tie counts as half a win.`,

                    0,
                    1
                )
            ]
        };
    }


    // ==========================================
    // EXPECTED VALUE
    // ==========================================

    function evSpot() {
        const {potBefore, bet, pot} = money();
        const eq = int(10, 65) / 100;
        const ev = eq * (pot + bet) - bet;

        return {
            title: 'Expected value',

            description:
                `River: pot ${potBefore} before the bet. ` +
                `Villain bets ${bet}; current pot ${pot}. ` +
                `Your equity is ${pct(eq)}.`,

            questions: [
                question(
                    'What is the EV of calling relative to folding?',
                    ev,

                    [
                        eq * pot,
                        eq * pot - bet,
                        (1 - eq) * pot - eq * bet,
                        -ev,
                        ev + 10,
                        ev - 10
                    ],

                    chips,

                    () =>
                        `${pct(eq)} × (${pot} + ${bet}) − ${bet} ` +
                        `= ${chips(ev)}. Folding has EV 0.`,

                    -Infinity
                )
            ]
        };
    }


    // ==========================================
    // FULL RIVER DECISIONS
    // ==========================================

    function riverSpot() {
        let hero;
        let board;
        let groups;
        let chosen;
        let win;
        let lose;
        let tie;

        for (let attempt = 0; attempt < 40; attempt++) {
            const cards = shuffle(deck);

            hero = cards.slice(0, 2);
            board = cards.slice(2, 7);

            const score = findBestHand([
                ...hero,
                ...board
            ]).score;

            groups = new Map();

            for (const [a, b] of pairs(cards.slice(7))) {
                const type = handType(a, b);

                if (!groups.has(type)) {
                    groups.set(type, {
                        w: 0,
                        l: 0,
                        t: 0
                    });
                }

                const result = compareScoreArrays(
                    score,
                    findBestHand([a, b, ...board]).score
                );

                groups.get(type)[
                    result > 0 ? 'w' :
                    result < 0 ? 'l' : 't'
                ]++;
            }

            const wins = [...groups].filter(([, g]) => g.w > 0);
            const losses = [...groups].filter(([, g]) => g.l > 0);

            if (!wins.length || !losses.length) continue;

            chosen = [
                ...new Set([
                    pick(wins)[0],
                    pick(losses)[0],
                    ...shuffle([...groups.keys()]).slice(0, 3)
                ])
            ];

            ({
                w: win,
                l: lose,
                t: tie
            } = chosen.reduce((s, k) => {
                const g = groups.get(k);

                return {
                    w: s.w + g.w,
                    l: s.l + g.l,
                    t: s.t + g.t
                };
            }, {
                w: 0,
                l: 0,
                t: 0
            }));

            break;
        }

        if (!chosen) return equitySpot();

        const total = win + lose + tie;
        const eq = (win + tie / 2) / total;

        const {potBefore, bet, pot} = money();

        const req = bet / (pot + bet);
        const ev = eq * (pot + bet) - bet;

        const breakdown = chosen.map(k => {
            const g = groups.get(k);

            return `${k}: ${g.w} win / ${g.l} lose / ${g.t} tie`;
        }).join('; ');

        return {
            title: 'Full river decision',
            hero,
            board,

            description:
                `6-max, heads-up on the river. ` +
                `Pot before bet: ${potBefore}. ` +
                `Villain bets ${bet}; current pot: ${pot}. ` +
                `Assume their entire betting range is ${chosen.join(', ')} ` +
                `with every legal combo equally weighted. No rake.`,

            questions: [
                question(
                    'How many total legal combos are in the range?',
                    total,
                    [total - 2, total + 2, total + 4, total - 4, win, lose],
                    String,
                    () => `${breakdown}. Total = ${total}.`
                ),

                question(
                    'How many combos do you beat outright?',
                    win,
                    [lose, tie, win + tie, win - 2, win + 2, win + 4],
                    String,
                    () => `${breakdown}. You beat ${win} combos.`,
                    0,
                    Infinity
                ),

                question(
                    'What is your actual equity?',
                    eq,
                    [
                        win / total,
                        lose / total,
                        (win + tie) / total,
                        eq + 0.05,
                        eq - 0.05
                    ],
                    pct,
                    () => `(${win} + ${tie}/2) ÷ ${total} = ${pct(eq)}.`,
                    0,
                    1
                ),

                question(
                    'What is your required equity?',
                    req,
                    [
                        bet / pot,
                        bet / potBefore,
                        req + 0.05,
                        req - 0.05
                    ],
                    pct,
                    () => `${bet} ÷ (${pot} + ${bet}) = ${pct(req)}.`,
                    0,
                    1
                ),

                question(
                    'What is the EV of calling?',
                    ev,
                    [
                        eq * pot,
                        eq * pot - bet,
                        -ev,
                        ev + 10,
                        ev - 10
                    ],
                    chips,
                    () => `${pct(eq)} × ${pot + bet} − ${bet} = ${chips(ev)}.`,
                    -Infinity
                ),

                {
                    prompt: 'What is the best decision in chip EV?',

                    correct: Math.abs(ev) < 1e-9
                        ? 'Either (break-even)'
                        : ev > 0 ? 'Call' : 'Fold',

                    choices: [
                        'Call',
                        'Fold',
                        'Either (break-even)'
                    ],

                    explanation: () =>
                        `Calling is worth ${chips(ev)}; folding is worth 0. ` +
                        `${Math.abs(ev) < 1e-9
                            ? 'Both are equal.'
                            : ev > 0
                                ? 'Call has higher EV.'
                                : 'Fold has higher EV.'}`
                }
            ]
        };
    }


    // ==========================================
    // PREFLOP STRATEGY
    // ==========================================

    function preflopSpot() {

        const scenarios = [

            // 01 - Premium opening hands

            {
                pos: ['UTG', 'HJ', 'CO', 'BTN'],
                hands: ['AA', 'KK', 'QQ', 'AKs', 'AKo'],

                action:
                    'Everyone before you has folded. No limpers.',

                ask:
                    'What is the standard opening action?',

                choices: [
                    'Raise to 2.5 BB',
                    'Open-limp for 1 BB',
                    'Fold',
                    'Open-shove 100 BB'
                ],

                answer: 'Raise to 2.5 BB',

                why:
                    'Premium hands should normally enter an unopened pot ' +
                    'with a raise, building value and avoiding unnecessary ' +
                    'multiway pots. A 2.5 BB open is a reasonable baseline.'
            },


            // 02 - Weak early-position hands

            {
                pos: ['UTG', 'HJ'],
                hands: ['72o', '83o', '94o', 'T3o', 'J2o'],

                action:
                    'Everyone before you has folded. No limpers.',

                ask:
                    'What is the best baseline action?',

                choices: [
                    'Fold',
                    'Raise to 2.5 BB',
                    'Open-limp for 1 BB',
                    'Open-shove 100 BB'
                ],

                answer: 'Fold',

                why:
                    'Weak disconnected offsuit hands have poor playability ' +
                    'and equity realization, especially from early position ' +
                    'with several players still to act.'
            },


            // 03 - Button opening ranges

            {
                pos: ['BTN'],
                hands: ['K9s', 'Q9s', 'J9s', 'T8s', '98s', 'A5s'],

                action:
                    'Everyone has folded to you. Both blinds are typical opponents.',

                ask:
                    'What is the standard first-in action?',

                choices: [
                    'Raise to 2.5 BB',
                    'Fold',
                    'Open-limp for 1 BB',
                    'Open-shove 100 BB'
                ],

                answer: 'Raise to 2.5 BB',

                why:
                    'The button can open a wider range because only two ' +
                    'players remain and you will have position after the flop. ' +
                    'These suited hands have useful playability.'
            },


            // 04 - Value 3-betting in position

            {
                pos: ['BTN', 'CO'],
                hands: ['AA', 'KK'],

                action:
                    'UTG opens to 2.5 BB. Everyone between you and UTG folds.',

                ask:
                    'What is the standard value action?',

                choices: [
                    '3-bet to about 8 BB',
                    'Fold',
                    'Call as your default strategy',
                    'Shove 100 BB'
                ],

                answer: '3-bet to about 8 BB',

                why:
                    'AA and KK are premium value three-bets against an ' +
                    'ordinary opening range. A roughly three-times raise ' +
                    'in position builds the pot without requiring an oversized shove.'
            },


            // 05 - Value 3-betting out of position

            {
                pos: ['SB', 'BB'],
                hands: ['AA', 'KK'],

                action:
                    'BTN opens to 2.5 BB after the earlier positions fold. ' +
                    'If you are BB, SB has folded; if you are SB, BB is still to act.',

                ask:
                    'What is the standard value action out of position?',

                choices: [
                    '3-bet to about 11 BB',
                    'Fold',
                    'Call as your default strategy',
                    'Shove 100 BB'
                ],

                answer: '3-bet to about 11 BB',

                why:
                    'Premium pairs want to build a pot against a wide button range. ' +
                    'A larger out-of-position three-bet helps reduce the ' +
                    'positional advantage of the opener.'
            },


            // 06 - Folding weak hands in the big blind

            {
                pos: ['BB'],
                hands: ['72o', '83o', '92o', 'T3o'],

                action:
                    'A tight UTG player opens to 4 BB. Everyone else folds. ' +
                    'Calling costs another 3 BB.',

                ask:
                    'What is the best baseline action?',

                choices: [
                    'Fold',
                    'Call 3 BB',
                    '3-bet for value',
                    'Shove 100 BB'
                ],

                answer: 'Fold',

                why:
                    'Having posted a blind does not obligate you to defend. ' +
                    'These weak hands perform poorly against a tight opening ' +
                    'range, especially versus a large raise.'
            },


            // 07 - Big blind defence

            {
                pos: ['BB'],
                hands: ['98s', 'T9s', 'JTs', 'QJs'],

                action:
                    'BTN min-raises to 2 BB with a wide range; SB folds. ' +
                    'Calling costs 1 BB. Assume no rake.',

                ask:
                    'Which passive action is preferable to folding ' +
                    'if you choose not to 3-bet?',

                choices: [
                    'Call 1 BB',
                    'Fold'
                ],

                answer: 'Call 1 BB',

                why:
                    'You need only 1 / 4.5 = 22.2% raw equity for an immediate call. ' +
                    'Suited connected hands generally have enough equity and ' +
                    'playability against a wide button range at this price. ' +
                    'Some may also be mixed three-bets.'
            },


            // 08 - Bluff 3-betting with blockers

            {
                pos: ['BTN'],
                hands: ['A5s', 'A4s', 'A3s'],

                action:
                    'CO opens to 2.5 BB. You are considering a light 3-bet.',

                ask:
                    'Why can this hand make a useful 3-bet bluff candidate?',

                choices: [
                    'It blocks strong Ax hands and has suited wheel potential',
                    'It blocks all pocket pairs',
                    'It is ahead of every calling hand',
                    'It guarantees a fold'
                ],

                answer:
                    'It blocks strong Ax hands and has suited wheel potential',

                why:
                    'Holding an ace reduces combinations of AA and strong Ax hands. ' +
                    'Suited wheel aces retain flush and straight potential when called. ' +
                    'This is a candidate, not a mandatory three-bet.'
            },


            // 09 - Set mining and implied odds

            {
                pos: ['BTN', 'CO'],
                hands: ['22', '33', '44', '55'],

                action:
                    'A tight UTG player opens. You are considering calling ' +
                    'solely to flop a set.',

                ask:
                    'Which factor makes set mining less attractive?',

                choices: [
                    'A short effective stack',
                    'A deep effective stack',
                    'A small opening raise',
                    'An opponent likely to pay off strong hands'
                ],

                answer: 'A short effective stack',

                why:
                    'A pocket pair flops at least a set about 11.8% of the time. ' +
                    'Short effective stacks limit the potential payoff, ' +
                    'reducing implied odds.'
            },


            // 10 - Positional awareness

            {
                pos: ['BTN'],
                hands: ['KJo', 'QTo', 'J9o'],

                action:
                    'You are comparing an unopened button spot ' +
                    'with an unopened UTG spot.',

                ask:
                    'Why can you generally open more hands on the button?',

                choices: [
                    'Fewer players remain and you have postflop position',
                    'Your cards gain raw showdown equity',
                    'The blinds are smaller on the button',
                    'You always act first after the flop'
                ],

                answer:
                    'Fewer players remain and you have postflop position',

                why:
                    'Late position reduces the chance of facing a stronger ' +
                    'hand behind and improves information and equity realization ' +
                    'after the flop.'
            },


            // 11 - Value 4-betting

            {
                pos: ['CO'],
                hands: ['AA', 'KK'],

                action:
                    'You open to 2.5 BB. BTN 3-bets to 8 BB. Both blinds fold.',

                ask:
                    'What is the standard aggressive value response?',

                choices: [
                    '4-bet to about 22 BB',
                    'Fold',
                    'Min-raise to 9 BB',
                    'Call solely to flop a set'
                ],

                answer: '4-bet to about 22 BB',

                why:
                    'AA and KK are strong enough to build a large preflop pot ' +
                    'against a normal three-betting range. Out of position, ' +
                    'a 4-bet around 22 BB is a reasonable baseline, though ' +
                    'calling can also be used in mixed strategies.'
            },


            // 12 - Facing a tight 3-bet

            {
                pos: ['CO'],
                hands: ['KJo', 'QTo', 'JTo'],

                action:
                    'You open to 2.5 BB. A very tight BTN opponent ' +
                    '3-bets to 11 BB with an assumed range of QQ+, AK. ' +
                    'Both blinds fold.',

                ask:
                    'What is the best baseline response?',

                choices: [
                    'Fold',
                    'Call 8.5 BB',
                    '4-bet for value',
                    'Shove 100 BB'
                ],

                answer: 'Fold',

                why:
                    'These hands are frequently dominated by this unusually ' +
                    'tight range. The large sizing and positional disadvantage ' +
                    'make continuing unattractive. Your earlier raise is a sunk cost.'
            },


            // 13 - Isolation raising against limpers

            {
                pos: ['BTN'],
                hands: ['AA', 'KK', 'QQ', 'AKs'],

                action:
                    'Two players limp for 1 BB each before you. ' +
                    'The blinds are still to act.',

                ask:
                    'What is the standard value action?',

                choices: [
                    'Raise to about 5 BB',
                    'Fold',
                    'Overlimp as the default',
                    'Shove 100 BB'
                ],

                answer: 'Raise to about 5 BB',

                why:
                    'A value isolation raise builds the pot with a premium hand ' +
                    'and can reduce the number of opponents. Increasing the size ' +
                    'for limpers is a reasonable baseline, although exact sizing ' +
                    'depends on the table.'
            },


            // 14 - Short-stack strategy

            {
                pos: ['BTN'],
                hands: ['AA', 'KK'],

                action:
                    'CO opens to 2.5 BB and you hold a premium pair. ' +
                    'Assume effective stacks of only 5 BB, not 100 BB.',

                short: true,

                ask:
                    'What is the clearest value action?',

                choices: [
                    'Shove 5 BB',
                    'Fold',
                    'Call with the intention of folding every flop',
                    'Raise to 12 BB'
                ],

                answer: 'Shove 5 BB',

                why:
                    'At five effective blinds there is little room for postflop ' +
                    'manoeuvring. A premium pair can comfortably commit the ' +
                    'effective stack. A raise to 12 BB is not possible.'
            }
        ];


        // Randomly select a scenario and compatible hole cards.

        const s = pick(scenarios);
        const type = pick(s.hands);

        const hero = shuffle(
            pairs(deck).filter(
                ([a, b]) => handType(a, b) === type
            )
        )[0];

        return {
            title: 'Preflop strategy',
            hero,

            description:
                `6-max no-limit Hold'em cash game. ` +
                `${s.short ? '5' : '100'} BB effective, ` +
                `blinds 0.5/1 BB, no antes. ` +
                `Assume ordinary opponents and no unusual reads unless stated. ` +
                `Hero: ${pick(s.pos)} (${type}). ${s.action}`,

            questions: [
                {
                    prompt: s.ask,
                    correct: s.answer,
                    choices: shuffle(s.choices),
                    explanation: () => s.why
                }
            ]
        };
    }


    // ==========================================
    // QUIZ MODE REGISTRATION
    // ==========================================

    const generators = {
        preflop: preflopSpot,
        combos: comboSpot,
        odds: oddsSpot,
        equity: equitySpot,
        ev: evSpot,
        river: riverSpot
    };


    // Allow Node.js testing.

    if (
        typeof module !== 'undefined' &&
        module.exports
    ) {
        module.exports = {
            generators,
            countType,
            handType,
            deck
        };

        return;
    }


    // ==========================================
    // INTERFACE AND GAME STATE
    // ==========================================

    const $ = id => document.getElementById(id);

    if (!$('trainer')) return;

    let spot;
    let index = 0;
    let correct = 0;
    let answered = 0;
    let locked = false;


    // Render cards using the existing card renderer.

    const showCards = (id, cards) => {
        $(id).innerHTML = (cards || [])
            .map(c => renderCard(c))
            .join('');

        $(id).parentElement.hidden = !cards?.length;
    };


    // ==========================================
    // RENDER CURRENT QUESTION
    // ==========================================

    function renderQuestion() {
        locked = false;

        const q = spot.questions[index];

        $('trainer-progress').textContent =
            `Question ${index + 1} of ${spot.questions.length}`;

        $('trainer-question').textContent = q.prompt;

        $('trainer-feedback').textContent = '';
        $('trainer-feedback').className = '';

        $('trainer-next').disabled = true;

        $('trainer-answers').replaceChildren();

        for (const choice of q.choices) {
            const b = document.createElement('button');

            b.type = 'button';
            b.textContent = choice;

            b.addEventListener('click', () => answer(choice, b));

            $('trainer-answers').append(b);
        }

        $('trainer-next').textContent =
            index + 1 === spot.questions.length
                ? 'Next spot'
                : 'Next question';
    }


    // ==========================================
    // PROCESS SELECTED ANSWER
    // ==========================================

    function answer(choice, button) {
        if (locked) return;

        locked = true;

        const q = spot.questions[index];
        const right = choice === q.correct;

        answered++;

        if (right) correct++;

        $('trainer-score').textContent =
            `${correct} / ${answered} correct ` +
            `(${Math.round(correct / answered * 100)}%)`;

        for (const b of $('trainer-answers').children) {
            b.disabled = true;

            if (b.textContent === q.correct) {
                b.classList.add('trainer-correct');
            }
        }

        if (!right) {
            button.classList.add('trainer-wrong');
        }

        $('trainer-feedback').textContent =
            `${right
                ? 'Correct!'
                : 'Incorrect. Answer: ' + q.correct + '.'} ` +
            `${q.explanation()}`;

        $('trainer-next').disabled = false;
        $('trainer-next').focus();
    }


    // ==========================================
    // GENERATE NEXT SCENARIO
    // ==========================================

    function nextSpot() {
        const mode = $('trainer-mode').value;

        spot = (
            generators[mode] ||
            pick(Object.values(generators))
        )();

        index = 0;

        $('trainer-title').textContent = spot.title;
        $('trainer-description').textContent = spot.description;

        showCards('trainer-hero', spot.hero);
        showCards('trainer-board', spot.board);

        renderQuestion();
    }


    // ==========================================
    // EVENT LISTENERS
    // ==========================================

    $('trainer-next').addEventListener('click', () => {
        if (!locked) return;

        if (index + 1 < spot.questions.length) {
            index++;
            renderQuestion();
        } else {
            nextSpot();
        }
    });


    // Change training mode.

    $('trainer-mode').addEventListener('change', nextSpot);


    // Skip current scenario.

    $('trainer-skip').addEventListener('click', nextSpot);


    // Reset score.

    $('trainer-reset').addEventListener('click', () => {
        correct = 0;
        answered = 0;

        $('trainer-score').textContent = '0 / 0 correct';

        nextSpot();
    });


    // Toggle four-colour deck.

    $('toggleFourColorBtn').addEventListener('click', () => {
        const enabled = $('trainer').classList.toggle(
            'trainer-four-color'
        );

        $('toggleFourColorBtn').setAttribute(
            'aria-pressed',
            String(enabled)
        );
    });


    // ==========================================
    // INITIALISE TRAINER
    // ==========================================

    nextSpot();

})();
