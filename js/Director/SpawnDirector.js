import Enemy from "../entities/Enemy/enemy.js";

export default class SpawnDirector {
    constructor(scene) {
        this.scene = scene;
        this.player = null;

        this.elapsedTime = 0;

        this.baseSpawnRate = 1.0;
        this.spawnAccumulator = 0;

        this.baseMaxEnemies = 25;

        this.enemyPool = ["chaser"];

        this.enemyWeights = {
            chaser: 5.5,
            fast: 3,
            wanderer: 1.4,
            shooter: 2.1,
            tank: 1.25,
            splitter: 1.1,
            elite: 0.65
        };

        this.unlocks = [
            { time: 45, type: "shooter" },
            { time: 70, type: "fast" },
            { time: 115, type: "tank" },
            { time: 165, type: "wanderer" },
            { time: 210, type: "splitter" },
            { time: 270, type: "elite" }
        ];

        this.event = {
            active: false,
            type: null,
            timer: 0,
            totalEnemies: 0,
            spawnedEnemies: 0,
            aliveEnemies: 0,
            bossType: null
        };

        this.hordeNumber = 0;
        this.baseHordeSize = 18;
        this.hordeSizeGrowth = 6;
        this.hordeCooldown = 6;
        this.nextEventAt = 3;

        this.bossNumber = 0;
        this.lastBossType = null;
        this.nextBossAt = 95;
        this.bossCooldownRange = [115, 165];
        this.bossRoster = ["boss_titan", "boss_summoner", "boss_vortex"];
        this.bossNames = {
            boss_titan: "Titan do Caos",
            boss_summoner: "Arauto",
            boss_vortex: "Vortice"
        };

        this.spawnRadius = 450;
        this.spawnDelay = 120;
        this.lastSpawnTime = 0;

        this.activePerType = {};
        this.maxPerType = {
            chaser: 26,
            fast: 14,
            wanderer: 8,
            shooter: 9,
            tank: 5,
            splitter: 4,
            elite: 3,
            boss_titan: 1,
            boss_summoner: 1,
            boss_vortex: 1
        };
    }

    update(time, delta) {
        if (!this.scene.player) return;
        if (!this.player) this.player = this.scene.player;

        const dt = delta / 1000;
        this.elapsedTime += dt;

        this.updateUnlocks();
        this.updateEvents();

        if (!this.event.active || this.event.type !== "horde") return;
        if (this.event.spawnedEnemies >= this.event.totalEnemies) return;

        const maxEnemies = this.getMaxEnemies();
        const alive = this.scene.enemies.countActive(true);
        if (alive >= maxEnemies) return;

        this.spawnAccumulator += this.getSpawnRate() * dt;

        if (
            this.spawnAccumulator >= 1 &&
            time - this.lastSpawnTime >= this.spawnDelay
        ) {
            const spawned = this.spawnEnemyFromPool();

            if (spawned) {
                this.spawnAccumulator -= 1;
                this.lastSpawnTime = time;
            }
        }
    }

    getSpawnRate() {
        let rate = this.baseSpawnRate;

        rate += Math.min(this.elapsedTime / 260, 1.8);

        if (this.event.active && this.event.type === "horde") {
            rate *= 1.85;
        }

        return rate;
    }

    getMaxEnemies() {
        let max = this.baseMaxEnemies;

        max += Math.floor(this.elapsedTime / 105) * 3;

        if (this.event.active && this.event.type === "horde") {
            max += 10;
        }

        if (this.event.active && this.event.type === "boss") {
            max += 8;
        }

        return max;
    }

    getHordeSize(hordeNumber = this.hordeNumber + 1) {
        return this.baseHordeSize + (hordeNumber - 1) * this.hordeSizeGrowth;
    }

    updateUnlocks() {
        this.unlocks.forEach(u => {
            if (this.elapsedTime >= u.time && !this.enemyPool.includes(u.type)) {
                this.enemyPool.push(u.type);
                console.log(`${u.type} liberado`);
            }
        });
    }

