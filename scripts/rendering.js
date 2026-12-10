// Set dealer

const wrapSeat = (seatNumber) => {
    return ((seatNumber - 1) % numSeats) + 1;
};

const setDealer = (seatNumber) => {
    if (step !== 0) return;

    const liveSeatCount = getLiveSeatCount();

    if (liveSeatCount < 2) {
        setMessage('Game over, not enough players with chips');
        return;
    }

    currentDealerSeat = getNextSeatWithChips(seatNumber);

    const tokenSeatClasses = [
        'tokenSeat1',
        'tokenSeat2',
        'tokenSeat3',
        'tokenSeat4',
        'tokenSeat5',
        'tokenSeat6'
    ];

    dealerToken.classList.remove(...tokenSeatClasses);
    smallBlindToken.classList.remove(...tokenSeatClasses);
    bigBlindToken.classList.remove(...tokenSeatClasses);

    let smallBlindSeat;
    let bigBlindSeat;

    if (liveSeatCount === 2) {
        smallBlindSeat = currentDealerSeat;
        bigBlindSeat = getNextSeatWithChips(currentDealerSeat + 1);
    } else {
        smallBlindSeat = getNextSeatWithChips(currentDealerSeat + 1);
        bigBlindSeat = getNextSeatWithChips(smallBlindSeat + 1);
    }

    dealerToken.classList.add(`tokenSeat${currentDealerSeat}`);
    smallBlindToken.classList.add(`tokenSeat${smallBlindSeat}`);
    bigBlindToken.classList.add(`tokenSeat${bigBlindSeat}`);
};

// Rendering Helpers

const getCardValue = (rank) => {
    const values = {
        'Ace': 'A',
        'King': 'K',
        'Queen': 'Q',
        'Jack': 'J',
        '10': 'T'
    };

    return values[rank] || rank;
};

const getSuitClass = (suit) => {
    return suit.toLowerCase().slice(0, -1);
};

const getCardColorClass = (suit) => {
    switch (suit) {
        case 'Hearts':
            return 'redCard';

        case 'Diamonds':
            return fourColorDeck ? 'blueCard' : 'redCard';

        case 'Clubs':
            return fourColorDeck ? 'greenCard' : 'blackCard';

        case 'Spades':
            return 'blackCard';

        default:
            return 'blackCard';
    }
};

// Console logging

const formatCardForLog = (card) => {
    if (!card) return 'No card';
    return `${getCardValue(card.rank)} of ${card.suit}`;
};

const logNonPlayerCards = (shouldRender) => {
    if (!shouldRender) {
        return;
    }

    console.log('Community / In Play Cards:');
    console.log(deck.inPlay.map(formatCardForLog));

    console.log('Discarded / Burned Cards:');
    console.log(deck.discardedCards.map(formatCardForLog));

    console.log('Remaining Deck:');
    console.log(deck.cards.map(formatCardForLog));
};

const logSeatHands = (shouldRender) => {
    if (!shouldRender) return;

    console.log('Seat Hands:');

    seats.forEach(seat => {
        console.log(
            `Seat ${seat.seat}:`,
            seat.hand.map(formatCardForLog)
        );
    });
};

// Render

const renderCard = (card) => {
    const value = getCardValue(card.rank);
    const suitClass = getSuitClass(card.suit);
    const colorClass = getCardColorClass(card.suit);

    return `
        <div class="card ${colorClass}">
            <p class="cardValue">${value}</p>
            <div class="cardPip ${suitClass}"></div>
        </div>
    `;
};

const renderCardBack = () => {
    return `
        <div class="card redCard">
            <div class="cardBack BGchecker"></div>
        </div>
    `;
};

const renderPlayerChips = () => {
    players.forEach(player => {
        getSeat(player.seat).elements.chips.innerText = player.chips;
    });
};

const renderPlayerStakes = () => {
    players.forEach(player => {
        getSeat(player.seat).elements.stake.innerHTML =
            `Stake: <span class="stakeVal">${player.totalBet}</span>`;
    });
};

const renderPot = () => {
    potDisplay.innerText = `Pot: ${pot}`;
};

const renderBlinds = () => {
    blindsDisplay.innerText = `SB: ${SBval} / BB: ${BBval}`;
};

