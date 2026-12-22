"use strict";

// Game configuration

const $ = id => document.getElementById(id);

const defaults = ["Rock", "Paper", "Scissors"];

const namePool = [
    "Fire", "Water", "Osiris", "Borg", "Dragon",
    "Thunder", "Shadow", "Frost", "Titan", "Phoenix",
    "Storm", "Nova", "Blade", "Venom", "Ghost",
    "Orion", "Atlas", "Luna", "Solar", "Ember",
    "Raven", "Vortex", "Hydra", "Echo", "Onyx",
    "Comet", "Falcon", "Cobra", "Quartz", "Omega"
];

let moves = [...defaults];
let roundId = null;
let commitment = "";
let revealed = null;
let busy = false;

const symbols = {
    rock: "R",
    paper: "P",
    scissors: "S"
};

function symbol(name) {
    return symbols[name.toLowerCase()]
        || name.slice(0, 2).toUpperCase();
}

// API communication

async function post(path, body) {
    const response = await fetch(`/api/${path}`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || "Request failed.");
    }

    return data;
}

// Game controls

function renderMoves() {
    $("moveButtons").replaceChildren();

    moves.forEach((move, index) => {
        const button = document.createElement("button");
        button.className = "move-card";
        button.disabled = busy || !roundId;

        const icon = document.createElement("span");
        icon.className = "move-symbol";
        icon.textContent = `[${symbol(move)}]`;

        button.append(icon, document.createTextNode(move));
        button.addEventListener("click", () => play(index));

        $("moveButtons").append(button);
    });

    $("modeLabel").textContent = `${moves.length}-Move Mode`;
}

function updateControls() {
    renderMoves();
    $("nextRound").disabled = busy;
    $("verifyButton").disabled = busy || !revealed;
    $("saveSettings").disabled = busy;
}

// Dynamic rules

function renderRules() {
    const n = moves.length;
    const half = Math.floor(n / 2);

    $("rulesBody").replaceChildren();

    moves.forEach((move, i) => {
        const beats = [];
        const loses = [];

        moves.forEach((other, j) => {
            const difference = (i - j + n) % n;

            if (difference === 0) return;

            if (difference <= half) {
                beats.push(other);
            } else {
                loses.push(other);
            }
        });

        const row = document.createElement("tr");

        [move, beats.join(", "), loses.join(", ")]
            .forEach(value => {
                const cell = document.createElement("td");
                cell.textContent = value;
                row.append(cell);
            });

        $("rulesBody").append(row);
    });
}

// Start a new round

async function startRound() {
    if (busy) return;

    busy = true;
    roundId = null;
    commitment = "";
    revealed = null;

    $("playerIcon").textContent = "?";
    $("computerIcon").textContent = "?";
    $("playerName").textContent = "Your Move";
    $("computerName").textContent = "Hidden";

    $("resultText").className = "";
    $("resultText").textContent = "Waiting for move";
    $("statusText").textContent = "Initializing round...";

    $("hmacValue").value = "";
    $("secretKey").value = "";
    $("verificationResult").textContent = "";

    updateControls();

    try {
        const data = await post("start", { moves });

        commitment = data.hmac;
        $("hmacValue").value = commitment;
        roundId = data.roundId;

        $("statusText").textContent =
            "Computer committed. Select your move.";
    } catch (error) {
        $("statusText").textContent = error.message;
    } finally {
        busy = false;
        updateControls();
    }
}

// Play a round