    spawnEnemyFromPool() {
        const candidates = [];
        let totalWeight = 0;

        this.enemyPool.forEach(type => {
            const active = this.activePerType[type] ?? 0;
            const limit = this.maxPerType[type] ?? 99;
            if (active >= limit) return;

            const weight = this.getEnemyWeight(type);
            if (weight <= 0) return;

            totalWeight += weight;
            candidates.push({ type, weight });
        });

        if (!candidates.length || totalWeight <= 0) return null;

        let roll = Phaser.Math.FloatBetween(0, totalWeight);
        let chosen = candidates[candidates.length - 1].type;

        for (const candidate of candidates) {
            roll -= candidate.weight;
            if (roll <= 0) {
                chosen = candidate.type;
                break;
            }
        }

        const pos = this.getSpawnPosition();
        if (!pos) return null;

        return this.spawnEnemy(chosen, pos.x, pos.y);
    }

    getEnemyWeight(type) {
        let weight = this.enemyWeights[type] ?? 1;

        if (type === "tank") {
            weight += Math.min(this.elapsedTime / 420, 0.8);
        }

        if (type === "elite") {
            weight += Math.min(Math.max(this.elapsedTime - 260, 0) / 520, 0.75);
        }

        if (type === "chaser" && this.elapsedTime > 240) {
            weight *= 0.82;
        }

        return weight;
    }

    spawnEnemy(type, x, y, options = {}) {
        const active = this.activePerType[type] ?? 0;
        const limit = this.maxPerType[type] ?? 99;
        if (!options.ignoreLimit && active >= limit) return null;

        const enemy = new Enemy(this.scene, x, y, type);
        enemy.setTarget(this.scene.player);

        this.scene.enemies.add(enemy);
        this.activePerType[type] = active + 1;

        const countAsEvent = options.countAsEvent ??
            (this.event.active && (this.event.type === "horde" || this.event.type === "boss"));

        if (countAsEvent) {
            enemy.directorEventType = this.event.type;
            this.event.spawnedEnemies++;
            this.event.aliveEnemies++;
            if (options.addToTotal) this.event.totalEnemies++;
        }

        enemy.once("destroy", () => {
            this.activePerType[type] = Math.max(0, (this.activePerType[type] ?? 1) - 1);

            if (enemy.directorEventType && enemy.directorEventType === this.event.type) {
                this.event.aliveEnemies = Math.max(0, this.event.aliveEnemies - 1);
            }
        });

        return enemy;
    }

    getSpawnPosition(minRadius = this.spawnRadius, extraRadius = 300) {
        const px = this.player.x;
        const py = this.player.y;

        for (let i = 0; i < 20; i++) {
            const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
            const dist = Phaser.Math.Between(minRadius, minRadius + extraRadius);

            const x = px + Math.cos(angle) * dist;
            const y = py + Math.sin(angle) * dist;

            if (
                x < 0 || x > this.scene.worldWidth ||
                y < 0 || y > this.scene.worldHeight
            ) continue;

            return { x, y };
        }

        return null;
    }

    updateEvents() {
        if (!this.event.active && this.elapsedTime >= this.nextEventAt) {
            this.startEvent(this.shouldStartBoss() ? "boss" : "horde");
        }

        if (
            this.event.active &&
            this.event.spawnedEnemies >= this.event.totalEnemies &&
            this.event.aliveEnemies <= 0
        ) {
            this.endEvent();
        }
    }

    shouldStartBoss() {
        if (this.elapsedTime < this.nextBossAt) return false;
        if (this.hordeNumber < 2) return false;

        const overdue = this.elapsedTime - this.nextBossAt;
        const chance = Math.min(0.38 + this.bossNumber * 0.08 + this.elapsedTime / 1200, 0.82);
        return overdue >= 35 || Math.random() < chance;
    }

