
"use strict";

/* ========================================
   1. Game Configuration
======================================== */

const CONFIG = Object.freeze({
    worldSize: 1800,
    playerSpeed: 220,
    boostSpeed: 360,
    maxHealth: 100,
    botCount: 14,
    itemCount: 65,
    treeCount: 100,
    gameDuration: 180,
    abilityDuration: 4,
    abilityCooldown: 12,
    initialZone: 850,
    minimumZone: 180
});

/* ========================================
   2. DOM Elements
======================================== */

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const UI = {
    menu: document.getElementById("menu"),
    heading: document.getElementById("heading"),
    message: document.getElementById("message"),
    stats: document.getElementById("stats"),
    start: document.getElementById("start"),
    pause: document.getElementById("pause"),
    power: document.getElementById("power"),
    ability: document.getElementById("ability")
};

/* ========================================
   3. Game State
======================================== */

const keys = new Set();

const game = {
    status: "menu",
    score: 0,
    elapsed: 0,
    zone: CONFIG.initialZone,
    cooldown: 0,
    activeAbility: 0,
    selectedAbility: "Shield",
    player: null,
    bots: [],
    items: [],
    trees: [],
    buildings: []
};

const center = {
    x: CONFIG.worldSize / 2,
    y: CONFIG.worldSize / 2
};

/* ========================================
   4. Utility Functions
======================================== */

function random(min, max) {
    return min + Math.random() * (max - min);
}

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function distance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
}

function randomPosition() {
    return {
        x: random(40, CONFIG.worldSize - 40),
        y: random(40, CONFIG.worldSize - 40)
    };
}

function resizeCanvas() {
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
}

/* ========================================
   5. World Initialization
======================================== */

function createItem() {
    return {
        ...randomPosition(),
        type: Math.random() < 0.2 ? "health" : "crystal"
    };
}

function resetGame() {
    game.score = 0;
    game.elapsed = 0;
    game.cooldown = 0;
    game.activeAbility = 0;
    game.zone = CONFIG.initialZone;

    game.selectedAbility = UI.ability.value;

    game.player = {
        ...center,
        health: CONFIG.maxHealth
    };

    game.bots = Array.from(
        { length: CONFIG.botCount },
        () => ({
            ...randomPosition(),
            phase: random(0, Math.PI * 2)
        })
    );

    game.items = Array.from(
        { length: CONFIG.itemCount },
        createItem
    );

    game.trees = Array.from(
        { length: CONFIG.treeCount },
        () => ({
            ...randomPosition(),
            radius: random(14, 32)
        })
    );

    game.buildings = Array.from(
        { length: 12 },
        randomPosition
    );

    keys.clear();
}

/* ========================================
   6. Game Lifecycle
======================================== */

function startGame() {
    if (game.status !== "paused") {
        resetGame();
    }

    game.status = "playing";
    UI.menu.hidden = true;
}

function togglePause() {
    if (game.status === "playing") {
        game.status = "paused";

        UI.heading.textContent = "Game Paused";
        UI.message.textContent = "Continue when ready.";
        UI.start.textContent = "Resume";
        UI.menu.hidden = false;

        keys.clear();
    } else if (game.status === "paused") {
        startGame();
    }
}

function finishGame(won) {
    game.status = "finished";

    UI.heading.textContent = won
        ? "🏆 Arena Champion!"
        : "Game Over";

    UI.message.textContent =
        `Score: ${game.score} | Time: ${Math.floor(game.elapsed)}s`;

    UI.start.textContent = "Play Again";
    UI.menu.hidden = false;
}

/* ========================================
   7. Character Abilities
======================================== */

function activateAbility() {
    if (
        game.status !== "playing" ||
        game.cooldown > 0
    ) {
        return;
    }

    game.activeAbility = CONFIG.abilityDuration;
    game.cooldown = CONFIG.abilityCooldown;
}

function hasAbility(name) {
    return (
        game.activeAbility > 0 &&
        game.selectedAbility === name
    );
}

/* ========================================
   8. Player Movement
======================================== */

function updatePlayer(deltaTime) {
    const player = game.player;

    let dx = 0;
    let dy = 0;

    if (keys.has("w") || keys.has("arrowup")) dy--;
    if (keys.has("s") || keys.has("arrowdown")) dy++;
    if (keys.has("a") || keys.has("arrowleft")) dx--;
    if (keys.has("d") || keys.has("arrowright")) dx++;

    const length = Math.hypot(dx, dy) || 1;

    const speed = hasAbility("Speed")
        ? CONFIG.boostSpeed
        : CONFIG.playerSpeed;

    player.x = clamp(
        player.x + (dx / length) * speed * deltaTime,
        15,
        CONFIG.worldSize - 15
    );

    player.y = clamp(
        player.y + (dy / length) * speed * deltaTime,
        15,
        CONFIG.worldSize - 15
    );
}

