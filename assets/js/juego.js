const tipos = ['C', 'D', 'H', 'S'];
const especiales = ['A', 'J', 'Q', 'K'];

const btnPedir = document.querySelector('#btnPedir');
const btnDetener = document.querySelector('#btnDetener');
const btnNuevo = document.querySelector('#btnNuevo');
const btnReiniciarStats = document.querySelector('#btnReiniciarStats');
const toggleSonido = document.querySelector('#toggleSonido');
const btnToggleStats = document.querySelector('#btnToggleStats');
const statsPanel = document.querySelector('#statsPanel');

const divCartasJugador = document.querySelector('#jugador-cartas');
const divCartasComputadora = document.querySelector('#computadora-cartas');

const puntosJugadorEl = document.querySelector('#puntosJugador');
const puntosComputadoraEl = document.querySelector('#puntosComputadora');
const statusEl = document.querySelector('#status');
const deckCountEl = document.querySelector('#deckCount');

const statHands = document.querySelector('#statHands');
const statWins = document.querySelector('#statWins');
const statLosses = document.querySelector('#statLosses');
const statTies = document.querySelector('#statTies');
const statStreak = document.querySelector('#statStreak');

const state = {
    deck: [],
    playerCards: [],
    dealerCards: [],
    playerPoints: 0,
    dealerPoints: 0,
    dealerHidden: true,
    gameActive: false,
    stats: {
        hands: 0,
        wins: 0,
        losses: 0,
        ties: 0,
        streak: 0
    }
};

const crearDeck = () => {
    const deck = [];
    for (let i = 2; i <= 10; i++) {
        for (let tipo of tipos) {
            deck.push(i + tipo);
        }
    }

    for (let tipo of tipos) {
        for (let esp of especiales) {
            deck.push(esp + tipo);
        }
    }

    return _.shuffle(deck);
};

const actualizarDeckCount = () => {
    deckCountEl.textContent = `Cartas restantes: ${state.deck.length}`;
};

const guardarStats = () => {
    localStorage.setItem('blackjackStats', JSON.stringify(state.stats));
};

const cargarStats = () => {
    const raw = localStorage.getItem('blackjackStats');
    if (!raw) return;
    try {
        state.stats = { ...state.stats, ...JSON.parse(raw) };
    } catch (error) {
        console.warn('No se pudieron cargar las estadísticas');
    }
};

const actualizarStatsUI = () => {
    statHands.textContent = state.stats.hands;
    statWins.textContent = state.stats.wins;
    statLosses.textContent = state.stats.losses;
    statTies.textContent = state.stats.ties;
    statStreak.textContent = state.stats.streak;
};

const setStatus = (texto, tipo = 'info') => {
    statusEl.className = `status alert alert-${tipo} mt-3 mb-0 text-center`;
    statusEl.textContent = texto;
};

const crearCartaImg = (carta, oculta = false) => {
    const imgCarta = document.createElement('img');
    imgCarta.src = oculta ? 'assets/cartas/cartas/grey_back.png' : `assets/cartas/cartas/${carta}.png`;
    imgCarta.classList.add('carta');
    requestAnimationFrame(() => imgCarta.classList.add('carta-entrar'));
    return imgCarta;
};

const pedirCarta = () => {
    if (state.deck.length === 0) {
        state.deck = crearDeck();
        setStatus('Se barajó un nuevo mazo.', 'secondary');
    }

    const carta = state.deck.pop();
    actualizarDeckCount();
    return carta;
};

const calcularPuntos = (cartas) => {
    let total = 0;
    let ases = 0;

    cartas.forEach((carta) => {
        const valor = carta.substring(0, carta.length - 1);
        if (valor === 'A') {
            total += 11;
            ases += 1;
        } else if (isNaN(valor)) {
            total += 10;
        } else {
            total += Number(valor);
        }
    });

    while (total > 21 && ases > 0) {
        total -= 10;
        ases -= 1;
    }

    return total;
};

const actualizarPuntos = () => {
    state.playerPoints = calcularPuntos(state.playerCards);
    state.dealerPoints = calcularPuntos(state.dealerCards);
    puntosJugadorEl.textContent = state.playerPoints;
    puntosComputadoraEl.textContent = state.dealerHidden ? '?' : state.dealerPoints;
};

const revelarCartaDealer = () => {
    if (!state.dealerHidden) return;
    const primeraCarta = state.dealerCards[0];
    const primeraImg = divCartasComputadora.querySelector('img');
    if (primeraImg) {
        primeraImg.src = `assets/cartas/cartas/${primeraCarta}.png`;
    }
    state.dealerHidden = false;
    actualizarPuntos();
};

const tocarSonido = (tipo) => {
    if (!toggleSonido.checked) return;
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    const tonos = {
        carta: 520,
        ganar: 740,
        perder: 220,
        empate: 440,
        plantarse: 330
    };
    osc.frequency.value = tonos[tipo] || 500;
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.2, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
    osc.onended = () => ctx.close();
};

