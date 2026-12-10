// Environment Variables

const deckArea = document.getElementById('deckArea');
const playCards = document.getElementById('playCards');
const discardArea = document.getElementById('discardArea');
const holdemBtn = document.getElementById('holdemButton');
const gameButtons = document.getElementById('gameButtons');
const showCardsBtn = document.getElementById('showCardsBtn');
const toggleFourColorBtn = document.getElementById('toggleFourColorBtn');
const primaryActionArea = document.getElementById('primaryActionArea');
const blindsDisplay = document.getElementById('blinds');

const dealerToken = document.getElementById('D');
const smallBlindToken = document.getElementById('SB');
const bigBlindToken = document.getElementById('BB');

const potDisplay = document.getElementById('pot');

const betInput = document.getElementById('bet');
const messageLine = document.getElementById('messageLine');

const seat1 = document.getElementById('seat1');
const seat1Name = document.getElementById('seat1Name');
const seat1Chips = document.getElementById('seat1Chips');
const seat1Status = document.getElementById('seat1Status');
const seat1Stake = document.getElementById('seat1Stake');
const seat1Card1 = document.getElementById('seat1Card1');
const seat1Card2 = document.getElementById('seat1Card2');

const seat2 = document.getElementById('seat2');
const seat2Name = document.getElementById('seat2Name');
const seat2Chips = document.getElementById('seat2Chips');
const seat2Status = document.getElementById('seat2Status');
const seat2Stake = document.getElementById('seat2Stake');
const seat2Card1 = document.getElementById('seat2Card1');
const seat2Card2 = document.getElementById('seat2Card2');

const seat3 = document.getElementById('seat3');
const seat3Name = document.getElementById('seat3Name');
const seat3Chips = document.getElementById('seat3Chips');
const seat3Status = document.getElementById('seat3Status');
const seat3Stake = document.getElementById('seat3Stake');
const seat3Card1 = document.getElementById('seat3Card1');
const seat3Card2 = document.getElementById('seat3Card2');

const seat4 = document.getElementById('seat4');
const seat4Name = document.getElementById('seat4Name');
const seat4Chips = document.getElementById('seat4Chips');
const seat4Status = document.getElementById('seat4Status');
const seat4Stake = document.getElementById('seat4Stake');
const seat4Card1 = document.getElementById('seat4Card1');
const seat4Card2 = document.getElementById('seat4Card2');

const seat5 = document.getElementById('seat5');
const seat5Name = document.getElementById('seat5Name');
const seat5Chips = document.getElementById('seat5Chips');
const seat5Status = document.getElementById('seat5Status');
const seat5Stake = document.getElementById('seat5Stake');
const seat5Card1 = document.getElementById('seat5Card1');
const seat5Card2 = document.getElementById('seat5Card2');

const seat6 = document.getElementById('seat6');
const seat6Name = document.getElementById('seat6Name');
const seat6Chips = document.getElementById('seat6Chips');
const seat6Status = document.getElementById('seat6Status');
const seat6Stake = document.getElementById('seat6Stake');
const seat6Card1 = document.getElementById('seat6Card1');
const seat6Card2 = document.getElementById('seat6Card2');

// Game Variables

let step = 0;

const playerSeat = 4;
const numSeats = 6;

let dealer = 1;
let bigBlind = 2;
let smallBlind = 3;
let currentDealerSeat = 1;

const startingSmallBlind = 10;
const startingBigBlind = 20;
const blindIncreaseInterval = 3;
let completedHands = 0;
let SBval = startingSmallBlind;
let BBval = startingBigBlind;
let pot = 0;
let minimumRaise = BBval;
let pendingBotAction = null;
const debugMode = false;

let revealPlayerCards = false;

let fourColorDeck = false;
let cardToggle = false;
let automaticStart = false;
let showdownActive = false;
let currentTurnSeat = null;
let currentRoundBet = 0;
let bettingRoundActive = false;
let currentStreet = 'preflop';

const startingChips = 1000;

const playerConfigs = [
    { seat: 1, name: 'Bot 1', type: 'bot' },
    { seat: 2, name: 'Bot 2', type: 'bot' },
    { seat: 3, name: 'Bot 3', type: 'bot' },
    { seat: 4, name: 'You', type: 'human' },
    { seat: 5, name: 'Bot 4', type: 'bot' },
    { seat: 6, name: 'Bot 5', type: 'bot' }
];

const seats = playerConfigs.map(({ seat }) => {
    return {
        seat,
        hand: [],
        elements: {
            seat: document.getElementById(`seat${seat}`),
            name: document.getElementById(`seat${seat}Name`),
            chips: document.getElementById(`seat${seat}Chips`),
            status: document.getElementById(`seat${seat}Status`),
            stake: document.getElementById(`seat${seat}Stake`),
            cards: [
                document.getElementById(`seat${seat}Card1`),
                document.getElementById(`seat${seat}Card2`)
            ]
        }
    };
});

const players = playerConfigs.map(({ seat, name, type }) => {
    return {
        seat,
        name,
        type,
        chips: startingChips,

        folded: false,
        allIn: false,
        hasActed: false,
        lastActedBet: 0,

        currentBet: 0, // current street only
        totalBet: 0,   // whole hand, used for side pots

        lastAction: '-'
    };
});

const getSeat = (seatNumber) => {
    return seats.find(seat => seat.seat === seatNumber);
};

const getPlayerBySeat = (seatNumber) => {
    return players.find(player => player.seat === seatNumber);
};

const rankValues = {
    '2': 2,
    '3': 3,
    '4': 4,
    '5': 5,
    '6': 6,
    '7': 7,
    '8': 8,
    '9': 9,
    '10': 10,
    'Jack': 11,
    'Queen': 12,
    'King': 13,
    'Ace': 14
};

const rankNames = {
    14: 'Ace',
    13: 'King',
    12: 'Queen',
    11: 'Jack',
    10: 'Ten',
    9: 'Nine',
    8: 'Eight',
    7: 'Seven',
    6: 'Six',
    5: 'Five',
    4: 'Four',
    3: 'Three',
    2: 'Two',
    1: 'Ace'
};