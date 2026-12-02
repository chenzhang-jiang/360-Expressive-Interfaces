const canvas = document.getElementById("space");
const ctx = canvas.getContext("2d");

const palette = [
    "#75c9ff", "#496fe8", "#b79aff", "#ee9bd7", "#ffd49f"
];
const hints = [
    "",
    "Catch any planet.",
    "Pop every bubble.",
    "Hold still to feed the fish. Click to scatter them.",
    "Move to draw. Click for planets. Space to pause.",
    ""
];

let stage = 0;
let level = 1;
let planetSpeed = 2.5;
let finished = false;
let journey = true;

let shapes = [];
let sparks = [];
let art = [];
let cards = [];

let width = 0;
let height = 0;
let mouseX = -1000;
let mouseY = -1000;

let lastMove = 0;
let lastSpawn = 0;
let lastFrame = 0;
let hintTimer;
let musicTimer;

let gathered = false;
let scatterUntil = 0;

let drawingPaused = false;
let connectStars = false;

let soundOn = false;
let archiveDB;
const music = document.getElementById("music");
const pop = document.getElementById("pop");
const success = document.getElementById("success");
const artworkBackground = new Image();
artworkBackground.src = artworkBackgroundData;

function loadArchive() {
    if (!window.indexedDB) {
        return;
    }
    let request;
    try {
        request = indexedDB.open("UNWIND-artwork", 1);
    } catch (error) {
        console.warn("Artwork storage is unavailable.");
        return;
    }
    request.onupgradeneeded = function () {
        request.result.createObjectStore("artworks", { autoIncrement: true });
    };
    request.onsuccess = function () {
        let db = request.result;
        let transaction = db.transaction("artworks", "readonly");
        let store = transaction.objectStore("artworks");
        let saved = store.getAll();
        saved.onsuccess = function () {
            let newCards = cards.slice();
            cards = saved.result.concat(newCards);
            archiveDB = db;
            for (let i = 0; i < newCards.length; i++) {
                storeArtwork(newCards[i]);
            }
            if (stage === 5) {
                renderCards();
            }
        };
    };
    request.onerror = function () {
        console.warn("Artwork storage is unavailable. Download your artwork to keep it.");
    };
}

function storeArtwork(image) {
    if (!archiveDB) {
        return;
    }
    let transaction = archiveDB.transaction("artworks", "readwrite");
    let store = transaction.objectStore("artworks");
    store.add(image);
    transaction.onerror = function () {
        alert("Browser storage is full or unavailable. Download your artwork to keep it.");
    };
}
// Basic drawing and random numbers (Classes 9-11).
function random(min, max) {
    return min + Math.random() * (max - min);
}

function color() {
    let number = Math.random() * palette.length;
    let index = Math.floor(number);
    return palette[index];
}

function circle(x, y, radius, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
}

function resize() {
    let oldWidth = width || window.innerWidth;
    let oldHeight = height || window.innerHeight;
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width;
    canvas.height = height;
    let lists = [shapes, sparks, art];
    for (let i = 0; i < lists.length; i++) {
        for (let j = 0; j < lists[i].length; j++) {
            lists[i][j].x *= width / oldWidth;
            lists[i][j].y *= height / oldHeight;
        }
    }
}

function seed(count, minRadius, maxRadius) {
    shapes = [];
    for (let i = 0; i < count; i++) {
        let p = {
            x: random(width * 0.12, width * 0.88),
            y: random(height * 0.18, height * 0.78),
            r: random(minRadius, maxRadius),
            vx: random(-1.5, 1.5),
            vy: random(-1.5, 1.5),
            color: color(),
            phase: random(0, Math.PI * 2),
            offsetX: random(-60, 60),
            offsetY: random(-45, 45)
        };
        shapes.push(p);
    }
}

