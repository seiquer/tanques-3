
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const TILE = 40; 
const ROWS = Math.floor(canvas.height / TILE);
const COLS = Math.floor(canvas.width / TILE);

let map = [];

function generateMap(){
  map = Array.from({length: ROWS}, (_, r) => {
    return Array.from({length: COLS}, (_, c) => {
      if (r===0||c===0||r===ROWS-1||c===COLS-1) return 1;
      if ((r%3===0 && c%2===0) || (c%5===0 && r%4===0 && Math.random()<0.8)) return 1;
      return 0;
    });
  });

  for(let r=2;r<ROWS-2;r+=3){
    for(let c=2;c<COLS-2;c++){
      if(Math.random()>0.6) map[r][c]=0;
    }
  }

  map[1][1]=0; map[1][2]=0; map[2][1]=0;
  map[ROWS-2][COLS-2]=0; map[ROWS-2][COLS-3]=0; map[ROWS-3][COLS-2]=0;
  map[1][COLS-2]=0;
}

generateMap();


function clamp(v,a,b){ return Math.max(a,Math.min(b,v)); }

class Tank{
  constructor(x,y,color,controls,isBot=false){
    this.x = x; this.y = y;
    this.w = 28; this.h = 28;
    this.angle = 0; 
    this.speed = 1.6;
    this.color = color;
    this.reload = 0;
    this.controls = controls;
    this.isBot = isBot;
    this.alive = true;
    this.kills = 0;
    this.moveTarget = null;
    this.changeTime = 0;
  }
  center(){ return {x:this.x+this.w/2, y:this.y+this.h/2} }
  rect(){ return {x:this.x, y:this.y, w:this.w, h:this.h} }

  update(dt, input){
    if(!this.alive) return;
    if(this.isBot){
      this.runBot(dt);
    } else {
      let vx=0, vy=0;
      if(input[this.controls.up]) vy -= 1;
      if(input[this.controls.down]) vy += 1;
      if(input[this.controls.left]) vx -= 1;
      if(input[this.controls.right]) vx += 1;
      if(vx!==0 || vy!==0){
        const mag = Math.hypot(vx,vy);
        vx = vx/mag; vy = vy/mag;
        this.angle = Math.atan2(vy, vx);
        this.tryMove(vx*this.speed, vy*this.speed);
      }
      if(input[this.controls.fire] && this.reload<=0) {
        shootBullet(this);
        this.reload = 25;
      }
    }
    if(this.reload>0) this.reload -= 1;
  }

  runBot(dt){
    if(!this.moveTarget || Date.now() > this.changeTime){
      const ang = Math.random()*Math.PI*2;
      this.moveTarget = {vx: Math.cos(ang), vy: Math.sin(ang)};
      this.changeTime = Date.now() + 800 + Math.random()*2000;
    }
    const vx = this.moveTarget.vx;
    const vy = this.moveTarget.vy;
    this.angle = Math.atan2(vy, vx);
    this.tryMove(vx*this.speed*0.8, vy*this.speed*0.8);

    const target = player1;
    if(target && target.alive){
      const dx = (target.center().x - this.center().x);
      const dy = (target.center().y - this.center().y);
      const dist = Math.hypot(dx,dy);
      if(dist < 420 && Math.random() < 0.02){
        if(this.reload<=0){ shootBullet(this); this.reload = 40; }
      }
    }
  }

  tryMove(dx,dy){
    const nx = this.x + dx;
    const ny = this.y + dy;
    if(!isCollidingRectMap({x:nx,y:ny,w:this.w,h:this.h})){
      this.x = nx; this.y = ny;
    } else {
      if(!isCollidingRectMap({x:this.x+dx,y:this.y,w:this.w,h:this.h})){
        this.x += dx;
      } else if(!isCollidingRectMap({x:this.x,y:this.y+dy,w:this.w,h:this.h})){
        this.y += dy;
      } else {
        if(this.isBot) this.changeTime = Date.now() - 1;
      }
    }
  }

  draw(ctx){
    if(!this.alive) return;
    ctx.save();
    ctx.translate(this.x + this.w/2, this.y + this.h/2);
    ctx.rotate(this.angle);
    ctx.fillStyle = '#0b1320aa';
    ctx.fillRect(-16, -12, 32, 24);
    ctx.fillStyle = this.color;
    roundRect(ctx, -14, -10, 28, 20, 4, true, false);
    ctx.fillStyle = '#222';
    roundRect(ctx, -6, -12, 12, 14, 4, true, false);
    ctx.fillStyle = '#111';
    ctx.fillRect(6, -3, 18, 6);
    ctx.restore();
  }
}

class Bullet{
  constructor(x,y,angle,owner){
    this.x = x; this.y = y;
    this.vx = Math.cos(angle)*6;
    this.vy = Math.sin(angle)*6;
    this.r = 5;
    this.owner = owner;
    this.life = 200; 
    this.alive = true;
  }
  update(){
    if(!this.alive) return;
    this.x += this.vx;
    this.y += this.vy;
    this.life--;
    if(this.life<=0) this.alive=false;
    if(isPointInWall(this.x, this.y)) {
      this.alive = false;
    }
    if(this.x<0||this.y<0||this.x>canvas.width||this.y>canvas.height) this.alive=false;
  }
  draw(ctx){
    if(!this.alive) return;
    ctx.beginPath();
    ctx.fillStyle = "#ffd166";
    ctx.arc(this.x, this.y, this.r, 0, Math.PI*2);
    ctx.fill();
  }
}