async function play(index) {
    if (busy || !roundId) return;

    busy = true;
    updateControls();

    $("playerName").textContent = moves[index];
    $("playerIcon").textContent = symbol(moves[index]);
    $("statusText").textContent = "Playing...";

    try {
        const data = await post("play", {
            roundId,
            playerMove: index
        });

        revealed = data;
        roundId = null;

        $("computerName").textContent = data.computerMove;
        $("computerIcon").textContent = symbol(data.computerMove);

        const messages = {
            Win: "You win.",
            Lose: "You lose.",
            Draw: "Draw."
        };

        $("resultText").textContent = messages[data.result];
        $("resultText").className =
            `result-${data.result.toLowerCase()}`;

        $("statusText").textContent =
            `${data.playerMove} vs ${data.computerMove}`;

        $("secretKey").value = data.key;

        $("verificationResult").textContent =
            "Round complete. HMAC can now be verified.";
    } catch (error) {
        roundId = null;
        $("statusText").textContent =
            `${error.message} Start a new round.`;
    } finally {
        busy = false;
        updateControls();
    }
}

// Independent HMAC verification

async function verifyHmac() {
    if (!revealed || busy) return;

    const current = revealed;
    const originalHmac = commitment;
    const output = $("verificationResult");

    try {
        const keyBytes = Uint8Array.from(
            current.key.match(/.{2}/g),
            byte => parseInt(byte, 16)
        );

        const key = await crypto.subtle.importKey(
            "raw",
            keyBytes,
            {
                name: "HMAC",
                hash: "SHA-256"
            },
            false,
            ["sign"]
        );

        const message = new TextEncoder()
            .encode(current.computerMove);

        const signature = await crypto.subtle.sign(
            "HMAC", key, message
        );

        const calculated = Array.from(
            new Uint8Array(signature),
            byte => byte.toString(16).padStart(2, "0")
        ).join("");

        if (revealed !== current) return;

        const valid = calculated === originalHmac;

        output.className = valid
            ? "mt-3 mb-0 result-win"
            : "mt-3 mb-0 result-lose";

        output.textContent = valid
            ? "[OK] HMAC verified. Computer move unchanged."
            : "[FAIL] HMAC does not match the commitment.";

    } catch (error) {
        if (revealed !== current) return;
        output.textContent = `Verification failed: ${error.message}`;
    }
}

// Settings

function readSettings() {
    return [...$("settingsMoves").querySelectorAll("input")]
        .map(input => input.value.trim());
}

function updateMoveCount() {
    $("moveCount").textContent =
        `${readSettings().length} Moves`;
}

function renderSettings(list) {
    $("settingsMoves").replaceChildren();

    list.forEach(name => {
        const row = document.createElement("div");
        row.className = "settings-item";

        const handle = document.createElement("span");
        handle.className = "drag-handle";
        handle.textContent = "::";
        handle.title = "Drag to reorder";

        const input = document.createElement("input");
        input.className = "form-control";
        input.type = "text";
        input.value = name;
        input.setAttribute("aria-label", "Move name");

        const remove = document.createElement("button");
        remove.className = "btn btn-sm";
        remove.textContent = "x";
        remove.type = "button";
        remove.title = "Remove move";

        remove.addEventListener("click", () => {
            if (readSettings().length <= 3) {
                $("settingsError").textContent =
                    "At least three moves are required.";
                return;
            }

            row.remove();
            updateMoveCount();
            $("settingsError").textContent = "";
        });

        row.append(handle, input, remove);
        $("settingsMoves").append(row);
    });

    updateMoveCount();
}

function randomName(existing) {
    const used = new Set(
        existing.map(name => name.toLowerCase())
    );

    const available = namePool.filter(
        name => !used.has(name.toLowerCase())
    );

    if (available.length) {
        return available[
            Math.floor(Math.random() * available.length)
        ];
    }

    let name;

    do {
        const first = namePool[
            Math.floor(Math.random() * namePool.length)
        ];

        const second = namePool[
            Math.floor(Math.random() * namePool.length)
        ];

        name = `${first} ${second}`;

        if (used.has(name.toLowerCase())) {
            name += ` ${crypto.randomUUID().slice(0, 8)}`;
        }
    } while (used.has(name.toLowerCase()));

    return name;
}

$("settingsModal").addEventListener("show.bs.modal", () => {
    renderSettings(moves);
    $("settingsError").textContent = "";
});