/* ========================================
   9. Roaming Bots
======================================== */

function updateBots(deltaTime) {
    for (const bot of game.bots) {
        bot.phase += deltaTime * 0.7;

        bot.x = clamp(
            bot.x + Math.cos(bot.phase) * 75 * deltaTime,
            20,
            CONFIG.worldSize - 20
        );

        bot.y = clamp(
            bot.y + Math.sin(bot.phase) * 75 * deltaTime,
            20,
            CONFIG.worldSize - 20
        );

        if (
            distance(bot, game.player) < 32 &&
            !hasAbility("Shield")
        ) {
            game.player.health -= 20 * deltaTime;
        }
    }
}

/* ========================================
   10. Collectibles
======================================== */

function updateItems() {
    game.items = game.items.filter(item => {
        if (distance(item, game.player) > 28) {
            return true;
        }

        if (item.type === "health") {
            game.player.health = Math.min(
                CONFIG.maxHealth,
                game.player.health + 20
            );
        } else {
            game.score += 10;
        }

        return false;
    });

    if (game.items.length < 35) {
        game.items.push(createItem());
    }
}

/* ========================================
   11. Safe Zone
======================================== */

function updateZone(deltaTime) {
    game.zone = Math.max(
        CONFIG.minimumZone,
        CONFIG.initialZone - game.elapsed * 3
    );

    if (distance(game.player, center) > game.zone) {
        game.player.health -= 12 * deltaTime;
    }
}

/* ========================================
   12. Main Game Update
======================================== */

function update(deltaTime) {
    game.elapsed += deltaTime;

    game.cooldown = Math.max(
        0,
        game.cooldown - deltaTime
    );

    game.activeAbility = Math.max(
        0,
        game.activeAbility - deltaTime
    );

    updatePlayer(deltaTime);
    updateBots(deltaTime);
    updateItems();
    updateZone(deltaTime);

    if (game.player.health <= 0) {
        finishGame(false);
    } else if (game.elapsed >= CONFIG.gameDuration) {
        finishGame(true);
    }
}

/* ========================================
   13. Drawing Utilities
======================================== */

function drawCircle(x, y, radius, color) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
}

/* ========================================
   14. Environment Rendering
======================================== */

function drawTerrain() {
    ctx.fillStyle = "#416c46";

    ctx.fillRect(
        0, 0,
        CONFIG.worldSize,
        CONFIG.worldSize
    );

    ctx.strokeStyle = "#ffffff0b";

    for (let i = 0; i <= CONFIG.worldSize; i += 60) {
        ctx.beginPath();

        ctx.moveTo(i, 0);
        ctx.lineTo(i, CONFIG.worldSize);

        ctx.moveTo(0, i);
        ctx.lineTo(CONFIG.worldSize, i);

        ctx.stroke();
    }
}

function drawTrees() {
    for (const tree of game.trees) {
        const { x, y, radius } = tree;

        drawCircle(x + 7, y + 10, radius, "#263e30");
        drawCircle(x, y, radius, "#245b39");
        drawCircle(x - 5, y - 5, radius * 0.7, "#387b48");
    }
}

function drawBuildings() {
    for (const building of game.buildings) {
        const { x, y } = building;

        ctx.fillStyle = "#253b35";
        ctx.fillRect(x - 35, y - 25, 80, 65);

        ctx.fillStyle = "#b68a63";
        ctx.fillRect(x - 40, y - 35, 80, 60);

        ctx.fillStyle = "#d4ad83";
        ctx.fillRect(x - 40, y - 35, 80, 8);
    }
}

/* ========================================
   15. Entity Rendering
======================================== */

function drawCharacter(entity, color, radius) {
    const { x, y } = entity;

    drawCircle(x, y + 6, radius + 2, "#24372e");
    drawCircle(x, y, radius, color);

    // Character eyes
    drawCircle(x - 5, y - 4, 3, "#123a50");
    drawCircle(x + 5, y - 4, 3, "#123a50");
}

