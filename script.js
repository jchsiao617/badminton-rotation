class BadmintonApp {
    constructor() {
        this.state = {
            players: [], // { id, name, gamesPlayed, consecutiveRest }
            courtCount: 2,
            balanceCourts: false,
            round: 0,
            activeMatches: [], // [[p1, p2, p3, p4], ...]
            waitingList: []
        };

        this.ui = {
            setupView: document.getElementById('setup-view'),
            dashboardView: document.getElementById('dashboard-view'),
            courtInput: document.getElementById('court-count'),
            playerInput: document.getElementById('player-input'),
            playerCount: document.getElementById('player-count'),
            startBtn: document.getElementById('start-btn'),
            courtsContainer: document.getElementById('courts-container'),
            waitingContainer: document.getElementById('waiting-container'),
            roundNumber: document.getElementById('round-number'),
            totalPlayersDisplay: document.getElementById('total-players-display'),
            nextRoundBtn: document.getElementById('next-round-btn'),
            endSessionBtn: document.getElementById('end-session-btn')
        };

        this.bindEvents();
    }

    bindEvents() {
        this.ui.playerInput.addEventListener('input', () => this.updatePlayerCount());
        this.ui.startBtn.addEventListener('click', () => this.startSession());
        this.ui.nextRoundBtn.addEventListener('click', () => this.nextRound());
        this.ui.endSessionBtn.addEventListener('click', () => this.endSession());
    }

    updatePlayerCount() {
        const lines = this.ui.playerInput.value.trim().split('\n').filter(n => n.trim());
        this.ui.playerCount.textContent = lines.length;
    }

    startSession() {
        const lines = this.ui.playerInput.value.trim().split('\n').filter(n => n.trim());
        const courts = parseInt(this.ui.courtInput.value);
        const balanceCourts = document.getElementById('balance-courts').checked;

        if (lines.length < 4) {
            alert('You need at least 4 players to start.');
            return;
        }
        if (courts < 1) {
            alert('You need at least 1 court.');
            return;
        }

        // Initialize State with Skill Levels
        this.state.players = lines.map((line, index) => {
            const parts = line.split(',');
            const name = parts[0].trim();
            let level = 5; // Default level
            if (parts.length > 1) {
                const parsedLevel = parseInt(parts[1].trim());
                if (!isNaN(parsedLevel)) {
                    level = Math.max(1, Math.min(10, parsedLevel));
                }
            }
            return {
                id: index,
                name: name,
                level: level,
                gamesPlayed: 0,
                consecutiveRest: 0
            };
        });

        this.state.courtCount = courts;
        this.state.balanceCourts = balanceCourts;
        this.state.round = 0;

        // Switch View
        this.ui.setupView.classList.remove('active');
        this.ui.dashboardView.classList.add('active');
        this.ui.totalPlayersDisplay.textContent = this.state.players.length;

        this.nextRound();
    }

    endSession() {
        if (confirm('Are you sure you want to end the session? All progress will be lost.')) {
            location.reload();
        }
    }

    nextRound() {
        // 1. Update stats from previous round (if not first round)
        if (this.state.round > 0) {
            this.updateStats();
        }

        this.state.round++;
        this.ui.roundNumber.textContent = this.state.round;

        // 2. Select players for this round
        const { playing, waiting } = this.selectPlayers();
        this.state.waitingList = waiting;

        // 3. Assign to courts with balancing
        this.assignCourts(playing);

        // 4. Render
        this.render();
    }

    updateStats() {
        const playingIds = new Set(this.state.activeMatches.flat().map(p => p.id));

        this.state.players.forEach(player => {
            if (playingIds.has(player.id)) {
                player.gamesPlayed++;
                player.consecutiveRest = 0;
            } else {
                player.consecutiveRest++;
            }
        });
    }

    selectPlayers() {
        // Algorithm:
        // 1. Priority: Consecutive Rest >= 2 (Must Play)
        // 2. Sort players by Games Played (Ascending).
        // 3. If games played are equal, use Random to break ties.

        const sortedPlayers = [...this.state.players].sort((a, b) => {
            // Priority 1: Prevent 3 consecutive rests
            // If one has rested >= 2 times and the other hasn't, the one who rested wins priority.
            const aMustPlay = a.consecutiveRest >= 2;
            const bMustPlay = b.consecutiveRest >= 2;

            if (aMustPlay && !bMustPlay) return -1; // a comes first
            if (!aMustPlay && bMustPlay) return 1;  // b comes first

            // Priority 2: Games Played
            if (a.gamesPlayed !== b.gamesPlayed) {
                return a.gamesPlayed - b.gamesPlayed;
            }

            // Priority 3: Random
            return 0.5 - Math.random();
        });

        const totalSlots = this.state.courtCount * 4;
        const playing = sortedPlayers.slice(0, totalSlots);
        const waiting = sortedPlayers.slice(totalSlots);

        return { playing, waiting };
    }

    assignCourts(playingPlayers) {
        this.state.activeMatches = [];

        if (this.state.balanceCourts) {
            // Sort by Level Descending (Strongest first)
            playingPlayers.sort((a, b) => b.level - a.level);
        } else {
            // Shuffle playing players (Random mix)
            for (let i = playingPlayers.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [playingPlayers[i], playingPlayers[j]] = [playingPlayers[j], playingPlayers[i]];
            }
        }

        for (let i = 0; i < playingPlayers.length; i += 4) {
            const matchPlayers = playingPlayers.slice(i, i + 4);

            if (matchPlayers.length === 4) {
                // Balance this match
                // Sort by level (Desc)
                matchPlayers.sort((a, b) => b.level - a.level);

                // Team 1: Best (0) + Worst (3)
                // Team 2: 2nd Best (1) + 3rd Best (2)
                const balancedMatch = [
                    matchPlayers[0], // Best
                    matchPlayers[3], // Worst
                    matchPlayers[1], // 2nd Best
                    matchPlayers[2]  // 3rd Best
                ];
                this.state.activeMatches.push(balancedMatch);
            } else if (matchPlayers.length > 0) {
                // Partial match (shouldn't happen if courts * 4 <= players)
                this.state.activeMatches.push(matchPlayers);
            }
        }
    }

    render() {
        // Render Courts
        this.ui.courtsContainer.innerHTML = '';
        this.state.activeMatches.forEach((match, index) => {
            const courtEl = document.createElement('div');
            courtEl.className = 'court-card';

            const p = [...match];
            while (p.length < 4) p.push({ name: '---', level: '-' });

            // Calculate Team Levels
            const t1Level = (p[0].level !== '-' && p[1].level !== '-') ? (p[0].level + p[1].level) : '-';
            const t2Level = (p[2].level !== '-' && p[3].level !== '-') ? (p[2].level + p[3].level) : '-';

            courtEl.innerHTML = `
                <div class="court-header">
                    Court ${index + 1} 
                    <span style="font-size: 0.8em; font-weight: normal; opacity: 0.8">
                        (Lv ${t1Level} vs ${t2Level})
                    </span>
                </div>
                <div class="court-players">
                    <div class="team">
                        <div class="player-chip">${p[0].name} <span style="opacity:0.6; font-size:0.8em">(${p[0].level})</span></div>
                        <div class="player-chip">${p[1].name} <span style="opacity:0.6; font-size:0.8em">(${p[1].level})</span></div>
                    </div>
                    <div class="vs">VS</div>
                    <div class="team">
                        <div class="player-chip">${p[2].name} <span style="opacity:0.6; font-size:0.8em">(${p[2].level})</span></div>
                        <div class="player-chip">${p[3].name} <span style="opacity:0.6; font-size:0.8em">(${p[3].level})</span></div>
                    </div>
                </div>
            `;
            this.ui.courtsContainer.appendChild(courtEl);
        });

        // Render Waiting List
        this.ui.waitingContainer.innerHTML = '';
        this.state.waitingList.forEach(player => {
            const el = document.createElement('div');
            el.className = 'waiting-player';
            if (player.consecutiveRest >= 1) {
                el.classList.add('priority');
            }
            el.innerHTML = `${player.name} <span style="opacity:0.6; font-size:0.8em">(${player.level})</span>`;
            this.ui.waitingContainer.appendChild(el);
        });
    }
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    new BadmintonApp();
});
