// Return the unmatched portion of the largest street contribution.
const refundUncalledBet = () => {
    const ordered = [...players].sort((a, b) => b.currentBet - a.currentBet);
    const leader = ordered[0];
    const excess = leader.currentBet - (ordered[1]?.currentBet || 0);
    if (excess <= 0 || leader.folded) return;
    leader.currentBet -= excess;
    leader.totalBet -= excess;
    leader.chips += excess;
    leader.allIn = leader.chips === 0;
    pot -= excess;
};

// Showdown at the end of the hand

const getRankNumber = (card) => {
    return rankValues[card.rank];
};

const compareScoreArrays = (a, b) => {
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
        const aVal = a[i] || 0;
        const bVal = b[i] || 0;

        if (aVal > bVal) return 1;
        if (aVal < bVal) return -1;
    }

    return 0;
};

const getCombinations = (cards, size) => {
    const results = [];

    const build = (startIndex, combo) => {
        if (combo.length === size) {
            results.push(combo);
            return;
        }

        for (let i = startIndex; i < cards.length; i++) {
            build(i + 1, [...combo, cards[i]]);
        }
    };

    build(0, []);

    return results;
};

const getStraightHighCard = (values) => {
    const uniqueValues = [...new Set(values)].sort((a, b) => b - a);

    if (uniqueValues.includes(14)) {
        uniqueValues.push(1);
    }

    for (let i = 0; i <= uniqueValues.length - 5; i++) {
        const slice = uniqueValues.slice(i, i + 5);

        if (
            slice[0] - 1 === slice[1] &&
            slice[1] - 1 === slice[2] &&
            slice[2] - 1 === slice[3] &&
            slice[3] - 1 === slice[4]
        ) {
            return slice[0];
        }
    }

    return null;
};

const getGroupedRanks = (values) => {
    const counts = {};

    values.forEach(value => {
        counts[value] = (counts[value] || 0) + 1;
    });

    return Object.entries(counts)
        .map(([rank, count]) => ({
            rank: Number(rank),
            count
        }))
        .sort((a, b) => {
            if (b.count !== a.count) {
                return b.count - a.count;
            }

            return b.rank - a.rank;
        });
};

const buildSidePots = () => {
    const betLevels = [...new Set(
        players
            .filter(player => player.totalBet > 0)
            .map(player => player.totalBet)
    )].sort((a, b) => a - b);

    const sidePots = [];
    let previousLevel = 0;

    betLevels.forEach(level => {
        const amountPerPlayer = level - previousLevel;

        const contributors = players.filter(player => {
            return player.totalBet >= level;
        });

        const eligiblePlayers = players.filter(player => {
            return !player.folded && player.totalBet >= level;
        });

        const potAmount = amountPerPlayer * contributors.length;

        if (potAmount > 0 && eligiblePlayers.length > 0) {
            sidePots.push({
                amount: potAmount,
                eligiblePlayers
            });
        }

        previousLevel = level;
    });

    return sidePots;
};

const getSeatDistanceLeftOfDealer = (seatNumber) => {
    let distance = (seatNumber - currentDealerSeat + numSeats) % numSeats;

    // The dealer/button is considered last for odd-chip order.
    // Odd chip goes to the first winner left of the button.
    if (distance === 0) {
        distance = numSeats;
    }

    return distance;
};

const sortWinnersForOddChips = (winners) => {
    return [...winners].sort((a, b) => {
        const aDistance = getSeatDistanceLeftOfDealer(a.player.seat);
        const bDistance = getSeatDistanceLeftOfDealer(b.player.seat);

        return aDistance - bDistance;
    });
};

const paySidePotToWinners = (sidePot, winners) => {
    const orderedWinners = sortWinnersForOddChips(winners);

    const share = Math.floor(sidePot.amount / orderedWinners.length);
    let remainder = sidePot.amount % orderedWinners.length;

    orderedWinners.forEach(result => {
        const oddChip = remainder > 0 ? 1 : 0;

        result.player.chips += share + oddChip;

        if (remainder > 0) {
            remainder--;
        }
    });

    return orderedWinners;
};