function drawItems() {
    for (const item of game.items) {
        const offset = Math.sin(
            game.elapsed * 4 + item.x
        ) * 3;

        ctx.save();

        ctx.translate(item.x, item.y + offset);
        ctx.rotate(Math.PI / 4);

        ctx.fillStyle = item.type === "health"
            ? "#ff9c9c"
            : "#e2ff8b";

        ctx.fillRect(-7, -7, 14, 14);

        ctx.restore();
    }
}

function drawPlayer() {
    const player = game.player;

    drawCharacter(player, "#65d9ff", 17);

    if (game.activeAbility > 0) {
        ctx.strokeStyle = "#d6ff83";
        ctx.lineWidth = 3;

        ctx.beginPath();
        ctx.arc(player.x, player.y, 26, 0, Math.PI * 2);
        ctx.stroke();
    }
}

function drawBots() {
    for (const bot of game.bots) {
        drawCharacter(bot, "#efac67", 15);
    }
}

function drawZone() {
    ctx.strokeStyle = "#8eefff";
    ctx.lineWidth = 5;

    ctx.beginPath();
    ctx.arc(
        center.x,
        center.y,
        game.zone,
        0,
        Math.PI * 2
    );

    ctx.stroke();
}

/* ========================================
   16. Minimap and Dashboard
======================================== */

function drawMinimap() {
    const size = 100;
    const x = canvas.width - size - 20;
    const y = 120;
    const scale = size / CONFIG.worldSize;

    ctx.fillStyle = "#10251ddd";
    ctx.fillRect(x, y, size, size);

    ctx.strokeStyle = "#8eefff";
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.arc(
        x + size / 2,
        y + size / 2,
        game.zone * scale,
        0,
        Math.PI * 2
    );

    ctx.stroke();

    drawCircle(
        x + game.player.x * scale,
        y + game.player.y * scale,
        3,
        "#ffffff"
    );
}

function updateDashboard() {
    const health = Math.max(
        0,
        Math.ceil(game.player.health)
    );

    const remaining = Math.max(
        0,
        Math.ceil(CONFIG.gameDuration - game.elapsed)
    );

    const ability = game.cooldown > 0
        ? `${Math.ceil(game.cooldown)}s`
        : "Ready";

    UI.stats.textContent =
        `HP: ${health} | Score: ${game.score} | ` +
        `Time: ${remaining}s | Ability: ${ability}`;
}

/* ========================================
   17. Main Renderer
======================================== */

function render() {
    ctx.fillStyle = "#203e31";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();

    // Camera follows the player.
    ctx.translate(
        canvas.width / 2 - game.player.x,
        canvas.height / 2 - game.player.y
    );

    drawTerrain();
    drawBuildings();
    drawTrees();
    drawItems();
    drawBots();
    drawPlayer();
    drawZone();

    ctx.restore();

    drawMinimap();
    updateDashboard();
}

/* ========================================
   18. Keyboard Controls
======================================== */

window.addEventListener("keydown", event => {
    if (
        event.target instanceof HTMLSelectElement ||
        event.target instanceof HTMLButtonElement
    ) {
        return;
    }

    const key = event.key.toLowerCase();

    if (key.startsWith("arrow") || key === " ") {
        event.preventDefault();
    }

    keys.add(key);

    if (!event.repeat) {
        if (key === " ") activateAbility();
        if (key === "p") togglePause();
    }
});

window.addEventListener("keyup", event => {
    keys.delete(event.key.toLowerCase());
});

window.addEventListener("blur", () => {
    keys.clear();
});

/* ========================================
   19. Mobile Controls
======================================== */

document.querySelectorAll("[data-key]").forEach(button => {
    const key = button.dataset.key.toLowerCase();

    button.addEventListener("pointerdown", event => {
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        keys.add(key);
    });

    function release() {
        keys.delete(key);
    }

    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
});

/* ========================================
   20. Animation Loop
======================================== */

let previousTime = null;

function gameLoop(currentTime) {
    const deltaTime = previousTime === null
        ? 0
        : Math.min(
            (currentTime - previousTime) / 1000,
            0.05
        );

    previousTime = currentTime;

    if (game.status === "playing") {
        update(deltaTime);
    }

    render();

    requestAnimationFrame(gameLoop);
}

/* ========================================
   21. Initialize Game
======================================== */

function initialize() {
    resizeCanvas();
    resetGame();

    UI.start.addEventListener("click", startGame);
    UI.pause.addEventListener("click", togglePause);
    UI.power.addEventListener("click", activateAbility);

    window.addEventListener("resize", resizeCanvas);

    requestAnimationFrame(gameLoop);
}

initialize();