new Sortable($("settingsMoves"), {
    animation: 120,
    handle: ".drag-handle",
    ghostClass: "sortable-ghost"
});

$("addMoves").addEventListener("click", () => {
    const list = readSettings();

    list.push(randomName(list));
    list.push(randomName(list));

    renderSettings(list);
    $("settingsError").textContent = "";
});

$("resetMoves").addEventListener("click", () => {
    renderSettings(defaults);
    $("settingsError").textContent = "";
});

$("saveSettings").addEventListener("click", () => {
    if (busy) return;

    const list = readSettings();
    const error = $("settingsError");

    if (list.length < 3 || list.length % 2 === 0) {
        error.textContent =
            "Use an odd number of moves, minimum 3.";
        return;
    }

    if (list.some(name => !name)) {
        error.textContent = "Move names cannot be empty.";
        return;
    }

    if (new Set(list.map(name => name.toLowerCase())).size
        !== list.length) {
        error.textContent = "Move names must be unique.";
        return;
    }

    moves = list;

    bootstrap.Modal
        .getOrCreateInstance($("settingsModal"))
        .hide();

    renderRules();
    startRound();
});

// Clipboard

async function copyValue(inputId, buttonId) {
    const value = $(inputId).value;

    if (!value) return;

    try {
        await navigator.clipboard.writeText(value);
        $(buttonId).textContent = "Copied";

        setTimeout(() => {
            $(buttonId).textContent = "Copy";
        }, 1200);
    } catch {
        $(inputId).select();
    }
}

$("copyHmac").addEventListener("click", () =>
    copyValue("hmacValue", "copyHmac")
);

$("copyKey").addEventListener("click", () =>
    copyValue("secretKey", "copyKey")
);

$("nextRound").addEventListener("click", startRound);
$("verifyButton").addEventListener("click", verifyHmac);

// Initialization

renderRules();
startRound();

// Game help assistant

let helpBusy = false;

function clearHelpHistory() {
    $("helpHistory").replaceChildren();

    const empty = document.createElement("p");
    empty.className = "text-secondary mb-0";
    empty.textContent = "No questions yet.";

    $("helpHistory").append(empty);
}

$("helpForm").addEventListener("submit", async event => {
    event.preventDefault();

    if (helpBusy) return;

    const question = $("helpQuestion").value.trim();

    if (!question) return;

    const configuration = [...moves];

    helpBusy = true;
    $("askButton").disabled = true;
    $("askButton").textContent = "...";
    $("helpQuestion").disabled = true;
    $("clearHelp").disabled = true;

    const history = $("helpHistory");

    if (!history.querySelector(".help-entry")) {
        history.replaceChildren();
    }

    const entry = document.createElement("div");
    entry.className = "help-entry";

    const query = document.createElement("p");
    query.className = "help-question";
    query.textContent = "> " + question;

    const answer = document.createElement("p");
    answer.className = "help-answer";
    answer.textContent = "Processing...";

    entry.append(query, answer);
    history.append(entry);

    history.scrollTop = history.scrollHeight;
    $("helpQuestion").value = "";

    try {
        const data = await post("help", {
            question,
            moves: configuration
        });

        if (JSON.stringify(configuration) !== JSON.stringify(moves)) {
            answer.textContent =
                "Game settings changed. Ask again using the current rules.";
        } else {
            answer.textContent = data.answer;
        }
    } catch (error) {
        answer.classList.add("help-error");

        answer.textContent =
            "Assistant unavailable or usage limit reached. Try again later.";
    } finally {
        helpBusy = false;

        $("askButton").disabled = false;
        $("askButton").textContent = "Ask";
        $("helpQuestion").disabled = false;
        $("clearHelp").disabled = false;

        history.scrollTop = history.scrollHeight;
        $("helpQuestion").focus();
    }
});

$("clearHelp").addEventListener("click", clearHelpHistory);

$("saveSettings").addEventListener("click", () => {
    if (!$("settingsError").textContent && !helpBusy) {
        clearHelpHistory();
    }
});
