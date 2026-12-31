// Pulso Neón — va en src/build/game.js de Gemunity
// Gemunity pone el ciclo de vida; física, dibujo y entrada van aquí.
import * as G from "./core/Gemunity.js";
const { Gemunity, GameObject, Transform, Vector3, MonoBehaviour, Game } = G;

const VEL = 8, GRAV = 70, SALTO = 18; // en bloques por segundo

// NIVEL: ["p", x, cantidad] = picos | ["b", x, ancho, alto] = bloque
const NIVEL = [
  ["p",12,1], ["p",20,1], ["p",28,2], ["b",37,3,1], ["p",46,2],
  ["b",55,3,1], ["b",58,3,2], ["p",69,1], ["p",76,2], ["b",85,5,1],
  ["p",96,1], ["p",103,2], ["b",112,3,1], ["b",115,3,2], ["b",118,3,3],
  ["p",130,2], ["p",138,2], ["b",147,6,1], ["p",160,1], ["p",167,2]
];
const META = 180;

class PulsoNeon extends MonoBehaviour {
  constructor(gameObject) { super(gameObject); this.listo = false; }

  preparar() {
    this.listo = true;
    this.c = document.createElement("canvas");
    this.c.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:9999;touch-action:none";
    document.body.appendChild(this.c);
    this.ctx = this.c.getContext("2d");
    this.pulsado = false;
    this.intentos = 0;
    this.mejor = 0;
    const abajo = e => {
      if (e.type === "keydown" && !["Space", "ArrowUp"].includes(e.code)) return;
      e.preventDefault();
      this.pulsado = true;
      this.audio ??= new AudioContext();
      if (this.gano) this.reiniciar();
    };
    const arriba = () => (this.pulsado = false);
    this.c.addEventListener("pointerdown", abajo);
    addEventListener("keydown", abajo);
    for (const ev of ["pointerup", "pointercancel", "keyup", "blur"]) addEventListener(ev, arriba);
    this.reiniciar();
    this.antes = performance.now();
  }

  reiniciar() {
    Object.assign(this, { x: 0, y: 0, vy: 0, giro: 0, suelo: true, gano: false, beat: 0, reloj: 0 });
    this.intentos++;
  }

  nota(freq, dur) {
    if (!this.audio) return;
    const o = this.audio.createOscillator(), g = this.audio.createGain();
    const t = this.audio.currentTime;
    o.type = "square";
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.05, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.audio.destination);
    o.start(t);
    o.stop(t + dur);
  }

  paso(dt) {
    if (this.gano) return;
    this.reloj -= dt;
    if (this.reloj <= 0) { // melodía propia
      this.nota([110, 110, 165, 147, 131, 131, 196, 165][this.beat++ % 8], 0.18);
      this.reloj += 0.25;
    }
    if (this.pulsado && this.suelo) { this.vy = SALTO; this.suelo = false; }

    const yAntes = this.y;
    this.x += VEL * dt;
    this.vy -= GRAV * dt;
    this.y += this.vy * dt;
    this.suelo = false;
    if (this.y <= 0) { this.y = 0; this.vy = 0; this.suelo = true; }

    for (const [tipo, ox, ancho, alto] of NIVEL) {
      if (tipo === "b") {
        if (this.x + 0.9 <= ox || this.x + 0.1 >= ox + ancho || this.y >= alto) continue;
        if (this.vy <= 0 && yAntes >= alto - 0.05) { this.y = alto; this.vy = 0; this.suelo = true; }
        else return this.morir();
      } else {
        for (let i = 0; i < ancho; i++) { // hitbox del pico, algo indulgente
          if (this.x + 0.9 > ox + i + 0.3 && this.x + 0.1 < ox + i + 0.7 && this.y < 0.7) return this.morir();
        }
      }
    }
    this.giro = this.suelo ? Math.round(this.giro / (Math.PI / 2)) * (Math.PI / 2) : this.giro + 6.1 * dt;
    this.mejor = Math.max(this.mejor, Math.min(100, Math.floor(this.x / META * 100)));
    if (this.x >= META) this.gano = true;
  }

  morir() {
    this.nota(55, 0.3);
    this.reiniciar();
  }

  dibujar() {
    const { c, ctx } = this;
    if (c.width !== innerWidth || c.height !== innerHeight) { c.width = innerWidth; c.height = innerHeight; }
    const W = c.width, H = c.height;
    const T = Math.min(H / 9, W / 12);       // tamaño de un bloque en píxeles
    const piso = H * 0.75;
    const px = X => (X - this.x + 3) * T;    // cámara sigue al jugador
    const tono = (200 + this.x * 1.5) % 360;

    ctx.fillStyle = `hsl(${tono},60%,12%)`;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = `hsl(${tono},60%,18%)`;
    for (let i = -1; i < W / (T * 4) + 1; i++)
      ctx.fillRect(i * T * 4 - (this.x * T * 0.3) % (T * 4), piso - T * 5, T * 2, T * 5);
    ctx.fillStyle = `hsl(${tono},70%,25%)`;
    ctx.fillRect(0, piso, W, H - piso);

    ctx.lineWidth = 2;
    ctx.strokeStyle = `hsl(${tono},100%,70%)`;
    ctx.fillStyle = "#08080f";
    for (const [tipo, ox, ancho, alto] of NIVEL) {
      if (px(ox + ancho) < 0 || px(ox) > W) continue;
      if (tipo === "b") {
        ctx.fillRect(px(ox), piso - alto * T, ancho * T, alto * T);
        ctx.strokeRect(px(ox), piso - alto * T, ancho * T, alto * T);
      } else {
        for (let i = 0; i < ancho; i++) {
          ctx.beginPath();
          ctx.moveTo(px(ox + i), piso);
          ctx.lineTo(px(ox + i + 0.5), piso - T);
          ctx.lineTo(px(ox + i + 1), piso);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
    }
    ctx.fillStyle = "#fff";
    ctx.fillRect(px(META), 0, T / 4, piso);

    // Jugador: "Chispa", un cubo de un solo ojo
    ctx.save();
    ctx.translate(px(this.x + 0.5), piso - (this.y + 0.5) * T);
    ctx.rotate(this.giro);
    ctx.fillStyle = "#ffd23f";
    ctx.fillRect(-T / 2, -T / 2, T, T);
    ctx.fillStyle = "#08080f";
    ctx.beginPath();
    ctx.arc(T * 0.12, -T * 0.08, T * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const avance = Math.min(1, this.x / META);
    ctx.fillStyle = "#ffffff33";
    ctx.fillRect(W * 0.2, 16, W * 0.6, 8);
    ctx.fillStyle = "#fff";
    ctx.fillRect(W * 0.2, 16, W * 0.6 * avance, 8);
    ctx.textAlign = "center";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText(`Intento ${this.intentos}  ·  Récord ${this.mejor}%`, W / 2, 46);
    if (this.gano) {
      ctx.font = "bold 28px sans-serif";
      ctx.fillText("¡Nivel completado! Toca para repetir", W / 2, H / 3, W * 0.9);
    }
  }

  Update() {
    if (!this.listo) this.preparar();
    const ahora = performance.now();
    let dt = Math.min((ahora - this.antes) / 1000, 0.05);
    this.antes = ahora;
    for (; dt > 0; dt -= 1 / 120) this.paso(Math.min(dt, 1 / 120)); // física estable
    this.dibujar();
  }
}

Gemunity.Init();
Gemunity.ShowWellcome();
Gemunity.OnPlay(() => {
  Game.Create([
    new GameObject("pulso", new Transform(new Vector3(0, 0, 0)), obj => [new PulsoNeon(obj)])
  ]);
});