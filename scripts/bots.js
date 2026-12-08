const BOT_RANK_VALUES = rankValues;

const clamp = (value, min, max) => {
    return Math.max(min, Math.min(max, value));
};

const randomBetween = (min, max) => {
    return min + Math.random() * (max - min);
};

const getBotHoleCards = (player) => {
    return getSeat(player.seat).hand || [];
};

const getBotPersonality = (player) => {
    const profiles = {
        1: { aggression: 0.85, looseness: 0.35, bluff: 0.08 },
        2: { aggression: 1.10, looseness: 0.55, bluff: 0.16 },
        3: { aggression: 0.70, looseness: 0.25, bluff: 0.05 },
        5: { aggression: 1.25, looseness: 0.65, bluff: 0.22 },
        6: { aggression: 0.95, looseness: 0.45, bluff: 0.12 }
    };

    return profiles[player.seat] || {
        aggression: 1,
        looseness: 0.45,
        bluff: 0.1
    };
};

const getPreflopStrength = (holeCards) => {
    if (!holeCards || holeCards.length < 2) {
        return 0;
    }

    const [cardA, cardB] = holeCards;

    const rankA = BOT_RANK_VALUES[cardA.rank];
    const rankB = BOT_RANK_VALUES[cardB.rank];

    const high = Math.max(rankA, rankB);
    const low = Math.min(rankA, rankB);

    const isPair = rankA === rankB;
    const isSuited = cardA.suit === cardB.suit;
    const gap = high - low;

    let strength = 0;

    if (isPair) {
        strength = 42 + high * 3.4;

        if (high >= 10) {
            strength += 6;
        }

        return clamp(strength, 0, 100);
    }

    strength += high * 3.4;
    strength += low * 1.35;

    if (isSuited) {
        strength += 8;
    }

    if (gap === 1) {
        strength += 7;
    } else if (gap === 2) {
        strength += 4;
    } else if (gap === 3) {
        strength += 1;
    } else if (gap >= 5) {
        strength -= 8;
    }

    if (high === 14) {
        strength += 8;
    }

    if (high >= 12 && low >= 10) {
        strength += 5;
    }

    if (high <= 9 && low <= 5 && !isSuited) {
        strength -= 12;
    }

    return clamp(strength, 0, 100);
};

const getFlushDrawScore = (cards) => {
    const suitCounts = {};

    cards.forEach(card => {
        suitCounts[card.suit] = (suitCounts[card.suit] || 0) + 1;
    });

    const maxSuitCount = Math.max(...Object.values(suitCounts));

    if (maxSuitCount >= 5) return 0;
    if (maxSuitCount === 4) return 13;
    if (maxSuitCount === 3 && deck.inPlay.length === 3) return 3;

    return 0;
};

const getStraightDrawScore = (cards) => {
    const values = [...new Set(cards.map(card => BOT_RANK_VALUES[card.rank]))];

    if (values.includes(14)) {
        values.push(1);
    }

    values.sort((a, b) => a - b);

    let bestRun = 1;
    let currentRun = 1;

    for (let i = 1; i < values.length; i++) {
        if (values[i] === values[i - 1] + 1) {
            currentRun++;
            bestRun = Math.max(bestRun, currentRun);
        } else if (values[i] !== values[i - 1]) {
            currentRun = 1;
        }
    }

    if (bestRun >= 5) return 0;
    if (bestRun === 4) return 10;
    if (bestRun === 3 && deck.inPlay.length === 3) return 2;

    return 0;
};

const getPostflopStrength = (player) => {
    const holeCards = getBotHoleCards(player);
    const allCards = [...holeCards, ...deck.inPlay];

    if (allCards.length < 5) {
        return getPreflopStrength(holeCards);
    }

    const bestHand = findBestHand(allCards);

    if (!bestHand) {
        return 0;
    }

    const categoryScores = {
        8: 100, // straight flush
        7: 96,  // four of a kind
        6: 90,  // full house
        5: 82,  // flush
        4: 76,  // straight
        3: 64,  // trips
        2: 52,  // two pair
        1: 36,  // one pair
        0: 18   // high card
    };

    let strength = categoryScores[bestHand.category] || 0;

    const kickerScore = bestHand.score
        .slice(1)
        .reduce((total, value, index) => {
            return total + value / (index + 4);
        }, 0);

    strength += kickerScore;

    if (deck.inPlay.length < 5 && bestHand.category < 4) {
        strength += getFlushDrawScore(allCards);
        strength += getStraightDrawScore(allCards);
    }

    return clamp(strength, 0, 100);
};

