const getMinimumRaiseAmount = () => {
    if (currentRoundBet <= 0) {
        return BBval;
    }

    if (currentRoundBet < BBval) {
        return BBval - currentRoundBet;
    }

    return minimumRaise;
};

const isRaiseLocked = (player) => {
    return player.hasActed && player.lastActedBet > 0 && currentRoundBet - player.lastActedBet < minimumRaise;
};

const reopenActionAfterFullRaise = (raiser) => {

    players.forEach(otherPlayer => {
        if (
            !otherPlayer.folded &&
            !otherPlayer.allIn &&
            otherPlayer.seat !== raiser.seat
        ) {
            otherPlayer.hasActed = false;
        }
    });
};

const finishOrContinueTurn = () => {
    const actor = getPlayerBySeat(currentTurnSeat);
    if (actor) actor.lastActedBet = currentRoundBet;
    renderAll();

    if (isBettingRoundComplete()) {
        finishBettingRound();
        return;
    }

    currentTurnSeat = getNextActiveSeat(currentTurnSeat + 1);

    if (!currentTurnSeat) {
        finishBettingRound();
        return;
    }

    proceedToCurrentTurn();
};

const contributeToPot = (player, amount) => {
    const parsedAmount = Number(amount);

    if (
        !player ||
        player.folded ||
        player.allIn ||
        !Number.isSafeInteger(parsedAmount) ||
        parsedAmount <= 0
    ) {
        return 0;
    }

    const amountToPost = Math.min(player.chips, parsedAmount);

    player.chips -= amountToPost;

    player.currentBet += amountToPost;
    player.totalBet += amountToPost;

    pot += amountToPost;

    if (player.chips === 0) {
        player.allIn = true;
        player.lastAction = 'All-in';
    }

    return amountToPost;
};

const postBlind = (seatNumber, blindAmount) => {
    const player = getPlayerBySeat(seatNumber);

    if (!player) {
        console.error(`No player found at seat ${seatNumber}`);
        return;
    }

    contributeToPot(player, blindAmount);
};

const postBlinds = () => {
    const smallBlindSeat = getTokenSeat(smallBlindToken);
    const bigBlindSeat = getTokenSeat(bigBlindToken);

    postBlind(smallBlindSeat, SBval);
    postBlind(bigBlindSeat, BBval);

    currentRoundBet = BBval;

    minimumRaise = BBval;
    
};

const dealHoleCards = () => {
    clearSeatHands();

    const smallBlindSeat = getTokenSeat(smallBlindToken);
    const dealOrder = [];

    for (let i = 0; i < numSeats; i++) {
        const seatNumber = wrapSeat(smallBlindSeat + i);
        const player = getPlayerBySeat(seatNumber);

        if (player && !player.folded) {
            dealOrder.push(seatNumber);
        }
    }

    for (let round = 0; round < 2; round++) {
        for (const seatNumber of dealOrder) {
            const card = deck.dealCard();

            if (card) {
                getSeat(seatNumber).hand.push(card);
            }
        }
    }

    renderPlayerHoleCards();
};

const dealFlop = () => {
    burnCard();

    dealCommunityCard();
    dealCommunityCard();
    dealCommunityCard();

    currentStreet = 'flop';
};

const dealTurn = () => {
    burnCard();
    dealCommunityCard();

    currentStreet = 'turn';
};

const dealRiver = () => {
    burnCard();
    dealCommunityCard();

    currentStreet = 'river';
};

const startHand = () => {
    showdownActive = false;
    if (getLiveSeatCount() < 2) {
        setMessage('Game over, not enough players with chips');
        bettingRoundActive = false;
        currentTurnSeat = null;
        step = 0;
        gameButtons.classList.add('controlHidden');
        holdemBtn.classList.remove('controlHidden');
        holdemBtn.innerText = 'Game Over';
        holdemBtn.disabled = true;
        primaryActionArea.classList.remove('gameActive');
        return;
    }

    deck.createDeck();
    deck.shuffle();

    deck.inPlay = [];
    deck.discardedCards = [];

    pot = 0;
    currentStreet = 'preflop';
    currentRoundBet = 0;
    bettingRoundActive = false;

    clearSeatHands();
    resetPlayerStakes();
    setDealer(currentDealerSeat);
    step = 1;
    postBlinds();
    dealHoleCards();

    const bigBlindSeat = getTokenSeat(bigBlindToken);
    beginBettingRound(wrapSeat(bigBlindSeat + 1), false);
};