const renderPlayerHoleCards = () => {
    seats.forEach(seat => {
        const player = getPlayerBySeat(seat.seat);
        const hand = seat.hand;
        const [card1Element, card2Element] = seat.elements.cards;

        if (!player || player.folded || !hand || hand.length === 0) {
            card1Element.classList.add('hidden');
            card2Element.classList.add('hidden');
            card1Element.innerHTML = renderCardBack();
            card2Element.innerHTML = renderCardBack();
            return;
        }

        card1Element.classList.remove('hidden');
        card2Element.classList.remove('hidden');

        const shouldRevealCards =
            player.type === 'human' ||
            revealPlayerCards ||
            showdownActive;

        card1Element.innerHTML = shouldRevealCards && hand[0]
            ? renderCard(hand[0])
            : renderCardBack();

        card2Element.innerHTML = shouldRevealCards && hand[1]
            ? renderCard(hand[1])
            : renderCardBack();
    });
};

const renderDeckList = () => {
    deckArea.innerHTML = deck.cards.length
        ? deck.cards.map(renderCard).join('')
        : '<p>Deck is empty</p>';
};

const renderPlayArea = () => {
    playCards.innerHTML = deck.inPlay.length
        ? deck.inPlay.map(renderCard).join('')
        : '';
};

const renderDiscardArea = () => {
    discardArea.innerHTML = deck.discardedCards.length
        ? deck.discardedCards.map(renderCard).join('')
        : '';
};

const renderPlayerStatuses = () => {
    players.forEach(player => {
        const statusElement = getSeat(player.seat).elements.status;

        if (bettingRoundActive && player.allIn && !player.folded) {
            statusElement.innerText = 'All-in';
            return;
        }

        if (player.chips <= 0) {
            statusElement.innerText = 'Out';
            return;
        }

        if (player.folded) {
            statusElement.innerText = 'Fold';
            return;
        }

        if (player.allIn) {
            statusElement.innerText = 'All-in';
            return;
        }

        if (currentTurnSeat === player.seat && bettingRoundActive) {
            statusElement.innerText = 'Turn';
            return;
        }

        statusElement.innerText = player.lastAction || '-';
    });
};

const renderActionControls = () => {
    const player = getPlayerBySeat(currentTurnSeat);
    const humanTurn = bettingRoundActive && player?.type === 'human' && needsAction(player);
    const call = humanTurn ? getCallAmount(player) : 0;
    const canRaise = humanTurn && !isRaiseLocked(player) && getActionablePlayers().length > 1 && player.chips > call;
    const minimum = getMinimumRaiseAmount();
    const controls = {
        check: [humanTurn && call === 0, 'Check'],
        call: [humanTurn && call > 0, humanTurn && call > 0 ? `Call ${Math.min(call, player.chips)}` : 'Call'],
        raise: [canRaise && player.chips - call >= minimum, humanTurn && currentRoundBet === 0 ? 'Bet' : 'Raise'],
        allin: [humanTurn && (canRaise || player.chips <= call), 'All In'],
        fold: [humanTurn, 'Fold']
    };
    for (const [action, [enabled, label]] of Object.entries(controls)) {
        const button = document.getElementById(`action-${action}`);
        button.disabled = !enabled;
        button.innerText = label;
    }
    betInput.disabled = !controls.raise[0];
    betInput.min = minimum;
    betInput.max = humanTurn ? Math.max(0, player.chips - call) : 0;
    betInput.placeholder = `Min ${minimum}`;
};

const renderAll = () => {
    renderPlayArea();
    renderDeckList();
    renderDiscardArea();

    renderPlayerHoleCards();
    renderPlayerChips();
    renderPlayerStakes();
    renderPlayerStatuses();
    renderPot();
    renderBlinds();
    renderActionControls();

    logNonPlayerCards(debugMode);
    logSeatHands(debugMode);
};

const toggleCards = () => {
    if (cardToggle) {
        deckArea.classList.add('hidden');
    } else {
        deckArea.classList.remove('hidden');
    }
    cardToggle = !cardToggle;
    showCardsBtn.innerText = cardToggle
        ? "Hide Cards"
        : "Show Cards";
}

const toggleFourColorDeck = () => {
    fourColorDeck = !fourColorDeck;

    const cards = document.querySelectorAll('.card');

    cards.forEach(card => {
        const pip = card.querySelector('.cardPip');

        // Ignore face-down cards
        if (!pip) return;

        let suit;

        if (pip.classList.contains('heart')) {
            suit = 'Hearts';
        } else if (pip.classList.contains('diamond')) {
            suit = 'Diamonds';
        } else if (pip.classList.contains('club')) {
            suit = 'Clubs';
        } else if (pip.classList.contains('spade')) {
            suit = 'Spades';
        } else {
            return;
        }

        card.classList.remove(
            'redCard',
            'blackCard',
            'blueCard',
            'greenCard'
        );

        card.classList.add(getCardColorClass(suit));

        toggleFourColorBtn.innerText = fourColorDeck
        ? "Four Color"
        : "Two Color";
    });
};

const renderDeck = renderDeckList;