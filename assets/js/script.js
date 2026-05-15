const STORAGE_KEY = "bj_users";
const STARTING_MONEY = 500;
const IMAGE_PATH = "assets/images";

const loginSection = document.getElementById("login-section");
const gameSection = document.getElementById("game-section");
const loginBtn = document.getElementById("login-btn");
const loginMessage = document.getElementById("login-message");
const logoutBtn = document.getElementById("logout-btn");

const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");

const currentUserEl = document.getElementById("current-user");
const moneyEl = document.getElementById("money");
const betInput = document.getElementById("bet");
const addMoneyInput = document.getElementById("add-money");
const addMoneyBtn = document.getElementById("add-money-btn");

const startGameBtn = document.getElementById("start-game-btn");
const hitBtn = document.getElementById("hit-btn");
const standBtn = document.getElementById("stand-btn");
const restartBtn = document.getElementById("restart-btn");

const dealerCardsEl = document.getElementById("dealer-cards");
const playerCardsEl = document.getElementById("player-cards");
const dealerScoreEl = document.getElementById("dealer-score");
const playerScoreEl = document.getElementById("player-score");
const messageEl = document.getElementById("message");

let currentUser = null;
let deck = [];
let playerHand = [];
let dealerHand = [];
let currentBet = 0;
let lastBet = 0;
let isRoundActive = false;
let dealerReveal = false;

function getUsers() {
	const raw = localStorage.getItem(STORAGE_KEY);
	if (!raw) return [];
	try {
		return JSON.parse(raw);
	} catch {
		return [];
	}
}

function saveUsers(users) {
	localStorage.setItem(STORAGE_KEY, JSON.stringify(users));
}

function findUser(username) {
	const users = getUsers();
	return users.find((user) => user.username === username) || null;
}

function upsertUser(user) {
	const users = getUsers();
	const index = users.findIndex((u) => u.username === user.username);
	if (index === -1) {
		users.push(user);
	} else {
		users[index] = user;
	}
	saveUsers(users);
}

function login() {
	const username = usernameInput.value.trim();
	const password = passwordInput.value.trim();
	if (!username || !password) {
		setStatus(loginMessage, "Fyll i användarnamn och lösenord.");
		return;
	}

	const existing = findUser(username);
	if (existing && existing.password !== password) {
		setStatus(loginMessage, "Fel lösenord.");
		return;
	}

	currentUser =
		existing ||
		{
			username,
			password,
			money: STARTING_MONEY,
		};

	upsertUser(currentUser);
	loginSection.classList.add("hidden");
	gameSection.classList.remove("hidden");
	loginMessage.textContent = "";
	currentUserEl.textContent = currentUser.username;
	resetRound();
	updateMoney();
}

function logout() {
	currentUser = null;
	resetRound();
	loginSection.classList.remove("hidden");
	gameSection.classList.add("hidden");
	usernameInput.value = "";
	passwordInput.value = "";
}

function setStatus(element, message) {
	element.textContent = message;
}

function buildDeck() {
	const suits = ["hearts", "diamonds", "clubs", "spades"];
	const values = [
		{ label: "ace", value: 11 },
		{ label: "2", value: 2 },
		{ label: "3", value: 3 },
		{ label: "4", value: 4 },
		{ label: "5", value: 5 },
		{ label: "6", value: 6 },
		{ label: "7", value: 7 },
		{ label: "8", value: 8 },
		{ label: "9", value: 9 },
		{ label: "10", value: 10 },
		{ label: "jack", value: 10 },
		{ label: "queen", value: 10 },
		{ label: "king", value: 10 },
	];

	const freshDeck = [];
	suits.forEach((suit) => {
		values.forEach((card) => {
			const filename = `${card.label}_of_${suit}.png`;
			freshDeck.push({
				label: `${card.label} of ${suit}`,
				value: card.value,
				image: `${IMAGE_PATH}/${filename}`,
			});
		});
	});

	return shuffle(freshDeck);
}

function shuffle(cards) {
	const copy = [...cards];
	for (let i = copy.length - 1; i > 0; i -= 1) {
		const j = Math.floor(Math.random() * (i + 1));
		[copy[i], copy[j]] = [copy[j], copy[i]];
	}
	return copy;
}

function dealCard(hand) {
	if (deck.length === 0) {
		deck = buildDeck();
	}
	hand.push(deck.pop());
}

function calculateScore(hand) {
	let total = 0;
	let aces = 0;
	hand.forEach((card) => {
		total += card.value;
		if (card.label.startsWith("ace")) {
			aces += 1;
		}
	});

	while (total > 21 && aces > 0) {
		total -= 10;
		aces -= 1;
	}

	return total;
}

function renderCards() {
	dealerCardsEl.innerHTML = "";
	playerCardsEl.innerHTML = "";

	dealerHand.forEach((card, index) => {
		const cardEl = createCardElement(card, !dealerReveal && index === 1);
		dealerCardsEl.appendChild(cardEl);
	});

	playerHand.forEach((card) => {
		playerCardsEl.appendChild(createCardElement(card, false));
	});

	const dealerScore = dealerReveal
		? calculateScore(dealerHand)
		: dealerHand.length
			? dealerHand[0].value
			: 0;
	dealerScoreEl.textContent = dealerScore;
	playerScoreEl.textContent = calculateScore(playerHand);
}

