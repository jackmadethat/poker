// Page layout

const toggleDevAreas = () => {
    deckArea.classList.toggle('hidden');
    discardArea.classList.toggle('hidden');

    revealPlayerCards = !deckArea.classList.contains('hidden');

    showCardsBtn.innerText = revealPlayerCards
        ? "Hide Cards"
        : "Show Cards";

    renderPlayerHoleCards();
    renderAll();
};

const startGameButtons = () => {
    holdemBtn.classList.add('controlHidden');
    gameButtons.classList.remove('controlHidden');
    primaryActionArea.classList.add('gameActive');

    dealHoldem();
};

// Get info

const getTokenSeat = (tokenElement) => {
    if (!tokenElement) {
        console.error('Token element was not found.');
        return 1;
    }

    const tokenSeatClass = [...tokenElement.classList]
        .find(className => className.startsWith('tokenSeat'));

    if (!tokenSeatClass) {
        console.error('Token element does not have a tokenSeat class.');
        return 1;
    }

    return Number(tokenSeatClass.replace('tokenSeat', ''));
};

const getActivePlayers = () => {
    return players.filter(player => !player.folded);
};

const getActionablePlayers = () => {
    return players.filter(player => {
        return !player.folded && !player.allIn && player.chips > 0;
    });
};

// Only players who still owe action should receive a turn.
const getCallAmount = player => {
    const target = getActionablePlayers().length <= 1
        ? Math.max(0, ...getActivePlayers().map(p => p.currentBet))
        : currentRoundBet;
    return Math.max(0, target - player.currentBet);
};

const needsAction = player => !player.folded && !player.allIn && player.chips > 0 &&
    (getCallAmount(player) > 0 || (getActionablePlayers().length > 1 && !player.hasActed));

const getNextActiveSeat = (startSeat) => {
    for (let i = 0; i < numSeats; i++) {
        const seatNumber = wrapSeat(startSeat + i);
        const player = getPlayerBySeat(seatNumber);

        if (player && needsAction(player)) {
            return seatNumber;
        }
    }

    return null;
};

const getPlayersWithChips = () => {
    return players.filter(player => player.chips > 0);
};

const getNextSeatWithChips = (startSeat) => {
    for (let i = 0; i < numSeats; i++) {
        const seatNumber = wrapSeat(startSeat + i);
        const player = getPlayerBySeat(seatNumber);

        if (player && player.chips > 0) {
            return seatNumber;
        }
    }

    return null;
};

const getLiveSeatCount = () => {
    return getPlayersWithChips().length;
};

const allRemainingPlayersAreAllIn = () => {
    const activePlayers = getActivePlayers();

    return activePlayers.length > 1 && activePlayers.every(player => {
        return player.allIn || player.chips === 0;
    });
};

// Blinds

const updateBlindValues = () => {
    const blindLevel = Math.floor(completedHands / blindIncreaseInterval);

    SBval = startingSmallBlind * Math.pow(2, blindLevel);
    BBval = startingBigBlind * Math.pow(2, blindLevel);

    minimumRaise = BBval;
};

const advanceBlindLevelAfterHand = () => {
    completedHands++;
    updateBlindValues();
    renderBlinds();
};

const resetBlindLevel = () => {
    completedHands = 0;

    SBval = startingSmallBlind;
    BBval = startingBigBlind;
    minimumRaise = BBval;

    renderBlinds();
};

// Clear and Reset values

const clearSeatHands = () => {
    seats.forEach(seat => {
        seat.hand = [];
    });
};

const resetPlayerStakes = () => {
    players.forEach(player => {
        player.currentBet = 0;
        player.totalBet = 0;
        player.hasActed = false;
        player.lastActedBet = 0;
        player.allIn = false;

        if (player.chips <= 0) {
            player.folded = true;
            player.lastAction = 'Out';
        } else {
            player.folded = false;
            player.lastAction = '-';
        }
    });
};

const resetStreetBets = () => {
    players.forEach(player => {
        player.currentBet = 0;
        player.hasActed = false;
        player.lastActedBet = 0;
    });

    currentRoundBet = 0;
    minimumRaise = BBval;

};

const resetPlayerChips = () => {
    players.forEach(player => {
        player.chips = startingChips;
    });
};

// Set message

const setMessage = (message) => {
    messageLine.innerText = message;
};