    startEvent(type) {
        this.event.active = true;
        this.event.type = type;
        this.event.timer = 0;
        this.event.totalEnemies = 0;
        this.event.spawnedEnemies = 0;
        this.event.aliveEnemies = 0;
        this.event.bossType = null;
        this.spawnAccumulator = 0;

        if (type === "boss") {
            this.startBossEvent();
            return;
        }

        this.hordeNumber++;
        this.event.totalEnemies = this.getHordeSize(this.hordeNumber);

        this.scene.showHordeWarning?.(
            "NOVA HORDA!",
            `Horda ${this.hordeNumber}: ${this.event.totalEnemies} inimigos`
        );

        console.log("HORDE INICIADA");
    }

    startBossEvent() {
        this.bossNumber++;

        const bossType = this.chooseBossType();
        this.event.bossType = bossType;
        this.lastBossType = bossType;

        const spawnedBoss = this.spawnBossPack(bossType);
        const bossName = this.bossNames[bossType] ?? "Boss";

        this.scene.showHordeWarning?.(
            "BOSS CHEGANDO!",
            `${bossName} entrou na partida`
        );

        this.scene.cameras?.main?.shake(300, 0.008);

        if (!spawnedBoss) {
            this.endEvent();
            return;
        }

        console.log(`BOSS INICIADO: ${bossType}`);
    }

    chooseBossType() {
        const available = this.bossRoster.filter(type => type !== this.lastBossType);
        const roster = available.length ? available : this.bossRoster;
        return Phaser.Utils.Array.GetRandom(roster);
    }

    spawnBossPack(bossType) {
        const bossPos = this.getSpawnPosition(560, 240);
        if (!bossPos) return null;

        const boss = this.spawnEnemy(bossType, bossPos.x, bossPos.y, {
            ignoreLimit: true,
            countAsEvent: true,
            addToTotal: true
        });

        const guardCount = Math.min(2 + this.bossNumber, 6);
        const guardTypes = this.getBossGuardTypes();

        for (let i = 0; i < guardCount; i++) {
            const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
            const dist = Phaser.Math.Between(90, 175);
            const x = Phaser.Math.Clamp(bossPos.x + Math.cos(angle) * dist, 32, this.scene.worldWidth - 32);
            const y = Phaser.Math.Clamp(bossPos.y + Math.sin(angle) * dist, 32, this.scene.worldHeight - 32);
            const type = Phaser.Utils.Array.GetRandom(guardTypes);

            this.spawnEnemy(type, x, y, {
                ignoreLimit: true,
                countAsEvent: true,
                addToTotal: true
            });
        }

        return boss;
    }

    getBossGuardTypes() {
        const types = ["chaser", "fast", "shooter"];

        if (this.elapsedTime >= 130) types.push("tank");
        if (this.elapsedTime >= 220) types.push("splitter");
        if (this.elapsedTime >= 300) types.push("elite");

        return types;
    }

    endEvent() {
        const finishedType = this.event.type;

        this.event.active = false;
        this.event.type = null;
        this.event.timer = 0;
        this.event.totalEnemies = 0;
        this.event.spawnedEnemies = 0;
        this.event.aliveEnemies = 0;
        this.event.bossType = null;

        if (finishedType === "boss") {
            this.nextEventAt = this.elapsedTime + this.hordeCooldown + 4;
            this.nextBossAt = this.elapsedTime + Phaser.Math.Between(
                this.bossCooldownRange[0],
                this.bossCooldownRange[1]
            );

            this.scene.showHordeWarning?.(
                "HORDA EM BREVE",
                `Proxima: ${this.getHordeSize(this.hordeNumber + 1)} inimigos`
            );

            console.log("Boss finalizado");
            return;
        }

        this.nextEventAt = this.elapsedTime + this.hordeCooldown;

        this.scene.showHordeWarning?.(
            "NOVA HORDA EM BREVE",
            `Proxima: ${this.getHordeSize(this.hordeNumber + 1)} inimigos`
        );

        console.log("Horde finalizada");
    }
}