function showHint(message) {
    let hint = document.getElementById("hint");
    clearTimeout(hintTimer);
    hint.textContent = message;
    hint.classList.add("visible");
    hintTimer = setTimeout(function () {
        hint.classList.remove("visible");
    }, 2400);
}

function instructions() {
    if (stage === 1) {
        showHint("Level " + level + " - Catch any planet.");
    } else if (stage === 3 && gathered) {
        showHint("Click to scatter the fish. Continue when ready.");
    } else if (stage > 0 && stage < 5) {
        showHint(hints[stage]);
    }
}

function enter(n) {
    stage = n;
    finished = false;
    shapes = [];
    sparks = [];
    mouseX = -1000;
    mouseY = -1000;
    lastMove = performance.now();
    lastSpawn = 0;
    canvas.className = "stage-" + n;
    document.getElementById("intro").hidden = n !== 0;
    document.getElementById("gameMenu").hidden = true;
    document.getElementById("help").hidden = n === 0 || n === 5;
    document.getElementById("home").hidden = n === 0;
    document.getElementById("skip").hidden = n < 1 || n > 3;
    document.getElementById("studio").hidden = n !== 4;
    document.getElementById("archive").hidden = n !== 5;
    document.getElementById("levelLabel").hidden = n !== 1;
    document.getElementById("levelMessage").hidden = true;
    document.getElementById("driftNext").hidden = true;
    document.getElementById("hint").classList.remove("visible");
    clearTimeout(hintTimer);
    if (n === 1) {
        if (level === 1) {
            seed(24, 18, 40);
            planetSpeed = 2.5;
        } else if (level === 2) {
            seed(16, 16, 34);
            planetSpeed = 4;
        } else {
            seed(8, 14, 28);
            planetSpeed = 5.5;
        }
        document.getElementById("levelLabel").textContent = "LEVEL " + level + " / 3";
    } else if (n === 2) {
        seed(9, 22, 42);
    } else if (n === 3) {
        gathered = false;
        scatterUntil = 0;
        let count = Math.floor(width * height / 11000);
        seed(Math.min(85, Math.max(35, count)), 5, 10);
    } else if (n === 4) {
        art = [];
        connectStars = false;
        drawingPaused = false;
        updateDrawButtons();
    } else if (n === 5) {
        renderCards();
    }
    instructions();
}

function startGame(n, fullJourney) {
    journey = fullJourney;
    level = 1;
    enter(n);
}

function openMenu() {
    enter(0);
    document.getElementById("intro").hidden = true;
    document.getElementById("gameMenu").hidden = false;
}

function playSound(audio) {
    if (soundOn) {
        music.volume = 0.05;
        clearTimeout(musicTimer);
        musicTimer = setTimeout(function () {
            music.volume = 0.12;
        }, 1100);
        audio.currentTime = 0;
        audio.play().catch(function () {});
    }
}

function completeLevel() {
    finished = true;
    document.getElementById("hint").classList.remove("visible");
    clearTimeout(hintTimer);
    let message = document.getElementById("levelMessage");
    let text = document.getElementById("levelText");
    let next = document.getElementById("nextLevel");
    if (stage === 1) {
        text.textContent = "Level " + level + " complete.";
        if (level < 3) {
            next.textContent = "Next level";
        } else {
            if (journey) {
                next.textContent = "Next level";
            } else {
                next.textContent = "Choose a game";
            }
        }
    } else {
        text.textContent = "You released every bubble.";
        if (journey) {
            next.textContent = "Next level";
        } else {
            next.textContent = "Choose a game";
        }
    }
    message.hidden = false;
    playSound(success);
}

function position(event) {
    let rect = canvas.getBoundingClientRect();
    return {
        x: (event.clientX - rect.left) * canvas.width / rect.width,
        y: (event.clientY - rect.top) * canvas.height / rect.height
    };
}

function burst(x, y, count) {
    for (let i = 0; i < count; i++) {
        sparks.push({
            x: x, y: y, r: random(1, 3),
            vx: random(-5, 5), vy: random(-5, 5),
            color: color(), life: 1
        });
    }
}