const getAmountToCall = (player) => {
    return getCallAmount(player);
};

const getPotOddsPressure = (amountToCall) => {
    if (amountToCall <= 0) {
        return 0;
    }

    return amountToCall / Math.max(1, pot + amountToCall);
};

const getPlayersStillInHand = () => {
    return players.filter(player => !player.folded).length;
};

const getBotRaiseAmount = (player, strength, amountToCall, personality) => {
    const remainingAfterCall = player.chips - amountToCall;

    if (remainingAfterCall <= 0) {
        return 0;
    }

    const requiredRaise = getMinimumRaiseAmount();

    let raiseSize;

    if (strength >= 88) {
        raiseSize = pot * randomBetween(0.65, 1.05) * personality.aggression;
    } else if (strength >= 72) {
        raiseSize = pot * randomBetween(0.45, 0.75) * personality.aggression;
    } else if (strength >= 58) {
        raiseSize = pot * randomBetween(0.30, 0.55) * personality.aggression;
    } else {
        raiseSize = pot * randomBetween(0.25, 0.45) * personality.aggression;
    }

    raiseSize = Math.round(raiseSize / 10) * 10;
    raiseSize = Math.max(requiredRaise, raiseSize);

    return clamp(raiseSize, 0, remainingAfterCall);
};

const shouldBotBluff = (player, strength, personality, amountToCall) => {
    if (amountToCall > BBval * 2) {
        return false;
    }

    if (strength > 45) {
        return false;
    }

    const activeCount = getPlayersStillInHand();

    const bluffChance = personality.bluff / Math.max(1, activeCount - 1);

    return Math.random() < bluffChance;
};

const getBotAction = (player, gameState) => {
    const personality = getBotPersonality(player);

    const amountToCall = getAmountToCall(player);
    const potOddsPressure = getPotOddsPressure(amountToCall);

    const street = gameState.currentStreet;

    const rawStrength = street === 'preflop'
        ? getPreflopStrength(getBotHoleCards(player))
        : getPostflopStrength(player);

    const randomness = randomBetween(-5, 5);

    const strength = clamp(
        rawStrength + randomness + personality.looseness * 8,
        0,
        100
    );

    const callThreshold = clamp(
        22 + potOddsPressure * 85 - personality.looseness * 12,
        12,
        75
    );

    const raiseThreshold = street === 'preflop'
        ? clamp(72 - personality.aggression * 8, 58, 82)
        : clamp(68 - personality.aggression * 7, 52, 82);

    if (player.chips <= 0 || player.allIn) {
        return {
            action: 'check',
            amount: 0
        };
    }

    // Short all-in did not reopen action.
    // This bot may call/fold/check, but cannot raise.
    if (isRaiseLocked(player) || getActionablePlayers().length < 2) {
        if (amountToCall <= 0) {
            return {
                action: 'check',
                amount: 0
            };
        }

        if (strength < callThreshold) {
            return {
                action: 'fold',
                amount: 0
            };
        }

        return {
            action: 'call',
            amount: amountToCall
        };
    }

    if (amountToCall === 0) {
        if (
            strength >= raiseThreshold ||
            shouldBotBluff(player, strength, personality, amountToCall)
        ) {
            const raiseAmount = getBotRaiseAmount(
                player,
                strength,
                amountToCall,
                personality
            );

            if (raiseAmount > 0) {
                return {
                    action: 'raise',
                    amount: raiseAmount
                };
            }
        }

        return {
            action: 'check',
            amount: 0
        };
    }

    if (strength < callThreshold) {
        return {
            action: 'fold',
            amount: 0
        };
    }

    if (strength >= raiseThreshold) {
        const raiseAmount = getBotRaiseAmount(
            player,
            strength,
            amountToCall,
            personality
        );

        if (raiseAmount > 0) {
            return {
                action: 'raise',
                amount: raiseAmount
            };
        }
    }

    return {
        action: 'call',
        amount: amountToCall
    };
};