const beginBettingRound = (startSeat, shouldResetStreetBets = true) => {
    bettingRoundActive = true;

    if (shouldResetStreetBets) {
        resetStreetBets();
    }

    currentTurnSeat = getNextActiveSeat(startSeat);

    renderAll();
    proceedToCurrentTurn();
};

const isBettingRoundComplete = () => {
    return getActivePlayers().length <= 1 || !players.some(needsAction);
};

const proceedToCurrentTurn = () => {
    if (!bettingRoundActive) {
        return;
    }

    if (isBettingRoundComplete()) {
        finishBettingRound();
        return;
    }

    const player = getPlayerBySeat(currentTurnSeat);

    if (!player || !needsAction(player)) {
        currentTurnSeat = getNextActiveSeat(currentTurnSeat + 1);
        proceedToCurrentTurn();
        return;
    }

    setMessage(player.type === 'human' ? 'Your turn' : `${player.name}'s turn`);

    if (player.type === 'bot') {
        renderAll();
        pendingBotAction = setTimeout(() => {
            pendingBotAction = null;
            if (!bettingRoundActive || currentTurnSeat !== player.seat || !needsAction(player)) return;
            const botDecision = getBotAction(player, {
                currentRoundBet,
                pot,
                currentStreet,
                currentTurnSeat
            });

            applyPlayerAction(player, botDecision.action, botDecision.amount);
        }, 400);

        return;
    }

    if (player.type === 'human') {
        const amountToCall = getCallAmount(player);
        const minRaiseAmount = getMinimumRaiseAmount();

        const canRaise = !isRaiseLocked(player) && getActionablePlayers().length > 1 && player.chips > amountToCall;
        const actions = amountToCall > 0 ? [`Call ${Math.min(amountToCall, player.chips)}`] : ['Check'];
        if (canRaise && player.chips - amountToCall >= minRaiseAmount) actions.push(`${currentRoundBet === 0 ? 'bet' : 'raise by'} at least ${minRaiseAmount}`);
        if (canRaise || player.chips <= amountToCall) actions.push('go all-in');
        actions.push('fold');
        setMessage(`Your turn. ${actions.join(', ')}.`);
    } else {
        setMessage(`${player.name}'s turn`);
    }

    renderAll();
};

const handleBetIncrease = (player, previousRoundBet, requiredRaise) => {
    if (player.currentBet <= previousRoundBet) {
        return false;
    }

    const actualRaiseAmount = player.currentBet - previousRoundBet;
    const isFullRaise = actualRaiseAmount >= requiredRaise;

    currentRoundBet = player.currentBet;

    if (isFullRaise) {
        minimumRaise = Math.max(BBval, previousRoundBet < BBval ? player.currentBet : actualRaiseAmount);
        reopenActionAfterFullRaise(player);
        return true;
    }

    return false;
};

const playerAction = (action) => {
    if (!bettingRoundActive) {
        return;
    }

    const player = getPlayerBySeat(currentTurnSeat);

    if (!player || player.type !== 'human') {
        return;
    }

    let inputAmount = 0;

    if (action === 'raise') {
        inputAmount = Number(betInput.value || 0);
    }

    if (action === 'allin') {
        inputAmount = player.chips;
    }

    applyPlayerAction(player, action, inputAmount);
};