function roundRect(ctx,x,y,w,h,r,fill,stroke){
  if (typeof r === 'undefined') r = 5;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}
function isPointInWall(px,py){
  const c = Math.floor(px / TILE);
  const r = Math.floor(py / TILE);
  if(r<0||c<0||r>=ROWS||c>=COLS) return true;
  return map[r][c] === 1;
}
function isCollidingRectMap(rect){
  const points = [
    {x:rect.x, y:rect.y},
    {x:rect.x+rect.w, y:rect.y},
    {x:rect.x, y:rect.y+rect.h},
    {x:rect.x+rect.w, y:rect.y+rect.h},
    {x:rect.x+rect.w/2, y:rect.y+rect.h/2}
  ];
  return points.some(p => isPointInWall(p.x, p.y));
}

let bullets = [];
let input = {};
const keys = {};
window.addEventListener('keydown', e => { keys[e.code] = true; input[e.code]=true; });
window.addEventListener('keyup', e => { keys[e.code] = false; input[e.code]=false; });

function shootBullet(tank){
  const center = tank.center();
  const angle = tank.angle;
  const b = new Bullet(center.x + Math.cos(angle)*(tank.w/2+8), center.y + Math.sin(angle)*(tank.h/2+8), angle, tank);
  bullets.push(b);
}

let player1, player2;
function spawnPlayers(mode){
  bullets = [];
  if(mode === '2p'){
    player1 = new Tank( TILE+4, TILE+4, '#58b3ff', {up:'KeyW',down:'KeyS',left:'KeyA',right:'KeyD',fire:'Space'}, false);
    player2 = new Tank( canvas.width - TILE - 32, canvas.height - TILE - 32, '#ff6b6b', {up:'ArrowUp',down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight',fire:'Enter'}, false);
  } else {
    player1 = new Tank( TILE+4, TILE+4, '#58b3ff', {up:'KeyW',down:'KeyS',left:'KeyA',right:'KeyD',fire:'Space'}, false);
    player2 = new Tank( canvas.width - TILE - 32, canvas.height - TILE - 32, '#a17cff', {fire:'Enter'}, true); // bot
  }
}
spawnPlayers('1p');
let mode = '1p';

document.getElementById('mode-1p').addEventListener('click', ()=>{
  mode='1p'; generateMap(); spawnPlayers('1p'); updateScoreLabels();
});
document.getElementById('mode-2p').addEventListener('click', ()=>{
  mode='2p'; generateMap(); spawnPlayers('2p'); updateScoreLabels();
});
document.getElementById('restart').addEventListener('click', ()=>{
  generateMap(); spawnPlayers(mode); updateScoreLabels();
});

function updateScoreLabels(){
  document.getElementById('score1').textContent = `Jugador 1: ${player1.kills||0}`;
  document.getElementById('score2').textContent = `Jugador 2/Bot: ${player2.kills||0}`;
}

function processCollisions(){
  bullets.forEach(b => {
    if(!b.alive) return;
    [player1, player2].forEach(t => {
      if(!t || !t.alive) return;
      if(b.owner === t) return;
      const rx = t.x, ry = t.y, rw=t.w, rh=t.h;
      const closestX = clamp(b.x, rx, rx+rw);
      const closestY = clamp(b.y, ry, ry+rh);
      const dx = b.x - closestX;
      const dy = b.y - closestY;
      if(dx*dx + dy*dy < b.r*b.r){
        b.alive = false;
        t.alive = false;
        b.owner.kills = (b.owner.kills || 0) + 1;
        setTimeout(()=> {
          if(b.owner === player1){
            player1.x = TILE+4; player1.y = TILE+4; player1.alive = true;
            player2.x = canvas.width - TILE - 32; player2.y = canvas.height - TILE - 32;
          } else {
            player2.x = canvas.width - TILE - 32; player2.y = canvas.height - TILE - 32; player2.alive = true;
          }
          updateScoreLabels();
        }, 800);
      }
    });
  });
}

let last = 0;
function loop(timestamp){
  const dt = timestamp - last;
  last = timestamp;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

function update(dt){
  player1.update(dt, keys);
  player2.update(dt, keys);
  bullets.forEach(b => b.update());
  bullets = bullets.filter(b => b.alive);

  processCollisions();
}

function draw(){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  // dibujar mapa
  for(let r=0;r<ROWS;r++){
    for(let c=0;c<COLS;c++){
      if(map[r][c]===1){
        ctx.fillStyle = '#333';
        ctx.fillRect(c*TILE, r*TILE, TILE, TILE);
        ctx.strokeStyle = '#2b2b2b';
        ctx.strokeRect(c*TILE, r*TILE, TILE, TILE);
      } else {
      }
    }
  }

  for(const b of bullets) b.draw(ctx);

  player1.draw(ctx);
  player2.draw(ctx);

  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(6,6,220,36);
  ctx.fillStyle = '#fff';
  ctx.font = '14px Inter, Arial';
  ctx.fillText(`Jugador1 Kills: ${player1.kills||0}`, 12, 26);
  ctx.fillText(`Jugador2 Kills: ${player2.kills||0}`, 140, 26);
}

requestAnimationFrame(loop);