const evaluateFiveCardHand = (cards) => {
    const values = cards
        .map(getRankNumber)
        .sort((a, b) => b - a);

    const isFlush = cards.every(card => card.suit === cards[0].suit);
    const straightHigh = getStraightHighCard(values);
    const groups = getGroupedRanks(values);

    const four = groups.find(group => group.count === 4);
    const threes = groups.filter(group => group.count === 3);
    const pairs = groups.filter(group => group.count === 2);

    if (isFlush && straightHigh) {
        return {
            category: 8,
            score: [8, straightHigh],
            name: `${rankNames[straightHigh]}-high straight flush`,
            cards
        };
    }

    if (four) {
        const kicker = groups.find(group => group.count === 1).rank;

        return {
            category: 7,
            score: [7, four.rank, kicker],
            name: `Four of a kind, ${rankNames[four.rank]}s`,
            cards
        };
    }

    if (threes.length >= 1 && (pairs.length >= 1 || threes.length >= 2)) {
        const tripRank = threes[0].rank;
        const pairRank = threes.length >= 2
            ? threes[1].rank
            : pairs[0].rank;

        return {
            category: 6,
            score: [6, tripRank, pairRank],
            name: `Full house, ${rankNames[tripRank]}s over ${rankNames[pairRank]}s`,
            cards
        };
    }

    if (isFlush) {
        return {
            category: 5,
            score: [5, ...values],
            name: `${rankNames[values[0]]}-high flush`,
            cards
        };
    }

    if (straightHigh) {
        return {
            category: 4,
            score: [4, straightHigh],
            name: `${rankNames[straightHigh]}-high straight`,
            cards
        };
    }

    if (threes.length === 1) {
        const tripRank = threes[0].rank;
        const kickers = groups
            .filter(group => group.count === 1)
            .map(group => group.rank)
            .sort((a, b) => b - a);

        return {
            category: 3,
            score: [3, tripRank, ...kickers],
            name: `Three of a kind, ${rankNames[tripRank]}s`,
            cards
        };
    }

    if (pairs.length >= 2) {
        const highPair = pairs[0].rank;
        const lowPair = pairs[1].rank;
        const kicker = groups
            .filter(group => group.count === 1)
            .map(group => group.rank)
            .sort((a, b) => b - a)[0];

        return {
            category: 2,
            score: [2, highPair, lowPair, kicker],
            name: `Two pair, ${rankNames[highPair]}s and ${rankNames[lowPair]}s`,
            cards
        };
    }

    if (pairs.length === 1) {
        const pairRank = pairs[0].rank;
        const kickers = groups
            .filter(group => group.count === 1)
            .map(group => group.rank)
            .sort((a, b) => b - a);

        return {
            category: 1,
            score: [1, pairRank, ...kickers],
            name: `Pair of ${rankNames[pairRank]}s`,
            cards
        };
    }

    return {
        category: 0,
        score: [0, ...values],
        name: `${rankNames[values[0]]}-high`,
        cards
    };
};

const findBestHand = (cards) => {
    const fiveCardCombos = getCombinations(cards, 5);

    let bestHand = null;

    fiveCardCombos.forEach(combo => {
        const evaluatedHand = evaluateFiveCardHand(combo);

        if (!bestHand || compareScoreArrays(evaluatedHand.score, bestHand.score) > 0) {
            bestHand = evaluatedHand;
        }
    });

    return bestHand;
};

const getShowdownResults = () => {
    return players
        .filter(player => !player.folded)
        .map(player => {
            const holeCards = getSeat(player.seat).hand || [];
            const sevenCards = [...holeCards, ...deck.inPlay];
            const bestHand = findBestHand(sevenCards);

            return {
                player,
                bestHand
            };
        })
        .filter(result => result.bestHand);
};

const splitPotBetweenWinners = (winners) => {
    const share = Math.floor(pot / winners.length);
    let remainder = pot % winners.length;

    winners.forEach(result => {
        const bonusChip = remainder > 0 ? 1 : 0;

        result.player.chips += share + bonusChip;

        if (remainder > 0) {
            remainder--;
        }
    });
};

const finishHand = () => {
    const nextDealerSeat = currentDealerSeat + 1;

    bettingRoundActive = false;
    currentTurnSeat = null;
    step = 0;

    holdemBtn.innerText = 'New Hand';

    gameButtons.classList.add('controlHidden');
    holdemBtn.classList.remove('controlHidden');
    primaryActionArea.classList.remove('gameActive');

    if (getLiveSeatCount() >= 2 && getPlayerBySeat(playerSeat).chips > 0) {
        setDealer(nextDealerSeat);
    } else {
        holdemBtn.innerText = 'Game Over';
        holdemBtn.disabled = true;
    }

    advanceBlindLevelAfterHand();

    renderAll();
};

const runShowdown = () => {
    showdownActive = true;
    renderPlayerHoleCards();

    const results = getShowdownResults();

    if (results.length === 0) {
        setMessage('No showdown results available');
        finishHand();
        return;
    }

    const resultBySeat = {};

    results.forEach(result => {
        resultBySeat[result.player.seat] = result;
    });

    const sidePots = buildSidePots();
    const winnerMessages = [];

    sidePots.forEach((sidePot, index) => {
        const eligibleResults = sidePot.eligiblePlayers
            .map(player => resultBySeat[player.seat])
            .filter(Boolean)
            .sort((a, b) => compareScoreArrays(b.bestHand.score, a.bestHand.score));

        if (eligibleResults.length === 0) {
            return;
        }

        const bestScore = eligibleResults[0].bestHand.score;

        const winners = eligibleResults.filter(result => {
            return compareScoreArrays(result.bestHand.score, bestScore) === 0;
        });

        const orderedWinners = paySidePotToWinners(sidePot, winners);

        const winnerNames = orderedWinners
            .map(result => result.player.name)
            .join(', ');

        const potLabel = index === 0
            ? 'main pot'
            : `side pot ${index}`;

        winnerMessages.push(
            `${winnerNames} win ${sidePot.amount} from the ${potLabel} with ${eligibleResults[0].bestHand.name}`
        );
    });

    pot = 0;

    setMessage(winnerMessages.join(' | '));

    if (debugMode) console.log('Showdown Results:');
    if (debugMode) results.forEach(result => {
        console.log(
            `${result.player.name}: ${result.bestHand.name}`,
            result.bestHand.cards.map(formatCardForLog)
        );
    });

    finishHand();
};