function paint(x, y, kind) {
    let radius = random(2, 8);
    if (kind === "planet") {
        radius = random(14, 44);
    }
    art.push({
        x: x,
        y: y,
        r: radius,
        color: color(),
        kind: kind
    });
}

function move(event) {
    if (finished || stage === 0 || stage === 5) {
        return;
    }
    let p = position(event);
    mouseX = p.x;
    mouseY = p.y;
    lastMove = performance.now();
    if (stage === 4 && !drawingPaused && lastMove - lastSpawn > 24) {
        paint(p.x, p.y, "circle");
        lastSpawn = lastMove;
    }
}

function clickCanvas(event) {
    if (finished || stage === 0 || stage === 5) {
        return;
    }
    let p = position(event);
    mouseX = p.x;
    mouseY = p.y;
    lastMove = performance.now();
    if (stage === 1 || stage === 2) {
        for (let i = shapes.length - 1; i >= 0; i--) {
            let b = shapes[i];
            if (Math.hypot(b.x - p.x, b.y - p.y) <= b.r + 5) {
                if (stage === 1) {
                    completeLevel();
                } else {
                    shapes.splice(i, 1);
                    burst(b.x, b.y, 60);
                    playSound(pop);
                }
                break;
            }
        }
    } else if (stage === 3) {
        scatterUntil = performance.now() + 2800;
        for (let i = 0; i < shapes.length; i++) {
            let f = shapes[i];
            let dx = f.x - p.x;
            let dy = f.y - p.y;
            let d = Math.max(1, Math.hypot(dx, dy));
            f.vx = dx / d * 6;
            f.vy = dy / d * 6;
        }
        burst(p.x, p.y, 25);
        if (gathered && document.getElementById("driftNext").hidden) {
            document.getElementById("driftNext").hidden = false;
            if (journey) {
                document.getElementById("driftNext").textContent = "Next level";
            } else {
                document.getElementById("driftNext").textContent = "Choose a game";
            }
            playSound(success);
        }
    } else if (stage === 4) {
        if (drawingPaused) {
            toggleDrawingPause();
        } else {
            paint(p.x, p.y, "planet");
        }
    }
}

function bounce(p) {
    if (p.x < p.r || p.x > width - p.r) {
        p.vx = -p.vx;
        p.x = Math.max(p.r, Math.min(width - p.r, p.x));
    }
    if (p.y < p.r || p.y > height - p.r) {
        p.vy = -p.vy;
        p.y = Math.max(p.r, Math.min(height - p.r, p.y));
    }
}

function limitSpeed(p, max) {
    let speed = Math.hypot(p.vx, p.vy);
    if (speed > max) {
        p.vx = p.vx / speed * max;
        p.vy = p.vy / speed * max;
    }
}

function orb(p, t) {
    let r = p.r * (1 + 0.045 * Math.sin(t * 0.003 + p.phase));
    circle(p.x, p.y, r, p.color);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r - 2, 0, Math.PI * 2);
    ctx.strokeStyle = "#ffffff55";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    circle(p.x - r * 0.3, p.y - r * 0.3, r * 0.17, "#ffffff44");
}

function fish(p, t) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(p.vy, p.vx));
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.r, p.r * 0.43, 0, 0, Math.PI * 2);
    ctx.fill();
    let tail = Math.sin(t * 0.009 + p.phase) * 2;
    ctx.beginPath();
    ctx.moveTo(-p.r * 0.65, 0);
    ctx.lineTo(-p.r * 1.7, -p.r * 0.5 + tail);
    ctx.lineTo(-p.r * 1.7, p.r * 0.5 + tail);
    ctx.closePath();
    ctx.fill();
    circle(p.r * 0.55, -p.r * 0.12, 0.9, "#10132f");
    ctx.restore();
}