function createCardElement(card, isHidden) {
	const wrapper = document.createElement("div");
	wrapper.className = "card";
	if (isHidden) {
		wrapper.classList.add("back");
		wrapper.textContent = "Dold";
		return wrapper;
	}

	const img = document.createElement("img");
	img.src = card.image;
	img.alt = card.label;
	img.onerror = () => {
		wrapper.textContent = card.label;
		img.remove();
	};
	wrapper.appendChild(img);
	return wrapper;
}

function updateMoney() {
	moneyEl.textContent = currentUser ? currentUser.money : 0;
	updateControls();
}

function updateControls() {
	const hasMoney = currentUser && currentUser.money > 0;
	startGameBtn.disabled = !hasMoney || isRoundActive;
	hitBtn.disabled = !isRoundActive;
	standBtn.disabled = !isRoundActive;
	restartBtn.disabled = isRoundActive;
}

function startGame() {
	if (!currentUser) return;
	const bet = Number(betInput.value);
	if (!bet || bet <= 0) {
		setStatus(messageEl, "Skriv in en giltig insats.");
		return;
	}
	if (bet > currentUser.money) {
		setStatus(messageEl, "Du har inte tillräckligt med pengar.");
		return;
	}

	currentBet = bet;
	lastBet = bet;
	isRoundActive = true;
	dealerReveal = false;
	playerHand = [];
	dealerHand = [];
	deck = buildDeck();

	dealCard(playerHand);
	dealCard(dealerHand);
	dealCard(playerHand);
	dealCard(dealerHand);

	setStatus(messageEl, "Din tur. Dra kort eller stanna.");
	renderCards();
	updateControls();

	if (calculateScore(playerHand) === 21) {
		stand();
	}
}

function hit() {
	if (!isRoundActive) return;
	dealCard(playerHand);
	renderCards();

	const playerScore = calculateScore(playerHand);
	if (playerScore > 21) {
		endRound("Du fick över 21. Du förlorar.", -currentBet);
		return;
	}
	if (playerScore === 21) {
		stand();
	}
}

function stand() {
	if (!isRoundActive) return;
	dealerReveal = true;
	while (calculateScore(dealerHand) < 17) {
		dealCard(dealerHand);
	}

	const playerScore = calculateScore(playerHand);
	const dealerScore = calculateScore(dealerHand);

	let resultMessage = "";
	let payout = 0;

	if (dealerScore > 21) {
		resultMessage = "Dealern gick över 21. Du vinner!";
		payout = currentBet;
	} else if (playerScore > dealerScore) {
		resultMessage = "Du vinner!";
		payout = currentBet;
	} else if (playerScore < dealerScore) {
		resultMessage = "Dealern vinner.";
		payout = -currentBet;
	} else {
		resultMessage = "Oavgjort. Insatsen tillbaka.";
		payout = 0;
	}

	endRound(resultMessage, payout);
}

function endRound(message, payout) {
	isRoundActive = false;
	dealerReveal = true;
	currentUser.money += payout;
	if (currentUser.money < 0) currentUser.money = 0;
	upsertUser(currentUser);
	setStatus(messageEl, message);
	renderCards();
	updateMoney();
}

function resetRound() {
	isRoundActive = false;
	dealerReveal = false;
	currentBet = 0;
	playerHand = [];
	dealerHand = [];
	dealerCardsEl.innerHTML = "";
	playerCardsEl.innerHTML = "";
	dealerScoreEl.textContent = "0";
	playerScoreEl.textContent = "0";
	setStatus(messageEl, "");
	updateControls();
}

function restartRound() {
	resetRound();
	const betValue = Number(betInput.value) || lastBet;
	if (!betValue) {
		setStatus(messageEl, "Ny omgång. Välj insats och starta.");
		return;
	}
	if (currentUser.money < betValue) {
		setStatus(messageEl, "Du har inte tillräckligt med pengar för den insatsen.");
		return;
	}
	betInput.value = betValue;
	startGame();
}

function addMoney() {
	if (!currentUser) return;
	const amount = Number(addMoneyInput.value);
	if (!amount || amount <= 0) {
		setStatus(messageEl, "Skriv in ett giltigt belopp att fylla på.");
		return;
	}
	currentUser.money += amount;
	upsertUser(currentUser);
	addMoneyInput.value = "";
	updateMoney();
	setStatus(messageEl, `Kassan fylldes på med ${amount} kr.`);
}

loginBtn.addEventListener("click", login);
logoutBtn.addEventListener("click", logout);
startGameBtn.addEventListener("click", startGame);
hitBtn.addEventListener("click", hit);
standBtn.addEventListener("click", stand);
restartBtn.addEventListener("click", restartRound);
addMoneyBtn.addEventListener("click", addMoney);

passwordInput.addEventListener("keydown", (event) => {
	if (event.key === "Enter") login();
});

updateControls();
