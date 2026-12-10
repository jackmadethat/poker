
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
    // PROCEDURAL PREFLOP OPENING RANGES
    // ==========================================

    // Simplified raise-first-in practice chart, not solver frequencies.
    // Each later position inherits the previous position's hands.
    const openingAdditions = {
        UTG: '77+ ATs+ A5s A4s KTs+ QTs+ JTs T9s AQo+ KQo',
        HJ:  '55+ A8s+ A3s A2s K9s Q9s J9s 98s AJo KJo QJo',
        CO:  '22+ A2s+ K7s+ Q8s+ J8s+ T8s+ 97s 87s 76s 65s ATo KTo QTo JTo',
        BTN: 'K2s+ Q5s+ J7s+ T7s+ 96s 86s 75s 64s 54s A2o+ K9o+ Q9o+ J9o+ T9o 98o'
    };

    function expandOpeningRange(text) {
        const result = new Set();

        for (const token of text.split(/\s+/)) {
            if (!token.endsWith('+')) {
                result.add(token);
                continue;
            }

            const base = token.slice(0, -1);
            const high = ranks.indexOf(base[0]);
            const low = ranks.indexOf(base[1]);

            if (high === low) {
                for (let i = high; i < ranks.length; i++) {
                    result.add(ranks[i] + ranks[i]);
                }
            } else {
                for (let i = low; i < high; i++) {
                    result.add(base[0] + ranks[i] + base[2]);
                }
            }
        }

        return result;
    }

    const openingRanges = {};
    let cumulativeRange = new Set();

    for (const [position, additions] of Object.entries(openingAdditions)) {
        cumulativeRange = new Set([
            ...cumulativeRange,
            ...expandOpeningRange(additions)
        ]);

        openingRanges[position] = cumulativeRange;
    }

    const cardsForType = type => pick(
        pairs(deck).filter(([a, b]) => handType(a, b) === type)
    );

    const strategyQuestion = (prompt, correct, choices, explanation) => ({
        prompt,
        correct,
        choices: shuffle(choices),
        explanation: () => explanation
    });

    function preflopRangeSpot() {
        const position = pick(Object.keys(openingRanges));
        const range = openingRanges[position];

        // Balance raise and fold questions instead of sampling only trash hands.
        const shouldOpen = pick([true, false]);
        const type = pick(allTypes.filter(t => range.has(t) === shouldOpen));
        const hero = cardsForType(type);
        const firstPosition = Object.keys(openingRanges).find(
            p => openingRanges[p].has(type)
        );

        return {
            title: 'Preflop opening ranges',
            hero,
            description:
                `6-max cash game, 100 BB effective, no antes. ` +
                `Hero is ${position}; everyone before Hero folds. ` +
                `Use the trainer's simplified raise-or-fold opening chart, ` +
                `not a mixed-frequency solver strategy.`,
            questions: [
                strategyQuestion(
                    `With ${type}, should you open or fold under this chart?`,
                    shouldOpen ? 'Raise to 2.5 BB' : 'Fold',
                    ['Raise to 2.5 BB', 'Fold', 'Open-limp 1 BB', 'Shove 100 BB'],
                    `${type} ${shouldOpen ? 'is' : 'is not'} in the ${position} ` +
                    `practice opening range. ` +
                    (firstPosition
                        ? `The earliest included position is ${firstPosition}.`
                        : 'It is outside all four practice opening ranges.') +
                    ' Real ranges vary with rake, opponents and sizing.'
                )
            ]
        };
    }


    // ==========================================
    // CONTROLLED RANDOM CARD SCENARIOS
    // ==========================================

    // A new suit permutation preserves the strategic structure of a spot.
    // Rank templates specify exact cards without duplicate-card risk.
    function makeLayout(heroCodes, boardCodes) {
        const permutedSuits = shuffle(suits);
        const decode = code => {
            const rank = rankName[code[0]] || code[0];
            const suit = permutedSuits[Number(code[1])];

            return deck.find(c => c.rank === rank && c.suit === suit);
        };

        return {
            hero: heroCodes.map(decode),
            board: boardCodes.map(decode)
        };
    }

    const cardLabel = c => rankCode(c) + ({
        Hearts: '♥', Diamonds: '♦', Clubs: '♣', Spades: '♠'
    }[c.suit]);


    // ==========================================
    // FLOP, TURN AND RIVER STRATEGY
    // ==========================================

    function postflopSpot() {
        const street = pick(['Flop', 'Turn', 'River']);
        const topic = pick(['value', 'price', 'bluff', 'texture']);
        const pot = int(4, 24) * 5;
        const bet = Math.round(pot * pick([0.5, 0.75, 1]));
        const position = pick(['CO', 'BTN']);
        let layout;
        let description;
        let q;

        if (topic === 'value') {
            // Top set on a dry flop, then the nut full house on turn/river.
            const top = pick(['A', 'K', 'Q']);
            layout = makeLayout(
                [top + '0', top + '1'],
                [top + '2', '70', '23', '71', '90'].slice(
                    0, street === 'Flop' ? 3 : street === 'Turn' ? 4 : 5
                )
            );
            description = `${street}: heads-up, Hero ${position} in position. ` +
                `Pot ${pot} chips. Villain checks and is a loose caller who ` +
                'calls a half-pot bet with worse made hands, rarely bluffs, ' +
                'and will not call a shove. Stacks are deep.';
            q = strategyQuestion(
                'Which action extracts value under these assumptions?',
                'Bet half pot for value',
                ['Bet half pot for value', 'Check solely to induce a bluff',
                    'Shove the entire deep stack', 'Bet to make better hands fold'],
                'You hold ' + (street === 'Flop' ? 'top set' : 'the nut full house') +
                '. Worse hands call the stated size, while a shove loses those calls. ' +
                'Checking to induce a bluff is unattractive against this opponent.'
            );
        } else if (topic === 'texture') {
            if (street === 'River') {
                layout = makeLayout(['A0', 'K1'], ['A2', '93', '70', '42', '21']);
                description = `River: Hero ${position}, heads-up, pot ${pot} chips. ` +
                    'Villain checks. You hold top pair, top kicker. Their range contains ' +
                    'worse aces that call a small bet; better hands never fold. ' +
                    'Assume a half-pot bet is called by more worse than better hands, ' +
                    'with no check-raises and no changes in split-pot outcomes.';
                q = strategyQuestion(
                    'Why is a half-pot bet preferable to checking in this model?',
                    'It earns additional value from worse hands',
                    ['It earns additional value from worse hands', 'It protects against the next card',
                        'It forces better hands to fold', 'It improves the rank of your hand'],
                    'On the river there are no more cards. With more worse calls than better calls ' +
                    'and no raises or other changes in outcome, betting adds value relative to checking.'
                );
            } else {
                const wet = pick([true, false]);
                layout = makeLayout(['A0', 'A1'], (wet
                    ? ['J2', 'T2', '92', '80']
                    : ['K2', '73', '20', '41']).slice(0, street === 'Flop' ? 3 : 4));
                description = `${street}: Hero ${position}, heads-up, pot ${pot} chips. ` +
                    'Villain checks. You hold an overpair. Compare this board with a dry, ' +
                    'unpaired rainbow board such as K-7-2 (and a blank turn).';
                q = strategyQuestion(
                    'What is the most important board-texture consideration?',
                    wet ? 'Many straights and flushes are possible; an overpair is vulnerable'
                        : 'Fewer immediate straight and flush combinations threaten the overpair',
                    ['Many straights and flushes are possible; an overpair is vulnerable',
                        'Fewer immediate straight and flush combinations threaten the overpair',
                        'An overpair is always the nuts', 'Board texture never affects betting'],
                    wet ? 'The connected ranks and three same-suit cards allow numerous made hands and draws. ' +
                        'Do not automatically commit an overpair on this texture.'
                        : 'The disconnected rainbow texture makes immediate straights and flushes less common ' +
                        'or impossible on this exact board. Sets and other strong hands remain possible.'
                );
            }
        } else if (topic === 'price') {
            layout = makeLayout(['A0', 'J1'], ['A2', '93', '70', '42', '21'].slice(
                0, street === 'Flop' ? 3 : street === 'Turn' ? 4 : 5
            ));
            const required = bet / (pot + 2 * bet);
            const good = pick([true, false]);
            const equity = good ? 0.55 : 0.15;
            description = `${street}: pot ${pot} before Villain bets ${bet} chips. ` +
                `Villain is all-in; Hero covers. Against the supplied opponent ` +
                `model, your showdown equity is ${pct(equity)}. No rake.`;
            q = strategyQuestion(
                'Which action maximises chip EV?',
                good ? 'Call' : 'Fold',
                ['Call', 'Fold'],
                `Required equity = ${bet} / (${pot} + 2 × ${bet}) = ${pct(required)}. ` +
                `Actual equity ${pct(equity)} gives call EV ` +
                `${chips(equity * (pot + 2 * bet) - bet)}. No further betting is possible.`
            );
        } else {
            // A high-card bluff with a specified zero showdown value model.
            layout = makeLayout(['Q0', 'J1'], ['K2', '93', '70', '42', '21'].slice(
                0, street === 'Flop' ? 3 : street === 'Turn' ? 4 : 5
            ));
            const threshold = bet / (pot + bet);
            const good = pick([true, false]);
            const foldRate = good ? 0.65 : 0.15;
            description = `${street}: pot ${pot} chips. Villain checks. ` +
                `Consider bluffing ${bet} chips. For this simplified one-bet model, ` +
                `assume Villain folds ${pct(foldRate)} of the time, you lose ` +
                'whenever called, and checking has zero EV. Ignore future betting.';
            q = strategyQuestion(
                'Which action has higher EV in this model?',
                good ? 'Bluff' : 'Check',
                ['Bluff', 'Check'],
                `Break-even fold frequency = ${bet} / (${pot} + ${bet}) = ${pct(threshold)}. ` +
                `Bluff EV = ${pct(foldRate)} × ${pot} − ${pct(1 - foldRate)} × ${bet} ` +
                `= ${chips(foldRate * pot - (1 - foldRate) * bet)}. ` +
                'On earlier streets this is a simplified model, not a full postflop solver.'
            );
        }

        return {
            title: `${street} strategy`,
            ...layout,
            description,
            questions: [q]
        };
    }


    // ==========================================
    // OUTS AND DRAW COMPLETION PROBABILITIES
    // ==========================================

    function drawsSpot() {
        if (Math.random() < 0.25) return showdownDrawSpot();

        const street = pick(['Flop', 'Turn']);
        const templates = [
            { name: 'flush draw', hero: ['A0', 'J0'], board: ['80', '30', 'K1', '62'], n: 9 },
            { name: 'open-ended straight draw', hero: ['90', '81'], board: ['72', '63', 'K0', '22'], n: 8 },
            { name: 'gutshot straight draw', hero: ['A0', 'J1'], board: ['K2', 'T3', '40', '62'], n: 4 },
            { name: 'straight or flush draw', hero: ['90', '80'], board: ['70', '60', 'K1', '22'], n: 15 }
        ];
        const t = pick(templates);
        const layout = makeLayout(t.hero, t.board.slice(0, street === 'Flop' ? 3 : 4));
        const unseen = 52 - layout.hero.length - layout.board.length;
        const n = t.n;
        const next = n / unseen;
        const byRiver = street === 'Flop'
            ? 1 - ((unseen - n) / unseen) * ((unseen - n - 1) / (unseen - 1))
            : next;

        const questions = [
            question(
                'How many distinct cards complete the named draw on the next street?',
                n,
                [4, 8, 9, 12, 15, 17, n - 1, n + 1],
                String,
                () => t.n === 15
                    ? '9 flush outs + 8 straight outs − 2 overlapping outs = 15.'
                    : `${n} unseen cards complete the ${t.name} on the next street.`,
                0, 47
            ),
            question(
                'What is the exact chance of hitting one of these outs on the next card?',
                next,
                [n / 52, n / (unseen - 1), n * 0.02, next + 0.05, next - 0.05],
                pct,
                () => `${n} / ${unseen} = ${pct(next)}. Only Hero and board cards are known.`,
                0, 1
            )
        ];

        if (street === 'Flop') {
            questions.push(question(
                'What is the exact probability of seeing at least one of these original outs by the river?',
                byRiver,
                [next, next * 2, n * 0.04, byRiver + 0.05, byRiver - 0.05],
                pct,
                () => `1 − (${unseen - n}/${unseen}) × (${unseen - n - 1}/${unseen - 1}) ` +
                    `= ${pct(byRiver)}. This counts the original outs only, not backdoor draws.`,
                0, 1
            ));
        }

        return {
            title: 'Outs and draw equity',
            ...layout,
            description: `${street}: count your ${t.name}. No opponent cards are known. ` +
                'Count cards completing the named draw, not necessarily winning outs. ' +
                'Draw completion probability is not automatically showdown equity.',
            questions
        };
    }


    // Exact showdown equity when both players' hole cards are known.
    // Enumerate every possible remaining board runout with the existing evaluator.
    function showdownDrawSpot() {
        const street = pick(['Flop', 'Turn']);
        const t = pick([
            { hero: ['A0', 'J0'], villain: ['K2', 'Q3'], board: ['K1', '80', '30', '62'] },
            { hero: ['90', '81'], villain: ['K2', 'Q3'], board: ['K0', '72', '63', '22'] },
            { hero: ['A0', 'J1'], villain: ['K0', 'K1'], board: ['K2', 'T3', '40', '62'] },
            { hero: ['90', '80'], villain: ['K2', 'K3'], board: ['K1', '70', '60', '22'] }
        ]);
        const layout = makeLayout(
            [...t.hero, ...t.villain],
            t.board.slice(0, street === 'Flop' ? 3 : 4)
        );
        const villain = layout.hero.splice(2);
        const unseen = available([...layout.hero, ...villain, ...layout.board]);
        const runouts = street === 'Flop' ? pairs(unseen) : unseen.map(c => [c]);
        let wins = 0;
        let losses = 0;
        let ties = 0;

        for (const runout of runouts) {
            const board = [...layout.board, ...runout];
            const result = compareScoreArrays(
                findBestHand([...layout.hero, ...board]).score,
                findBestHand([...villain, ...board]).score
            );

            if (result > 0) wins++;
            else if (result < 0) losses++;
            else ties++;
        }

        const total = runouts.length;
        const equity = (wins + ties / 2) / total;

        return {
            title: 'Draw equity at showdown',
            ...layout,
            description: `${street}: Villain exposes ${villain.map(cardLabel).join(' ')}. ` +
                `Both players are all-in. Of the ${total} equally likely remaining board runouts, ` +
                `Hero wins ${wins}, loses ${losses}, and ties ${ties}. No rake.`,
            questions: [
                question(
                    'What is your exact showdown equity?',
                    equity,
                    [wins / total, (wins + ties) / total, losses / total,
                        equity + 0.05, equity - 0.05],
                    pct,
                    () => `(${wins} + ${ties}/2) / ${total} = ${pct(equity)}. ` +
                        'The hand evaluator counts every possible runout, including redraws and ties.',
                    0, 1
                )
            ]
        };
    }


    // ==========================================
    // BLOCKER-BASED RIVER BLUFFS
    // ==========================================

    function blockerSpot() {
        const kind = pick(['flush', 'straight']);
        let layout;
        let alternative;
        let callingRange;
        let foldingRange;

        if (kind === 'flush') {
            layout = makeLayout(['A0', 'J1'], ['K0', '80', '30', 'Q2', '62']);
            const suit = layout.hero[0].suit;
            alternative = [deck.find(c => rankCode(c) === 'A' && c.suit === layout.hero[1].suit), layout.hero[1]];
            callingRange = ([a, b]) => a.suit === suit && b.suit === suit;
            foldingRange = ([a, b]) => ['TT', '99', '77'].includes(handType(a, b));
        } else {
            layout = makeLayout(['J0', '21'], ['T2', '93', '80', '42', 'A1']);
            alternative = [deck.find(c => rankCode(c) === '3' && c.suit === layout.hero[0].suit), layout.hero[1]];
            callingRange = ([a, b]) => ['QJs', 'QJo', 'J7s', 'J7o', '76s', '76o'].includes(handType(a, b));
            foldingRange = ([a, b]) => ['KK', '55', '44'].includes(handType(a, b));
        }

        const countRange = (hero, predicate) => pairs(available([...hero, ...layout.board]))
            .filter(predicate).length;
        const calls = countRange(layout.hero, callingRange);
        const otherCalls = countRange(alternative, callingRange);
        const folds = countRange(layout.hero, foldingRange);
        const otherFolds = countRange(alternative, foldingRange);
        const pot = int(4, 20) * 10;
        const bet = Math.round(pot * pick([0.5, 0.75, 1]));
        const foldRate = folds / (calls + folds);
        const otherRate = otherFolds / (otherCalls + otherFolds);
        const ev = foldRate * pot - (1 - foldRate) * bet;
        const altEV = otherRate * pot - (1 - otherRate) * bet;
        const heroText = layout.hero.map(cardLabel).join(' ');
        const otherText = alternative.map(cardLabel).join(' ');

        return {
            title: 'Blocker-based bluffing',
            ...layout,
            description: `River, pot ${pot} chips, proposed bluff ${bet}. ` +
                (kind === 'flush'
                    ? `Villain calls with any two ${layout.hero[0].suit.toLowerCase()} ` +
                        'and folds TT, 99, 77. '
                    : 'Villain calls with QJ, J7, 76 (suited or offsuit) and folds KK, 55, 44. ') +
                `These are the entire equally weighted range; all other hands excluded. ` +
                `Compare Hero ${heroText} against alternative ${otherText}. ` +
                'For the bluff model, assume zero equity when called and zero check EV.',
            questions: [
                question(
                    'How many legal calling combinations remain against your displayed hand?',
                    calls,
                    [otherCalls, calls - 4, calls + 4, calls - 1, calls + 1],
                    String,
                    () => `${heroText} leaves ${calls} calling combos; ${otherText} leaves ${otherCalls}. ` +
                        'Exclude every board and Hero card before counting.',
                    0, Infinity
                ),
                strategyQuestion(
                    'Which hand has the higher bluff EV under the supplied model (even if both bluffs lose)?',
                    ev > altEV ? heroText : otherText,
                    [heroText, otherText, 'Both have equal bluff EV'],
                    `${heroText}: ${folds} folds / ${calls} calls, EV ${chips(ev)}. ` +
                    `${otherText}: ${otherFolds} folds / ${otherCalls} calls, EV ${chips(altEV)}. ` +
                    'Blocking calls without blocking folds improves bluff EV. A better blocker does not guarantee a profitable bluff.'
                ),
                strategyQuestion(
                    'Should you bluff with the displayed hand or check in this model?',
                    Math.abs(ev) < 1e-9 ? 'Either (break-even)' : ev > 0 ? 'Bluff' : 'Check',
                    ['Bluff', 'Check', 'Either (break-even)'],
                    `Fold frequency ${folds}/${calls + folds} = ${pct(foldRate)}; ` +
                    `break-even frequency ${pct(bet / (pot + bet))}. Bluff EV ${chips(ev)} versus check EV 0.`
                )
            ]
        };
    }


    // ==========================================
    // QUIZ MODE REGISTRATION
    // ==========================================

    const generators = {
        preflop: preflopSpot,
        preflopRanges: preflopRangeSpot,
        postflop: postflopSpot,
        draws: drawsSpot,
        blockers: blockerSpot,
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
