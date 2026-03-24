// Codenames Game Logic

class CodenamesGame {
    constructor() {
        this.gridSize = 5;
        this.cards = [];
        this.currentTeam = 'red';
        this.isSpymaster = false;
        this.gameOver = false;
        this.redRemaining = 0;
        this.blueRemaining = 0;
        this.seed = null;

        this.init();
    }

    init() {
        this.bindEvents();
        this.checkUrlForGame();
    }

    bindEvents() {
        // Grid size buttons
        document.querySelectorAll('.grid-size-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.grid-size-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.gridSize = parseInt(e.target.dataset.size);
            });
        });

        // New game button
        document.getElementById('new-game-btn').addEventListener('click', () => {
            this.startNewGame();
        });

        // Role toggle
        document.querySelectorAll('.role-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.role-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.isSpymaster = e.target.dataset.role === 'spymaster';
                this.updateSpymasterView();
            });
        });

        // End turn button
        document.getElementById('end-turn-btn').addEventListener('click', () => {
            this.endTurn();
        });

        // New game from modal
        document.getElementById('modal-new-game').addEventListener('click', () => {
            this.hideModal();
            this.showSetup();
        });

        // Continue viewing
        document.getElementById('modal-continue').addEventListener('click', () => {
            this.hideModal();
        });

        // Copy link button
        document.getElementById('copy-link-btn').addEventListener('click', () => {
            this.copyGameLink();
        });

        // Back to menu
        document.getElementById('back-btn').addEventListener('click', () => {
            this.showSetup();
        });
    }

    checkUrlForGame() {
        const hash = window.location.hash;
        if (hash && hash.length > 1) {
            try {
                const gameData = this.decodeGameState(hash.substring(1));
                if (gameData) {
                    this.loadGame(gameData);
                    return;
                }
            } catch (e) {
                console.error('Failed to load game from URL:', e);
            }
        }
    }

    startNewGame() {
        this.seed = Date.now();
        this.gameOver = false;
        this.currentTeam = Math.random() > 0.5 ? 'red' : 'blue';
        this.generateCards();
        this.showGame();
        this.updateUrl();
        this.render();
    }

    loadGame(gameData) {
        this.seed = gameData.seed;
        this.gridSize = gameData.gridSize;
        this.currentTeam = gameData.currentTeam;
        this.gameOver = gameData.gameOver || false;

        // Update grid size button
        document.querySelectorAll('.grid-size-btn').forEach(b => {
            b.classList.toggle('active', parseInt(b.dataset.size) === this.gridSize);
        });

        // Regenerate cards with same seed
        this.generateCards();

        // Apply flipped states
        if (gameData.flipped) {
            gameData.flipped.forEach(index => {
                if (this.cards[index]) {
                    this.cards[index].flipped = true;
                }
            });
        }

        // Recalculate remaining
        this.calculateRemaining();

        this.showGame();
        this.render();
    }

    generateCards() {
        // Seed random for reproducibility
        const random = this.seededRandom(this.seed);

        const totalCards = this.gridSize * this.gridSize;

        // Calculate card distribution based on grid size
        const distribution = this.getCardDistribution(totalCards);

        // Shuffle words
        const shuffledWords = [...ALL_WORDS].sort(() => random() - 0.5);
        const selectedWords = shuffledWords.slice(0, totalCards);

        // Create card types array
        const cardTypes = [];

        // First team (whoever starts) gets one extra
        const firstTeam = this.currentTeam;
        const secondTeam = this.currentTeam === 'red' ? 'blue' : 'red';

        for (let i = 0; i < distribution.firstTeam; i++) cardTypes.push(firstTeam);
        for (let i = 0; i < distribution.secondTeam; i++) cardTypes.push(secondTeam);
        for (let i = 0; i < distribution.neutral; i++) cardTypes.push('neutral');
        cardTypes.push('assassin');

        // Shuffle card types
        cardTypes.sort(() => random() - 0.5);

        // Create cards
        this.cards = selectedWords.map((word, index) => ({
            word,
            type: cardTypes[index],
            flipped: false
        }));

        this.calculateRemaining();
    }

    getCardDistribution(totalCards) {
        // Distribution based on total cards
        // Standard 5x5 = 25: 9/8/7/1
        // Smaller and larger grids scale proportionally

        const distributions = {
            16: { firstTeam: 6, secondTeam: 5, neutral: 4 },  // 4x4
            25: { firstTeam: 9, secondTeam: 8, neutral: 7 },  // 5x5 (classic)
            36: { firstTeam: 12, secondTeam: 11, neutral: 12 }, // 6x6
            49: { firstTeam: 16, secondTeam: 15, neutral: 17 }  // 7x7
        };

        return distributions[totalCards] || distributions[25];
    }

    calculateRemaining() {
        this.redRemaining = this.cards.filter(c => c.type === 'red' && !c.flipped).length;
        this.blueRemaining = this.cards.filter(c => c.type === 'blue' && !c.flipped).length;
    }

    seededRandom(seed) {
        let s = seed;
        return function () {
            s = Math.sin(s) * 10000;
            return s - Math.floor(s);
        };
    }

    flipCard(index) {
        if (this.gameOver) return;
        if (this.cards[index].flipped) return;

        const card = this.cards[index];
        card.flipped = true;

        this.calculateRemaining();
        this.updateUrl();

        // Check for assassin
        if (card.type === 'assassin') {
            this.gameOver = true;
            const winner = this.currentTeam === 'red' ? 'blue' : 'red';
            this.showWinner(winner, 'assassin');
            return;
        }

        // Check for win
        if (this.redRemaining === 0) {
            this.gameOver = true;
            this.showWinner('red', 'words');
            return;
        }

        if (this.blueRemaining === 0) {
            this.gameOver = true;
            this.showWinner('blue', 'words');
            return;
        }

        // If wrong team's card or neutral, end turn
        if (card.type !== this.currentTeam) {
            this.endTurn();
        }

        this.render();
    }

    endTurn() {
        if (this.gameOver) return;
        this.currentTeam = this.currentTeam === 'red' ? 'blue' : 'red';
        this.updateUrl();
        this.render();
    }

    showWinner(team, reason) {
        const modal = document.getElementById('game-modal');
        const title = modal.querySelector('h2');
        const message = modal.querySelector('p');

        title.textContent = `🎉 ${team === 'red' ? 'Красные' : 'Синие'} победили!`;
        title.className = team;

        if (reason === 'assassin') {
            message.textContent = `${this.currentTeam === 'red' ? 'Красные' : 'Синие'} нашли убийцу! Игра окончена.`;
        } else {
            message.textContent = 'Все слова команды найдены!';
        }

        modal.classList.add('active');
    }

    hideModal() {
        document.getElementById('game-modal').classList.remove('active');
    }

    showSetup() {
        document.getElementById('setup-screen').classList.remove('hidden');
        document.getElementById('game-screen').classList.remove('active');
        window.location.hash = '';
    }

    showGame() {
        document.getElementById('setup-screen').classList.add('hidden');
        document.getElementById('game-screen').classList.add('active');
    }

    updateSpymasterView() {
        const cards = document.querySelectorAll('.card');
        cards.forEach(card => {
            if (this.isSpymaster) {
                card.classList.add('spymaster-view');
            } else {
                card.classList.remove('spymaster-view');
            }
        });
    }

    render() {
        this.renderBoard();
        this.renderScores();
        this.renderTurn();
    }

    renderBoard() {
        const board = document.getElementById('game-board');
        board.style.gridTemplateColumns = `repeat(${this.gridSize}, 1fr)`;
        board.innerHTML = '';

        this.cards.forEach((card, index) => {
            const cardEl = document.createElement('div');
            cardEl.className = `card ${card.type}`;
            if (card.flipped) cardEl.classList.add('flipped');
            if (this.isSpymaster) cardEl.classList.add('spymaster-view');

            cardEl.innerHTML = `
                <div class="card-inner">
                    <div class="card-front">
                        ${card.word}
                        ${this.isSpymaster ? '<div class="spymaster-indicator"></div>' : ''}
                    </div>
                    <div class="card-back">
                        ${card.word}
                    </div>
                </div>
            `;

            cardEl.addEventListener('click', () => {
                if (!this.isSpymaster && !card.flipped && !this.gameOver) {
                    this.flipCard(index);
                }
            });

            board.appendChild(cardEl);
        });
    }

    renderScores() {
        document.getElementById('red-count').textContent = this.redRemaining;
        document.getElementById('blue-count').textContent = this.blueRemaining;
    }

    renderTurn() {
        const turnEl = document.querySelector('.current-turn .team');
        turnEl.textContent = this.currentTeam === 'red' ? 'Красные' : 'Синие';
        turnEl.className = `team ${this.currentTeam}`;
    }

    encodeGameState() {
        const flipped = this.cards
            .map((card, index) => card.flipped ? index : -1)
            .filter(i => i >= 0);

        const state = {
            s: this.seed,
            g: this.gridSize,
            t: this.currentTeam === 'red' ? 'r' : 'b',
            f: flipped,
            o: this.gameOver ? 1 : 0
        };

        return btoa(JSON.stringify(state));
    }

    decodeGameState(encoded) {
        try {
            const state = JSON.parse(atob(encoded));
            return {
                seed: state.s,
                gridSize: state.g,
                currentTeam: state.t === 'r' ? 'red' : 'blue',
                flipped: state.f,
                gameOver: state.o === 1
            };
        } catch (e) {
            return null;
        }
    }

    updateUrl() {
        window.location.hash = this.encodeGameState();
    }

    copyGameLink() {
        const url = window.location.href;
        navigator.clipboard.writeText(url).then(() => {
            const btn = document.getElementById('copy-link-btn');
            const originalText = btn.textContent;
            btn.textContent = '✓ Скопировано!';
            setTimeout(() => {
                btn.textContent = originalText;
            }, 2000);
        }).catch(err => {
            console.error('Failed to copy:', err);
            prompt('Скопируйте ссылку:', window.location.href);
        });
    }
}

// Initialize game when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.game = new CodenamesGame();
});
