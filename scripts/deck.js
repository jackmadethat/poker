// Deck of cards logic

const deck = {
    suits: ['Hearts', 'Diamonds', 'Clubs', 'Spades'],
    ranks: ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King', 'Ace'],
    cards: [],
    inPlay: [],
    discardedCards: [],

    createDeck() {
        this.cards = [];
        this.inPlay = [];
        this.discardedCards = [];

        for (const suit of this.suits) {
            for (const rank of this.ranks) {
                this.cards.push({ suit, rank });
            }
        }
    },

    shuffle() {
        for (let i = this.cards.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]];
        }
    },

    dealCard() {
        if (this.cards.length === 0) {
            return null;
        }

        return this.cards.pop();
    },
};

const shuffleDeck = () => {
    deck.shuffle();
    renderAll();
};

const burnCard = () => {
    const card = deck.dealCard();

    if (!card) {
        return null;
    }

    deck.discardedCards.push(card);
    return card;
};

const dealCommunityCard = () => {
    const card = deck.dealCard();

    if (!card) {
        return null;
    }

    deck.inPlay.push(card);
    return card;
};

const resetDeck = () => {
    clearTimeout(pendingBotAction);
    pendingBotAction = null;
    bettingRoundActive = false;
    currentTurnSeat = null;
    currentRoundBet = 0;
    currentStreet = 'preflop';
    step = 0;
    holdemBtn.disabled = false;
    deckArea.classList.add('hidden');
    discardArea.classList.add('hidden');
    showCardsBtn.innerText = 'Show Cards';
    pot = 0;
    revealPlayerCards = false;
    showdownActive = false;

    holdemBtn.innerText = 'New Hand';
    holdemBtn.classList.remove('controlHidden');
    gameButtons.classList.add('controlHidden');
    primaryActionArea.classList.remove('gameActive');

    deck.createDeck();
    deck.inPlay = [];
    deck.discardedCards = [];

    setMessage("Texas Hold 'em");
    clearSeatHands();
    resetPlayerChips();
    resetPlayerStakes();
    resetBlindLevel();
    setDealer(1);

    renderPlayerHoleCards();
    renderAll();
};