function drawDeparture(t) {
    ctx.save();
    let scale = Math.max(width / 900, height / 550);
    ctx.translate((width - 900 * scale) / 2, (height - 550 * scale) / 2);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#6032d6';
    ctx.fillRect(0, 0, 900, 550);
    let sky = ctx.createLinearGradient(0, 100, 0, 370);
    sky.addColorStop(0, '#354fe0');
    sky.addColorStop(.55, '#f052b4');
    sky.addColorStop(1, '#ff9973');
    function windowFrame(x, w) {
        ctx.fillStyle = '#ffad69';
        ctx.beginPath();
        ctx.roundRect(x, 65, w, 400, 54);
        ctx.fill();
        ctx.fillStyle = '#24265c';
        ctx.beginPath();
        ctx.roundRect(x + 9, 74, w - 18, 382, 45);
        ctx.fill();
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x + 17, 82, w - 34, 366, 38);
        ctx.clip();
        ctx.fillStyle = sky;
        ctx.fillRect(x, 82, w, 366);
        ctx.fillStyle = '#347fb6';
        ctx.fillRect(x, 330, w, 125);
        for (let i = 0; i < 16; i++) {
            ctx.fillStyle = '#9ccdf944';
            ctx.fillRect(x + (i * 97 + t * .025) % w, 338 + i * 7, 55, 1.5);
        }
        let q = x + w * .50 + Math.sin(t * .00025) * 12;
        ctx.fillStyle = '#253e70';
        ctx.beginPath();
        ctx.moveTo(q - 145, 418);
        ctx.lineTo(q - 95, 374);
        ctx.lineTo(q - 30, 356);
        ctx.lineTo(q + 55, 364);
        ctx.lineTo(q + 145, 418);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#b74e70';
        ctx.fillRect(q - 40, 307, 100, 62);
        ctx.fillStyle = '#ed847b';
        ctx.beginPath();
        ctx.moveTo(q - 52, 308);
        ctx.lineTo(q - 15, 281);
        ctx.lineTo(q + 38, 281);
        ctx.lineTo(q + 72, 308);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffd39b';
        ctx.fillRect(q - 24, 321, 18, 23);
        ctx.fillStyle = '#514587';
        ctx.fillRect(q + 8, 321, 28, 23);
        ctx.restore();
    }
    windowFrame(-35, 665);
    windowFrame(720, 280);
    ctx.fillStyle = '#362879';
    ctx.fillRect(309, 0, 15, 550);
    ctx.fillRect(0, 487, 900, 63);
    for (let i = 0; i < 20; i++) {
        ctx.fillStyle = '#7960d344';
        ctx.fillRect(i * 47, 501, 23, 36);
    }
    ctx.fillStyle = '#15102c33';
    ctx.fillRect(0, 0, 900, 550);
    ctx.restore();
}

