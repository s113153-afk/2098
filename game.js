const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

canvas.width = 1024;
canvas.height = 576;

// 遊戲常數
const GRAVITY = 0.6;
const GROUND_Y = 500;
const ECHO_DELAY = 120;

// 關卡定義
const LEVELS = [
    {
        name: "藥草道館 (Healing Dojo)",
        bg: "#1a1a2e",
        effect: (game) => {
            if (Math.random() < 0.005) { // 約每 3-4 秒掉一個
                game.items.push({
                    x: Math.random() * (canvas.width - 30),
                    y: -50,
                    vy: 2,
                    w: 30, h: 30,
                    type: 'heal'
                });
            }
        },
        visual: (ctx) => {}
    },
    {
        name: "熔岩地獄 (Lava)",
        bg: "#2b0000",
        effect: (game) => {
            if (Math.random() < 0.02) {
                game.hazards.push({
                    x: Math.random() * canvas.width,
                    y: GROUND_Y,
                    w: 40, h: 0, maxH: 150,
                    state: 'warming', timer: 60
                });
            }
        },
        visual: (ctx, frame) => {
            ctx.fillStyle = `rgba(255, 69, 0, ${0.1 + Math.sin(frame/10)*0.05})`;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
    },
    {
        name: "暴風之巔 (Storm)",
        bg: "#101010",
        effect: (game) => {
            game.p1.vx -= 0.15;
            game.p2.vx -= 0.15;
        },
        visual: (ctx, frame) => {
            ctx.strokeStyle = "rgba(255,255,255,0.1)";
            ctx.lineWidth = 1;
            for(let i=0; i<10; i++) {
                let y = (frame * 5 + i * 100) % canvas.height;
                ctx.beginPath();
                ctx.moveTo(canvas.width, y);
                ctx.lineTo(0, y + 50);
                ctx.stroke();
            }
        }
    }
];

class Character {
    constructor(id, x, y, color, controls, isP2 = false) {
        this.id = id;
        this.x = x;
        this.y = y;
        this.width = 50;
        this.height = 100;
        this.color = color;
        this.controls = controls;
        this.isP2 = isP2;
        
        this.vx = 0;
        this.vy = 0;
        this.speed = 6;
        this.jumpPower = -15;
        this.health = 100;
        this.energy = 0;
        
        this.direction = isP2 ? -1 : 1;
        this.isAttacking = false;
        this.attackType = null; 
        this.attackTimer = 0;
        this.hitVisualTimer = 0;
        
        this.combo = 0;
        this.comboTimer = 0;
        
        this.isRecording = false;
        this.buffer = [];
        this.echoActive = false;
        this.echoTimer = 0;

        this.animFrame = 0;
    }

    reset(x, y, dir) {
        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.direction = dir;
        this.health = 100;
        this.energy = 0;
        this.isAttacking = false;
        this.attackType = null;
        this.attackTimer = 0;
        this.hitVisualTimer = 0;
        this.isRecording = false;
        this.echoActive = false;
        this.buffer = [];
        this.echoTimer = 0;
        this.combo = 0;
        this.comboTimer = 0;
        this.animFrame = 0;
        const el = document.getElementById(this.id + '-combo');
        if (el) el.style.opacity = 0;
    }

    update(keys) {
        if (this.hitVisualTimer > 0) this.hitVisualTimer--;
        if (this.comboTimer > 0) {
            this.comboTimer--;
            if (this.comboTimer === 0) this.resetCombo();
        }

        // 基礎移動
        if (keys[this.controls.left]) {
            this.vx = -this.speed;
            this.direction = -1;
        } else if (keys[this.controls.right]) {
            this.vx = this.speed;
            this.direction = 1;
        } else {
            this.vx *= 0.8;
        }

        // 跳躍
        if (keys[this.controls.up] && this.y === GROUND_Y - this.height) {
            this.vy = this.jumpPower;
        }

        // 攻擊
        if (!this.isAttacking) {
            const isPunch = keys[this.controls.punch] || (this.isP2 && keys['Numpad1']);
            const isKick = keys[this.controls.kick] || (this.isP2 && keys['Numpad2']);
            const isEcho = keys[this.controls.echo] || (this.isP2 && keys['Numpad3']);

            if (isPunch) this.startAttack('punch');
            else if (isKick) this.startAttack('kick');
            
            if (isEcho && this.energy >= 100 && !this.isRecording) {
                this.isRecording = true;
                this.energy = 0;
                this.buffer = [];
            }
        }

        this.vy += GRAVITY;
        this.x += this.vx;
        this.y += this.vy;

        if (this.x < 0) this.x = 0;
        if (this.x > canvas.width - this.width) this.x = canvas.width - this.width;
        if (this.y > GROUND_Y - this.height) {
            this.y = GROUND_Y - this.height;
            this.vy = 0;
        }

        if (this.isAttacking) {
            this.attackTimer--;
            if (this.attackTimer <= 0) {
                this.isAttacking = false;
                this.attackType = null;
            }
        }

        if (this.energy < 100) this.energy += 0.4;

        if (this.isRecording) {
            this.buffer.push({
                x: this.x, y: this.y, dir: this.direction,
                atk: this.isAttacking ? this.attackType : null,
                frame: this.animFrame
            });
            if (this.buffer.length >= ECHO_DELAY) {
                this.isRecording = false;
                this.echoActive = true;
                this.echoTimer = 0;
            }
        }

        if (Math.abs(this.vx) > 0.1 || Math.abs(this.vy) > 0.1) this.animFrame += 0.2;
    }

    startAttack(type) {
        this.isAttacking = true;
        this.attackType = type;
        this.attackTimer = 20;
    }

    addCombo() {
        this.combo++;
        this.comboTimer = 60;
        const el = document.getElementById(this.id + '-combo');
        el.innerText = this.combo + " COMBO";
        el.style.opacity = 1;
        el.style.transform = "scale(1.2)";
        setTimeout(() => el.style.transform = "scale(1)", 100);
    }

    resetCombo() {
        this.combo = 0;
        document.getElementById(this.id + '-combo').style.opacity = 0;
    }

    draw(ctx, isEcho = false) {
        ctx.save();
        ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
        ctx.scale(this.direction, 1);
        
        if (this.isRecording) {
            ctx.shadowBlur = 20;
            ctx.shadowColor = '#00ffff';
            ctx.strokeStyle = '#00ffff';
            ctx.lineWidth = 4;
        } else {
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2;
        }

        if (this.hitVisualTimer > 0) {
            ctx.globalAlpha = 0.5;
            ctx.fillStyle = '#ffffff';
        } else {
            ctx.globalAlpha = isEcho ? 0.4 : 1.0;
            ctx.fillStyle = isEcho ? '#00ffff' : this.color;
        }

        // 頭
        ctx.beginPath(); ctx.arc(0, -40, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // 軀幹
        ctx.beginPath(); ctx.moveTo(-15, -25); ctx.lineTo(15, -25); ctx.lineTo(10, 10); ctx.lineTo(-10, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
        // 腿
        let lLegAng = Math.sin(this.animFrame) * 0.5;
        let rLegAng = -Math.sin(this.animFrame) * 0.5;
        if (this.isAttacking && this.attackType === 'kick') { rLegAng = -1.4; lLegAng = 0.2; }
        this.drawLimb(ctx, 5, 10, rLegAng, 30);
        this.drawLimb(ctx, -5, 10, lLegAng, 30);
        // 臂
        let lArmAng = Math.sin(this.animFrame) * 0.8;
        let rArmAng = -Math.sin(this.animFrame) * 0.8;
        if (this.isAttacking && this.attackType === 'punch') { rArmAng = -1.5; }
        this.drawLimb(ctx, 12, -20, rArmAng, 25);
        this.drawLimb(ctx, -12, -20, lArmAng, 25);

        ctx.restore();
    }

    drawLimb(ctx, x, y, angle, length) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.beginPath(); ctx.rect(-4, 0, 8, length); ctx.fill(); ctx.stroke();
        ctx.restore();
    }

    getAttackBox() {
        if (!this.isAttacking || this.attackTimer < 5) return null;
        return {
            x: this.direction === 1 ? this.x + this.width : this.x - 60,
            y: this.y + 10,
            w: 60, h: 50
        };
    }
}

class Game {
    constructor() {
        this.p1 = new Character('p1', 200, 300, '#ff3e3e', {
            up: 'KeyW', left: 'KeyA', right: 'KeyD', punch: 'KeyJ', kick: 'KeyK', echo: 'KeyL'
        });
        this.p2 = new Character('p2', 774, 300, '#3e84ff', {
            up: 'ArrowUp', left: 'ArrowLeft', right: 'ArrowRight', punch: 'Digit1', kick: 'Digit2', echo: 'Digit3'
        }, true);
        
        this.keys = {};
        this.levelIdx = 0;
        this.hazards = [];
        this.items = [];
        this.particles = [];
        this.gameState = 'start'; 
        this.timer = 99;
        this.frameCount = 0;
        this.shake = 0;

        window.addEventListener('keydown', (e) => {
            this.keys[e.code] = true;
            if (this.gameState !== 'playing' && e.code === 'Enter') this.start();
        });
        window.addEventListener('keyup', (e) => this.keys[e.code] = false);
    }

    start() {
        this.p1.reset(200, 300, 1);
        this.p2.reset(774, 300, -1);
        this.timer = 99;
        this.levelIdx = Math.floor(Math.random() * LEVELS.length);
        this.gameState = 'playing';
        this.hazards = []; this.particles = []; this.items = [];
        this.shake = 0;
        document.getElementById('message-display').innerText = '';
        document.getElementById('level-name').innerText = LEVELS[this.levelIdx].name;
    }

    update() {
        if (this.gameState !== 'playing') return;

        this.p1.update(this.keys);
        this.p2.update(this.keys);

        this.updateEcho(this.p1, this.p2);
        this.updateEcho(this.p2, this.p1);

        LEVELS[this.levelIdx].effect(this);
        this.updateHazards();
        this.updateItems();
        this.updateParticles();

        this.checkCollision(this.p1, this.p2);
        this.checkCollision(this.p2, this.p1);

        this.frameCount++;
        if (this.frameCount % 60 === 0 && this.timer > 0) {
            this.timer--;
            document.getElementById('timer').innerText = this.timer;
            if (this.timer === 0) this.end('時間到！');
        }

        if (this.shake > 0) this.shake *= 0.9;

        document.getElementById('p1-health').style.width = this.p1.health + '%';
        document.getElementById('p2-health').style.width = this.p2.health + '%';
        document.getElementById('p1-energy').style.width = this.p1.energy + '%';
        document.getElementById('p2-energy').style.width = this.p2.energy + '%';

        if (this.p1.health <= 0) this.end('P2 獲勝！');
        if (this.p2.health <= 0) this.end('P1 獲勝！');
    }

    updateItems() {
        for (let i = this.items.length - 1; i >= 0; i--) {
            const item = this.items[i];
            item.y += item.vy;
            
            // 碰到地面消失
            if (item.y > GROUND_Y - item.h) {
                this.items.splice(i, 1);
                continue;
            }

            // 碰撞判定
            const checkPickup = (p) => {
                if (this.rectIntersect(item, {x: p.x, y: p.y, w: p.width, h: p.height})) {
                    if (item.type === 'heal') {
                        p.health = Math.min(100, p.health + 15);
                        this.spawnParticles(p.x + 25, p.y + 50, '#00ff00');
                    }
                    return true;
                }
                return false;
            };

            if (checkPickup(this.p1) || checkPickup(this.p2)) {
                this.items.splice(i, 1);
            }
        }
    }

    updateParticles() {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.x += p.vx; p.y += p.vy; p.life--;
            if (p.life <= 0) this.particles.splice(i, 1);
        }
    }

    spawnParticles(x, y, color) {
        for (let i = 0; i < 10; i++) {
            this.particles.push({
                x, y, vx: (Math.random() - 0.5) * 10, vy: (Math.random() - 0.5) * 10,
                life: 20 + Math.random() * 20, color
            });
        }
    }

    updateEcho(player, opponent) {
        if (player.echoActive) {
            const data = player.buffer[player.echoTimer];
            if (data) {
                if (data.atk) {
                    const echoBox = { x: data.dir === 1 ? data.x + player.width : data.x - 40, y: data.y + 20, w: 40, h: 40 };
                    if (this.rectIntersect(echoBox, {x: opponent.x, y: opponent.y, w: opponent.width, h: opponent.height})) {
                        opponent.health -= 0.5;
                        this.spawnParticles(opponent.x + 25, opponent.y + 50, '#00ffff');
                    }
                }
                player.echoTimer++;
            } else { player.echoActive = false; }
        }
    }

    updateHazards() {
        for (let i = this.hazards.length - 1; i >= 0; i--) {
            const h = this.hazards[i]; h.timer--;
            if (h.state === 'warming') { if (h.timer <= 0) { h.state = 'erupting'; h.timer = 20; } }
            else if (h.state === 'erupting') {
                h.h = h.maxH;
                const box = {x: h.x, y: h.y - h.h, w: h.w, h: h.h};
                if (this.rectIntersect(box, {x: this.p1.x, y: this.p1.y, w: this.p1.width, h: this.p1.height})) this.p1.health -= 1;
                if (this.rectIntersect(box, {x: this.p2.x, y: this.p2.y, w: this.p2.width, h: this.p2.height})) this.p2.health -= 1;
                if (h.timer <= 0) h.state = 'cooling';
            } else { h.h *= 0.8; if (h.h < 1) this.hazards.splice(i, 1); }
        }
    }

    checkCollision(attacker, defender) {
        const box = attacker.getAttackBox();
        if (box && this.rectIntersect(box, {x: defender.x, y: defender.y, w: defender.width, h: defender.height})) {
            if (!defender.hitCooldown) {
                const damage = attacker.attackType === 'kick' ? 12 : 6;
                defender.health -= damage;
                defender.vx += attacker.direction * (5 + attacker.combo);
                defender.hitCooldown = 12;
                defender.hitVisualTimer = 10;
                attacker.addCombo();
                this.shake = 10;
                this.spawnParticles(box.x + box.w/2, box.y + box.h/2, '#fff');
            }
        }
        if (defender.hitCooldown) defender.hitCooldown--;
    }

    rectIntersect(r1, r2) {
        return !(r2.x > r1.x + r1.w || r2.x + r2.w < r1.x || r2.y > r1.y + r1.h || r2.y + r2.h < r1.y);
    }

    end(msg) {
        this.gameState = 'end';
        document.getElementById('message-display').innerText = msg + '\n按 ENTER 重玩';
    }

    draw() {
        ctx.save();
        if (this.shake > 1) ctx.translate((Math.random()-0.5)*this.shake, (Math.random()-0.5)*this.shake);

        ctx.fillStyle = LEVELS[this.levelIdx].bg;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        LEVELS[this.levelIdx].visual(ctx, this.frameCount);

        // 地面
        ctx.fillStyle = '#333';
        ctx.fillRect(0, GROUND_Y, canvas.width, canvas.height - GROUND_Y);

        this.hazards.forEach(h => {
            ctx.fillStyle = h.state === 'warming' ? 'rgba(255, 100, 0, 0.3)' : '#ff4500';
            ctx.fillRect(h.x, h.y - h.h, h.w, h.h);
        });

        // 繪製物品
        this.items.forEach(item => {
            if (item.type === 'heal') {
                ctx.fillStyle = '#00ff00';
                ctx.beginPath();
                ctx.arc(item.x + 15, item.y + 15, 15, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#fff';
                ctx.fillRect(item.x + 12, item.y + 5, 6, 20); // 十字
                ctx.fillRect(item.x + 5, item.y + 12, 20, 6);
            }
        });

        this.particles.forEach(p => {
            ctx.fillStyle = p.color;
            ctx.globalAlpha = p.life / 40;
            ctx.fillRect(p.x, p.y, 4, 4);
        });
        ctx.globalAlpha = 1;

        if (this.p1.echoActive) { const d = this.p1.buffer[this.p1.echoTimer - 1]; if (d) this.drawEcho(d); }
        if (this.p2.echoActive) { const d = this.p2.buffer[this.p2.echoTimer - 1]; if (d) this.drawEcho(d); }

        this.p1.draw(ctx);
        this.p2.draw(ctx);
        ctx.restore();
    }

    drawEcho(data) {
        ctx.save();
        ctx.translate(data.x + 25, data.y + 50);
        ctx.scale(data.dir, 1);
        ctx.globalAlpha = 0.3; ctx.fillStyle = '#00ffff';
        ctx.beginPath(); ctx.arc(0, -40, 15, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(-10, -25, 20, 35); ctx.restore();
    }
}

const game = new Game();
function loop() { game.update(); game.draw(); requestAnimationFrame(loop); }
loop();