const finalizarRonda = (resultado) => {
    state.gameActive = false;
    btnPedir.disabled = true;
    btnDetener.disabled = true;
    state.stats.hands += 1;

    if (resultado === 'win') {
        state.stats.wins += 1;
        state.stats.streak = Math.max(1, state.stats.streak + 1);
        setStatus('¡Ganaste la mano!', 'success');
        tocarSonido('ganar');
    } else if (resultado === 'lose') {
        state.stats.losses += 1;
        state.stats.streak = Math.min(-1, state.stats.streak - 1);
        setStatus('Perdiste la mano. Inténtalo de nuevo.', 'danger');
        tocarSonido('perder');
    } else {
        state.stats.ties += 1;
        state.stats.streak = 0;
        setStatus('Empate. Nadie gana.', 'secondary');
        tocarSonido('empate');
    }

    guardarStats();
    actualizarStatsUI();
};

const determinarResultado = () => {
    if (state.playerPoints > 21) return 'lose';
    if (state.dealerPoints > 21) return 'win';
    if (state.playerPoints === state.dealerPoints) return 'tie';
    return state.playerPoints > state.dealerPoints ? 'win' : 'lose';
};

const turnoDealer = () => {
    revelarCartaDealer();

    while (state.dealerPoints < 17) {
        const carta = pedirCarta();
        state.dealerCards.push(carta);
        divCartasComputadora.append(crearCartaImg(carta));
        actualizarPuntos();
    }

    finalizarRonda(determinarResultado());
};

const repartirInicial = () => {
    for (let i = 0; i < 2; i++) {
        const cartaJugador = pedirCarta();
        state.playerCards.push(cartaJugador);
        divCartasJugador.append(crearCartaImg(cartaJugador));

        const cartaDealer = pedirCarta();
        state.dealerCards.push(cartaDealer);
        divCartasComputadora.append(crearCartaImg(cartaDealer, i === 0));
    }

    actualizarPuntos();
    tocarSonido('carta');

    if (state.playerPoints === 21) {
        revelarCartaDealer();
        const resultado = state.dealerPoints === 21 ? 'tie' : 'win';
        finalizarRonda(resultado);
    }
};

const iniciarJuego = () => {
    state.deck = crearDeck();
    state.playerCards = [];
    state.dealerCards = [];
    state.playerPoints = 0;
    state.dealerPoints = 0;
    state.dealerHidden = true;
    state.gameActive = true;

    divCartasJugador.innerHTML = '';
    divCartasComputadora.innerHTML = '';

    btnPedir.disabled = false;
    btnDetener.disabled = false;
    setStatus('Repartiendo cartas...', 'info');
    actualizarDeckCount();
    repartirInicial();
};

btnPedir.addEventListener('click', () => {
    if (!state.gameActive) return;
    const carta = pedirCarta();
    state.playerCards.push(carta);
    divCartasJugador.append(crearCartaImg(carta));
    actualizarPuntos();
    tocarSonido('carta');

    if (state.playerPoints > 21) {
        revelarCartaDealer();
        finalizarRonda('lose');
    } else if (state.playerPoints === 21) {
        turnoDealer();
    } else {
        setStatus('Tu turno: pide o detente.', 'info');
    }
});

btnDetener.addEventListener('click', () => {
    if (!state.gameActive) return;
    setStatus('La computadora está jugando...', 'warning');
    tocarSonido('plantarse');
    turnoDealer();
});

btnNuevo.addEventListener('click', () => {
    iniciarJuego();
});

btnReiniciarStats.addEventListener('click', () => {
    state.stats = { hands: 0, wins: 0, losses: 0, ties: 0, streak: 0 };
    guardarStats();
    actualizarStatsUI();
    setStatus('Estadísticas reiniciadas.', 'secondary');
});

document.addEventListener('keydown', (event) => {
    if (event.key.toLowerCase() === 'n') {
        iniciarJuego();
    }
    if (!state.gameActive) return;
    if (event.key.toLowerCase() === 'h') {
        btnPedir.click();
    }
    if (event.key.toLowerCase() === 's') {
        btnDetener.click();
    }
});

const init = () => {
    cargarStats();
    actualizarStatsUI();
    btnPedir.disabled = true;
    btnDetener.disabled = true;
    actualizarDeckCount();
    setStatus('Listo para jugar. Pulsa “Nuevo juego”.', 'info');
};

init();

if (btnToggleStats && statsPanel) {
    btnToggleStats.addEventListener('click', () => {
        const isCollapsed = statsPanel.classList.toggle('is-collapsed');
        btnToggleStats.textContent = isCollapsed ? 'Mostrar' : 'Ocultar';
        btnToggleStats.setAttribute('aria-expanded', String(!isCollapsed));
    });
}