function animate(t) {
    requestAnimationFrame(animate);
    let dt = Math.min(2, (t - lastFrame) / 16.67 || 1);
    lastFrame = t;
    if (finished) {
        return;
    }
    ctx.clearRect(0, 0, width, height);
    if (stage === 0) {
        drawDeparture(t);
        return;
    }
    let nearby = 0;
    for (let i = 0; i < shapes.length; i++) {
        let p = shapes[i];
        let dx = p.x - mouseX;
        let dy = p.y - mouseY;
        let d = Math.max(1, Math.hypot(dx, dy));
        if (stage === 1) {
            if (mouseX >= 0 && d < 155) {
                p.vx += dx / d * 0.18 * level * dt;
                p.vy += dy / d * 0.18 * level * dt;
            }
            p.vx *= 0.985;
            p.vy *= 0.985;
            if (Math.hypot(p.vx, p.vy) < 0.3) {
                p.vx += Math.cos(p.phase) * 0.15;
                p.vy += Math.sin(p.phase) * 0.15;
            }
            limitSpeed(p, planetSpeed);
        } else if (stage === 3) {
            if (t < scatterUntil) {
                p.vx *= 0.985;
                p.vy *= 0.985;
            } else if (mouseX >= 0 && (t - lastMove > 450 || d < 210)) {
                p.vx = p.vx * 0.84 + (mouseX + p.offsetX - p.x) * 0.025;
                p.vy = p.vy * 0.84 + (mouseY + p.offsetY - p.y) * 0.025;
                limitSpeed(p, 3.6);
                if (d < 100) {
                    nearby++;
                }
            } else {
                p.vx += Math.sin(t * 0.001 + p.phase) * 0.035;
                p.vy += Math.cos(t * 0.0013 + p.phase) * 0.035;
                limitSpeed(p, 1.7);
            }
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        bounce(p);
        if (stage === 3) {
            fish(p, t);
        } else {
            orb(p, t);
        }
    }
    if (stage === 3 && !gathered && nearby >= shapes.length * 0.75) {
        gathered = true;
        showHint("Now click the water to scatter the fish.");
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
        let p = sparks[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= 0.018 * dt;
        if (p.life <= 0) {
            sparks.splice(i, 1);
        } else {
            ctx.globalAlpha = p.life;
            ctx.shadowBlur = 8;
            ctx.shadowColor = p.color;
            circle(p.x, p.y, p.r, p.color);
            ctx.shadowBlur = 0;
        }
    }
    ctx.globalAlpha = 1;
    if (stage === 2 && shapes.length === 0 && sparks.length === 0) {
        completeLevel();
    }
    if (stage === 4) {
        drawArt(ctx);
    }
}

function drawArt(context) {
    let previous = null;
    for (let i = 0; i < art.length; i++) {
        let p = art[i];
        if (p.kind === "planet") {
            if (connectStars && previous !== null) {
                context.beginPath();
                context.moveTo(previous.x, previous.y);
                context.lineTo(p.x, p.y);
                context.strokeStyle = "#e4d6ff99";
                context.lineWidth = 1.5;
                context.stroke();
            }
            previous = p;
        }
    }
    for (let i = 0; i < art.length; i++) {
        let p = art[i];
        context.fillStyle = p.color;
        context.beginPath();
        context.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        context.fill();
    }
}

function updateDrawButtons() {
    let lines = document.getElementById("lines");
    if (connectStars) {
        lines.textContent = "Connect stars: on";
    } else {
        lines.textContent = "Connect stars: off";
    }
    document.getElementById("lines").setAttribute("aria-pressed", connectStars);
    let pauseButton = document.getElementById("pauseDraw");
    if (drawingPaused) {
        pauseButton.textContent = "Resume drawing";
    } else {
        pauseButton.textContent = "Pause drawing";
    }
}

function toggleDrawingPause() {
    drawingPaused = !drawingPaused;
    updateDrawButtons();
    if (drawingPaused) {
        showHint("Paused. Press Space or click to resume.");
    } else {
        showHint("Drawing resumed. Make a new trail.");
    }
}

function capture() {
    if (art.length === 0) {
        showHint("Draw something first.");
        return;
    }
    let savedCanvas = document.createElement("canvas");
    savedCanvas.width = width;
    savedCanvas.height = height;
    let out = savedCanvas.getContext("2d");
    out.fillStyle = "#10132f";
    out.fillRect(0, 0, width, height);
    if (artworkBackground.complete && artworkBackground.naturalWidth > 0) {
        let scale = Math.max(width / artworkBackground.naturalWidth, height / artworkBackground.naturalHeight);
        let w = artworkBackground.naturalWidth * scale;
        let h = artworkBackground.naturalHeight * scale;
        out.drawImage(artworkBackground, (width - w) / 2, (height - h) / 2, w, h);
    }
    drawArt(out);
    let image = savedCanvas.toDataURL("image/png");
    cards.push(image);
    storeArtwork(image);
    enter(5);
    playSound(success);
}

function renderCards() {
    let container = document.getElementById('cards');
    container.innerHTML = '';
    for (let i = 0; i < cards.length; i++) {
        let card = document.createElement('article');
        card.className = 'artcard';
        let img = document.createElement('img');
        img.src = cards[i];
        img.alt = 'Your captured universe ' + (i + 1);
        let label = document.createElement('p');
        let number = i + 1;
        if (number < 10) {
            label.textContent = "UNIVERSE / 0" + number;
        } else {
            label.textContent = "UNIVERSE / " + number;
        }
        let a = document.createElement('a');
        a.href = cards[i];
        a.download = 'unwind-universe-' + (i + 1) + '.png';
        a.textContent = 'Download artwork ↓';
        card.appendChild(img);
        card.appendChild(label);
        card.appendChild(a);
        container.appendChild(card);
    }
}

window.addEventListener("resize", resize);
canvas.addEventListener("pointermove", move);
canvas.addEventListener("pointerdown", clickCanvas);
canvas.addEventListener("pointerleave", function () {
    mouseX = -1000;
    mouseY = -1000;
});
window.addEventListener("keydown", function (event) {
    if (stage === 4 && event.code === "Space" && !event.repeat && event.target.tagName !== "INPUT") {
        event.preventDefault();
        toggleDrawingPause();
    }
});
document.getElementById("begin").onclick = function () {
    startGame(1, true);
};
document.getElementById("chooseGame").onclick = openMenu;
document.getElementById("backHome").onclick = function () {
    enter(0);
};
document.getElementById("catchGame").onclick = function () {
    startGame(1, false);
};
document.getElementById("popGame").onclick = function () {
    startGame(2, false);
};
document.getElementById("followGame").onclick = function () {
    startGame(3, false);
};
document.getElementById("drawGame").onclick = function () {
    startGame(4, false);
};
document.getElementById("skip").onclick = function () {
    if (stage >= 1 && stage <= 3) {
        if (journey) {
            enter(stage + 1);
        } else {
            openMenu();
        }
    }
};
document.getElementById("home").onclick = function () {
    enter(0);
};
document.getElementById("help").onclick = instructions;
document.getElementById("hint").onclick = function () {
    this.classList.remove("visible");
    clearTimeout(hintTimer);
    if (!finished) {
        burst(width / 2, height / 2, 45);
        playSound(pop);
    }
};
document.getElementById("sound").onclick = function () {
    soundOn = !soundOn;
    let waves = document.getElementById("soundWaves");
    let mute = document.getElementById("soundMute");
    waves.removeAttribute("hidden");
    this.setAttribute("aria-pressed", soundOn);
    if (soundOn) {
        waves.style.display = "";
        mute.style.display = "none";
        this.setAttribute("aria-label", "Turn sound off");
        music.volume = 0.12;
        music.play().catch(function () {});
    } else {
        waves.style.display = "none";
        mute.style.display = "";
        this.setAttribute("aria-label", "Turn sound on");
        music.pause();
        pop.pause();
        success.pause();
    }
};
document.getElementById("nextLevel").onclick = function () {
    if (stage === 1 && level < 3) {
        level++;
        enter(1);
    } else if (journey) {
        enter(stage + 1);
    } else {
        openMenu();
    }
};
document.getElementById("driftNext").onclick = function () {
    if (journey) {
        enter(4);
    } else {
        openMenu();
    }
};
document.getElementById("lines").onclick = function () {
    connectStars = !connectStars;
    updateDrawButtons();
};
document.getElementById("pauseDraw").onclick = toggleDrawingPause;
document.getElementById("clear").onclick = function () {
    art = [];
};
document.getElementById("save").onclick = capture;
document.getElementById("return").onclick = function () {
    enter(4);
};
document.getElementById("playAgain").onclick = function () {
    enter(0);
};

resize();
enter(0);
loadArchive();
requestAnimationFrame(animate);