const applyPlayerAction = (player, action, amount = 0) => {
    if (!bettingRoundActive || !player || player.seat !== currentTurnSeat || !needsAction(player)) {
        return;
    }

    const amountToCall = getCallAmount(player);

    if (action === 'check') {
        if (amountToCall > 0) {
            setMessage(`You cannot check. Call ${amountToCall}, raise, go all-in, or fold.`);
            return;
        }

        player.hasActed = true;
        player.lastAction = 'Check';

        finishOrContinueTurn();
        return;
    }

    if (action === 'call') {
        if (amountToCall <= 0) {
            player.hasActed = true;
            player.lastAction = 'Check';
        } else {
            contributeToPot(player, amountToCall);

            player.hasActed = true;
            player.lastAction = player.allIn ? 'All-in call' : 'Call';
        }

        finishOrContinueTurn();
        return;
    }

    if (action === 'raise') {
        const raiseAmount = Number(amount);
        const requiredRaise = getMinimumRaiseAmount();

        if (isRaiseLocked(player) || getActionablePlayers().length < 2) {
            if (player.type === 'bot') {
                applyPlayerAction(player, amountToCall > 0 ? 'call' : 'check', amountToCall);
                return;
            }

            setMessage('Raising is not available. You may call, check or fold.');
            return;
        }

        if (!Number.isSafeInteger(raiseAmount) || raiseAmount <= 0) {
            if (player.type === 'bot') {
                applyPlayerAction(player, amountToCall > 0 ? 'call' : 'check', amountToCall);
                return;
            }

            setMessage(`Enter a raise amount of at least ${requiredRaise}.`);
            return;
        }

        const totalNeeded = amountToCall + raiseAmount;
        const willBeAllIn = totalNeeded >= player.chips;

        if (raiseAmount < requiredRaise && !willBeAllIn) {
            if (player.type === 'bot') {
                applyPlayerAction(player, amountToCall > 0 ? 'call' : 'check', amountToCall);
                return;
            }

            setMessage(`Minimum raise is ${requiredRaise}.`);
            return;
        }

        const previousRoundBet = currentRoundBet;

        contributeToPot(player, totalNeeded);

        player.hasActed = true;

        if (player.currentBet > previousRoundBet) {
            const wasFullRaise = handleBetIncrease(player, previousRoundBet, requiredRaise);

            if (wasFullRaise) {
                player.lastAction = previousRoundBet === 0
                    ? player.allIn ? 'All-in bet' : 'Bet'
                    : player.allIn ? 'All-in raise' : 'Raise';
            } else {
                player.lastAction = 'Short all-in';
            }
        } else {
            player.lastAction = player.allIn ? 'All-in call' : 'Call';
        }

        finishOrContinueTurn();
        return;
    }

    if (action === 'allin') {
        if (player.chips > amountToCall && (isRaiseLocked(player) || getActionablePlayers().length < 2)) {
            if (player.type === 'bot') return applyPlayerAction(player, 'call');
            setMessage('All-in would be an illegal raise. Call or fold instead.');
            return;
        }
        const previousRoundBet = currentRoundBet;
        const previousCurrentBet = player.currentBet;
        const requiredRaise = getMinimumRaiseAmount();

        contributeToPot(player, player.chips);

        player.hasActed = true;
        player.allIn = true;

        if (player.currentBet > previousRoundBet) {
            const wasFullRaise = handleBetIncrease(player, previousRoundBet, requiredRaise);

            if (wasFullRaise) {
                player.lastAction = previousRoundBet === 0
                    ? 'All-in bet'
                    : 'All-in raise';
            } else {
                player.lastAction = 'Short all-in';
            }
        } else if (player.currentBet > previousCurrentBet) {
            player.lastAction = 'All-in call';
        } else {
            player.lastAction = 'All-in';
        }

        finishOrContinueTurn();
        return;
    }

    if (action === 'fold') {
        player.folded = true;
        player.hasActed = true;
        player.lastAction = 'Fold';

        finishOrContinueTurn();
        return;
    }
};

const finishBettingRound = () => {
    bettingRoundActive = false;
    refundUncalledBet();

    const activePlayers = getActivePlayers();

    if (activePlayers.length === 1) {
        const winner = activePlayers[0];
        awardPot(winner);
        return;
    }

    if (getActionablePlayers().length <= 1) {
        dealRemainingBoard();
        runShowdown();
        return;
    }

    if (currentStreet === 'preflop') {
        dealFlop();
        beginBettingRound(wrapSeat(currentDealerSeat + 1), true);
        return;
    }

    if (currentStreet === 'flop') {
        dealTurn();
        beginBettingRound(wrapSeat(currentDealerSeat + 1), true);
        return;
    }

    if (currentStreet === 'turn') {
        dealRiver();
        beginBettingRound(wrapSeat(currentDealerSeat + 1), true);
        return;
    }

    if (currentStreet === 'river') {
        runShowdown();
        return;
    }

    renderAll();
};

const dealRemainingBoard = () => {
    if (currentStreet === 'preflop') {
        dealFlop();
        dealTurn();
        dealRiver();
        return;
    }

    if (currentStreet === 'flop') {
        dealTurn();
        dealRiver();
        return;
    }

    if (currentStreet === 'turn') {
        dealRiver();
    }
};

const awardPot = (winner) => {
    if (!winner) {
        console.error('awardPot was called without a winner.');
        return;
    }

    const originalPot = pot;

    winner.chips += pot;
    pot = 0;

    setMessage(
        winner.type === 'human'
            ? `You win ${originalPot}`
            : `${winner.name} wins ${originalPot}`
    );

    finishHand();
};

const dealHoldem = () => {
    if (step === 0) {
        holdemBtn.innerText = 'Playing';

        startHand();
    }

    renderAll();
};

// Automatic Start
deck.createDeck();
renderDeckList();
if (automaticStart) {
    updateBlindValues();
    renderBlinds();
    setDealer(Math.floor(Math.random() * numSeats) + 1);
    renderAll();
    
}
