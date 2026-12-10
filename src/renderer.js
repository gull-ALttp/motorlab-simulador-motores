import { mechanismPoints, phaseAt, performanceSweep } from './physics.js';

const colors = { ink: '#111714', metal: '#97a59b', line: '#d8e0db', intake: '#6ec8ad', hot: '#f18b4d', exhaust: '#778b82', white: '#f7f8f6' };
const info = {
  piston: ['Pistón', 'Recibe la presión de los gases y la transmite a la biela. Su desplazamiento sigue la geometría del cigüeñal.'],
  rod: ['Biela', 'Une el pistón con la muñequilla del cigüeñal y transforma movimiento lineal en rotación.'],
  crank: ['Cigüeñal', 'Convierte el movimiento alternativo en par giratorio. Una vuelta corresponde a dos carreras.'],
  intake: ['Válvula de admisión', 'Permite la entrada de carga fresca durante la carrera de admisión. La distribución se muestra de forma esquemática.'],
  exhaust: ['Válvula de escape', 'Abre durante la carrera de escape para expulsar los gases quemados.'],
  spark: ['Bujía', 'En el ciclo Otto inicia el encendido cerca del punto muerto superior. El aporte de calor se idealiza en el cálculo.'],
  injector: ['Inyector', 'En el ciclo Diésel introduce el combustible. La adición ideal de calor se aproxima a presión constante.'],
};

export class EngineRenderer {
  constructor(canvas, onSelect) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.onSelect = onSelect;
    this.section = true; this.fullEngine = false; this.pointer = null;
    canvas.addEventListener('click', e => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left, y = e.clientY - rect.top;
      if (this.pointer) { const key = this.pointer(x, y); if (key) onSelect(info[key]); }
    });
  }
  drawFullEngine(theta, sim, w, h, unit) {
    const c=this.ctx, count=sim.config.cylinders, layout=sim.config.layout;
    const bankCount=layout==='inline'?count:layout==='w'?Math.ceil(count/4):Math.ceil(count/2);
    const shaftLength=Math.min(w-110,Math.max(92,bankCount*47));
    const pitch=bankCount>1?shaftLength/(bankCount-1):0;
    const strokePx=Math.max(18,Math.min(43,h*.135,bankCount>5?pitch*.72:43));
    const borePx=Math.min(34,Math.max(15,strokePx*.72));
    const cx=w*.5, crankY=h*(layout==='v'?.72:.69);
    const entries=[];
    for(let i=0;i<count;i++){
      const bank=layout==='inline'?0:layout==='w'?i%4:i%2, index=layout==='inline'?i:layout==='w'?Math.floor(i/4):Math.floor(i/2);
      const bankSize=layout==='inline'?count:layout==='w'?Math.ceil((count-bank)/4):Math.ceil((count-bank)/2);
      let x,y,alpha=0;
      if(layout==='boxer'){
        x=cx; y=h*.5+(index-(bankSize-1)/2)*Math.min(42,(h-100)/Math.max(1,bankSize-1));
        alpha=bank===0?Math.PI/2:-Math.PI/2;
      }else{
        x=cx+(index-(bankSize-1)/2)*pitch; y=crankY;
        if(layout==='v')alpha=bank===0?.72:-.72;
        if(layout==='w')alpha=[.90,.30,-.30,-.90][bank];
      }
      entries.push({i,bank,x,y,alpha});
    }
    c.save();
    // shared crankcase and shaft make the separate cylinders read as one engine
    c.fillStyle='#cbd5ce';c.strokeStyle='#7c8b81';c.lineWidth=2*unit;
    if(layout==='boxer'){
      c.beginPath();c.roundRect(cx-34*unit,h*.5-shaftLength*.55,68*unit,shaftLength*1.1,14*unit);c.fill();c.stroke();
      c.strokeStyle='#68766d';c.lineWidth=9*unit;c.beginPath();c.moveTo(cx,h*.5-shaftLength*.52);c.lineTo(cx,h*.5+shaftLength*.52);c.stroke();
    }else{
      const caseY=crankY+8*unit, caseW=shaftLength+(layout==='v'?strokePx*2:layout==='w'?strokePx*2.7:36*unit);
      c.beginPath();c.roundRect(cx-caseW/2,caseY,caseW,56*unit,12*unit);c.fill();c.stroke();
      c.strokeStyle='#68766d';c.lineWidth=9*unit;c.beginPath();c.moveTo(cx-caseW*.44,crankY+27*unit);c.lineTo(cx+caseW*.44,crankY+27*unit);c.stroke();
    }
    const hits=[];
    for(const entry of entries){
      const {i,x,y,alpha}=entry, phase=phaseAt(theta+i*720/count), motion=mechanismPoints(theta+i*720/count,sim.config);
      const scale=strokePx/sim.config.stroke, pistonY=motion.pistonY*scale, pinX=motion.crankX*scale, pinY=motion.crankY*scale;
      const pistonH=strokePx*.24, top=-strokePx*2.48, bottom=strokePx*.22;
      const cos=Math.cos(alpha),sin=Math.sin(alpha);
      const world=(lx,ly)=>[x+lx*cos+ly*sin,y-lx*sin+ly*cos];
      c.save();c.translate(x,y);c.rotate(-alpha);
      // cylinder sleeve, head, and cooling fins
      c.fillStyle=this.section?'#e7ece8':'#aebbb2';c.strokeStyle='#718077';c.lineWidth=1.6*unit;
      c.beginPath();c.roundRect(-borePx*.72,top,borePx*1.44,bottom-top,5*unit);c.fill();c.stroke();
      c.fillStyle='#aab7ae';c.beginPath();c.roundRect(-borePx*.86,top-11*unit,borePx*1.72,17*unit,4*unit);c.fill();c.stroke();
      c.strokeStyle='#9daaa1';c.lineWidth=2*unit;
      for(let fin=0;fin<4;fin++){const fy=top+strokePx*(.38+fin*.27);c.beginPath();c.moveTo(-borePx*.96,fy);c.lineTo(-borePx*.74,fy);c.moveTo(borePx*.74,fy);c.lineTo(borePx*.96,fy);c.stroke();}
      if(this.section){
        c.fillStyle='#c9d2cc';c.beginPath();c.roundRect(-borePx*.66,top+7*unit,borePx*1.32,11*unit,2*unit);c.fill();
        c.save();c.beginPath();c.rect(-borePx*.52,top+18*unit,borePx*1.04,Math.max(1,pistonY-pistonH/2-top-18*unit));c.clip();
        c.fillStyle=phase==='intake'?'rgba(86,190,157,.25)':phase==='exhaust'?'rgba(117,139,130,.22)':phase==='power'?'rgba(244,145,73,.34)':'rgba(153,165,141,.13)';c.fillRect(-borePx*.52,top+18*unit,borePx*1.04,strokePx*2.5);c.restore();
        // miniature moving assembly, all cylinders share the live crank angle
        c.strokeStyle='#68766d';c.lineWidth=5*unit;c.lineCap='round';c.beginPath();c.moveTo(0,pistonY);c.lineTo(pinX,pinY);c.stroke();
        c.strokeStyle='#829189';c.fillStyle='#829189';c.lineWidth=1.5*unit;c.beginPath();c.roundRect(-borePx*.48,pistonY-pistonH/2,borePx*.96,pistonH,3*unit);c.fill();c.stroke();
        c.strokeStyle='#45524b';c.lineWidth=1*unit;c.beginPath();c.moveTo(-borePx*.43,pistonY-pistonH*.12);c.lineTo(borePx*.43,pistonY-pistonH*.12);c.stroke();
        c.fillStyle='#d9dfdb';c.strokeStyle='#69776f';c.lineWidth=2*unit;c.beginPath();c.arc(0,0,strokePx*.2,0,Math.PI*2);c.fill();c.stroke();
        c.fillStyle='#d0d8d2';c.beginPath();c.arc(pinX,pinY,strokePx*.09,0,Math.PI*2);c.fill();c.stroke();
        hits.push({key:'piston',...Object.fromEntries(['x','y'].map((k,j)=>[k,world(0,pistonY)[j]])),rx:borePx*.62,ry:borePx*.62});
        const rodMid=world(pinX/2,(pistonY+pinY)/2);hits.push({key:'rod',x:rodMid[0],y:rodMid[1],rx:strokePx*.42,ry:strokePx*.42});
      }
      c.restore();
      const crankPoint=world(pinX,pinY);hits.push({key:'crank',x:crankPoint[0],y:crankPoint[1],rx:strokePx*.24,ry:strokePx*.24});
    }
    // labels and phase markers identify every cylinder in the assembly
    c.font=`${9*unit}px "DM Mono", monospace`;c.textAlign='center';
    for(const entry of entries){
      const {i,x,y,alpha}=entry, phase=phaseAt(theta+i*720/count), cos=Math.cos(alpha),sin=Math.sin(alpha);
      const headX=x+(-Math.sin(alpha))*strokePx*2.58,headY=y+(-Math.cos(alpha))*strokePx*2.58;
      c.fillStyle='#6f7f74';c.fillText(String(i+1).padStart(2,'0'),headX,headY-6*unit);
      c.fillStyle=phase==='intake'?'#75bca4':phase==='exhaust'?'#9ca9a0':phase==='power'?'#e4a06b':'#9ca58f';
      c.beginPath();c.arc(x,y,3.8*unit,0,Math.PI*2);c.fill();
    }
    c.textAlign='left';c.fillStyle='#849189';c.font=`${9*unit}px "DM Mono", monospace`;
    c.fillText(`${layout==='inline'?'EN LÍNEA':layout==='v'?'EN V':layout==='w'?'EN W':'BÓXER'} · ${count} CILINDROS`,14,h-14);
    this.pointer=(px,py)=>{for(const hit of hits.slice().reverse())if(((px-hit.x)/hit.rx)**2+((py-hit.y)/hit.ry)**2<=1)return hit.key;return null;};
    c.restore();
  }
  draw(theta, sim) {
    const c = this.ctx, rect = this.canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!rect.width || !rect.height) return;
    if (this.canvas.width !== Math.round(rect.width * dpr) || this.canvas.height !== Math.round(rect.height * dpr)) { this.canvas.width = Math.round(rect.width * dpr); this.canvas.height = Math.round(rect.height * dpr); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, rect.width, rect.height);
    c.fillStyle = '#f6f8f5'; c.fillRect(0, 0, rect.width, rect.height);
    const w = rect.width, h = rect.height, scale = Math.min(w / 550, h / 420);
    if(this.fullEngine){this.drawFullEngine(theta,sim,w,h,scale);return;}
    const cx = w * .51, top = Math.max(26, h * .08), unit = scale;
    if (!this.section) {
      const x=cx-91*unit,y=top+31*unit,bw=182*unit,bh=Math.min(286*unit,h*.72),crankY=y+bh*.76;
      c.fillStyle='#d5ddd7';c.strokeStyle='#718077';c.lineWidth=2*unit;c.beginPath();c.roundRect(x,y,bw,bh,10*unit);c.fill();c.stroke();
      c.fillStyle='#aab7ae';c.beginPath();c.roundRect(x-9*unit,y-19*unit,bw+18*unit,51*unit,7*unit);c.fill();c.stroke();
      c.fillStyle='#bec9c1';c.beginPath();c.roundRect(x-7*unit,y+bh-71*unit,bw+14*unit,86*unit,8*unit);c.fill();c.stroke();
      c.strokeStyle='#a1aea5';c.lineWidth=4*unit;for(let i=0;i<6;i++){const fy=y+66*unit+i*15*unit;c.beginPath();c.moveTo(x-15*unit,fy);c.lineTo(x,fy);c.moveTo(x+bw,fy);c.lineTo(x+bw+15*unit,fy);c.stroke();}
      c.fillStyle='#75857b';c.strokeStyle='#4b5a50';c.lineWidth=3*unit;c.beginPath();c.arc(cx+23*unit,crankY,41*unit,0,Math.PI*2);c.fill();c.stroke();
      c.fillStyle='#aab7ae';c.beginPath();c.arc(cx+23*unit,crankY,18*unit,0,Math.PI*2);c.fill();c.stroke();
      c.fillStyle='#7d8b82';c.beginPath();c.arc(cx-58*unit,crankY+25*unit,19*unit,0,Math.PI*2);c.fill();c.stroke();
      c.fillStyle='#c9d2cc';c.beginPath();c.arc(cx-58*unit,crankY+25*unit,7*unit,0,Math.PI*2);c.fill();
      for(const [bx,by] of [[x+16*unit,y+43*unit],[x+bw-16*unit,y+43*unit],[x+15*unit,y+bh-20*unit],[x+bw-15*unit,y+bh-20*unit]]){c.fillStyle='#728077';c.beginPath();c.arc(bx,by,3*unit,0,Math.PI*2);c.fill();}
      c.fillStyle='#819087';c.font=`${9*unit}px "DM Mono", monospace`;c.fillText(`CARCASA EXTERIOR · MOTOR ${sim.config.cylinders} CIL.`,Math.max(12,cx-110*unit),h-16);
      this.pointer=()=>null;return;
    }
    const bore = 118 * unit, cylinderTop = top + 32 * unit;
    const stroke = Math.min(136 * unit, Math.max(70 * unit, (h - cylinderTop - 100 * unit) / 2.25));
    const rod = stroke * 1.75, pistonH = 32 * unit;
    const cy = cylinderTop + 12 * unit + pistonH / 2 + rod + stroke / 2;
    const r = stroke / 2;
    const motion = mechanismPoints(theta, sim.config), dx = motion.crankX / sim.config.stroke * stroke;
    const dy = motion.crankY / sim.config.stroke * stroke;
    const pistonY = cy + motion.pistonY / sim.config.stroke * stroke;
    const pistonTop = pistonY - pistonH / 2;
    const px = dx, py = cy + dy;
    const phase = phaseAt(theta), sparkCycle = sim.config.cycle === 'otto';
    const tipAreas = [];
    const partHit = (key, x, y, rx, ry) => tipAreas.push({ key, x, y, rx, ry });
    c.save(); c.translate(cx, 0);
    // soft guide lines
    c.strokeStyle = '#e8ede9'; c.lineWidth = 1;
    for (let i=0;i<5;i++){ const gy=cylinderTop + i*stroke/4; c.beginPath(); c.moveTo(-bore*.9,gy); c.lineTo(bore*.9,gy); c.stroke(); }
    // cylinder block and head
    c.fillStyle = this.section ? '#e7ece8' : '#d6ded8'; c.strokeStyle = '#aab6ae'; c.lineWidth = 2*unit;
    c.beginPath(); c.roundRect(-bore*.72,cylinderTop-31*unit,bore*1.44,cy-cylinderTop+70*unit,11*unit); c.fill(); c.stroke();
    if (!this.section) {
      c.strokeStyle = '#aab7ae'; c.lineWidth = 3*unit;
      for (let i=0;i<5;i++){ const fy=cylinderTop+stroke*.3+i*stroke*.13; c.beginPath(); c.moveTo(-bore*.84,fy);c.lineTo(-bore*.69,fy);c.moveTo(bore*.69,fy);c.lineTo(bore*.84,fy);c.stroke(); }
    }
    c.fillStyle = '#c9d2cc'; c.beginPath(); c.roundRect(-bore*.63,cylinderTop-18*unit,bore*1.26,30*unit,4*unit); c.fill();
    // gas cavity and colored charge
    const chamberBottom = pistonTop;
    c.save(); c.beginPath(); c.rect(-bore*.48,cylinderTop+12*unit,bore*.96,Math.max(1,chamberBottom-cylinderTop-12*unit)); c.clip();
    if (this.section && phase === 'intake') { c.fillStyle = 'rgba(86,190,157,.16)'; c.fillRect(-bore/2,cylinderTop,bore,stroke+50*unit); }
    else if (this.section && phase === 'exhaust') { c.fillStyle = 'rgba(117,139,130,.18)'; c.fillRect(-bore/2,cylinderTop,bore,stroke+50*unit); }
    else if (this.section && phase === 'power') { const grad=c.createLinearGradient(0,cylinderTop,0,chamberBottom); grad.addColorStop(0,'rgba(244,145,73,.42)');grad.addColorStop(1,'rgba(244,145,73,.08)');c.fillStyle=grad;c.fillRect(-bore/2,cylinderTop,bore,stroke+50*unit); }
    c.restore();
    // valve stems, heads and ports
    const valveY = cylinderTop-1*unit, valveLen=32*unit;
    const drawValve=(x,key,color,open)=>{ c.strokeStyle='#68766e';c.lineWidth=5*unit;c.beginPath();c.moveTo(x,valveY-24*unit);c.lineTo(x,valveY+valveLen+(open?7:0));c.stroke();c.fillStyle=color;c.beginPath();c.ellipse(x,valveY+valveLen+(open?7:0),17*unit,4*unit,0,0,Math.PI*2);c.fill(); c.fillStyle='#809087'; c.fillRect(x-19*unit,valveY-28*unit,38*unit,5*unit); partHit(key,x,valveY+valveLen,20*unit,17*unit); };
    const intakeOpen=phase==='intake', exhaustOpen=phase==='exhaust';
    drawValve(-bore*.33,'intake',colors.intake,intakeOpen); drawValve(bore*.33,'exhaust',colors.exhaust,exhaustOpen);
    // spark or injector
    c.fillStyle=sparkCycle?'#e4a95c':'#7894bf'; c.strokeStyle='#58665e';c.lineWidth=2*unit;
    c.beginPath(); c.roundRect(-6*unit,cylinderTop-34*unit,12*unit,26*unit,3*unit); c.fill(); c.stroke();
    c.beginPath();c.moveTo(0,cylinderTop-8*unit);c.lineTo(0,cylinderTop+5*unit);c.stroke();
    if (sparkCycle) { c.strokeStyle='#ed9b3d';c.lineWidth=2*unit;c.beginPath();c.moveTo(-4*unit,cylinderTop+5*unit);c.lineTo(2*unit,cylinderTop+11*unit);c.lineTo(-2*unit,cylinderTop+17*unit);c.stroke(); }
    partHit(sparkCycle?'spark':'injector',0,cylinderTop-18*unit,17*unit,24*unit);
    // piston with ring grooves
    c.fillStyle='#829189';c.strokeStyle='#435148';c.lineWidth=2*unit;c.beginPath();c.roundRect(-bore*.47,pistonTop,bore*.94,pistonH,5*unit);c.fill();c.stroke();
    c.fillStyle='#45524b';c.fillRect(-bore*.46,pistonTop+8*unit,bore*.92,3*unit); c.fillRect(-bore*.46,pistonTop+14*unit,bore*.92,3*unit);
    c.fillStyle='#adb8b1';c.beginPath();c.arc(0,pistonY,7*unit,0,Math.PI*2);c.fill();
    partHit('piston',0,pistonY,bore*.6,29*unit);
    // connecting rod
    c.strokeStyle='#68766d';c.lineWidth=17*unit;c.lineCap='round';c.beginPath();c.moveTo(0,pistonY);c.lineTo(px,py);c.stroke();
    const rodDx=px,rodDy=py-pistonY,rodNorm=Math.hypot(rodDx,rodDy)||1,nx=rodDy/rodNorm,ny=-rodDx/rodNorm;
    c.strokeStyle='#aab4ae';c.lineWidth=3*unit;c.beginPath();c.moveTo(nx*4*unit,pistonY+ny*4*unit);c.lineTo(px+nx*4*unit,py+ny*4*unit);c.stroke();
    partHit('rod',px/2,(pistonY+py)/2,Math.abs(px)/2+16*unit,Math.abs(rodDy)/2+16*unit);
    // crank disk, counterweight and pin
    c.fillStyle='#d9dfdb';c.strokeStyle='#69776f';c.lineWidth=3*unit;c.beginPath();c.arc(0,cy,38*unit,0,Math.PI*2);c.fill();c.stroke();
    c.fillStyle='#91a097';c.beginPath();c.arc(0,cy,16*unit,0,Math.PI*2);c.fill();
    c.fillStyle='#d0d8d2';c.beginPath();c.arc(dx,dy+cy,12*unit,0,Math.PI*2);c.fill();c.stroke();
    c.fillStyle='#65736b';c.beginPath();c.arc(dx,dy+cy,5*unit,0,Math.PI*2);c.fill();
    // clockwise arrow
    c.strokeStyle='#9ca9a1';c.lineWidth=2*unit;c.beginPath();c.arc(0,cy,51*unit,-1.05,-.2);c.stroke();
    c.fillStyle='#9ca9a1';c.beginPath();c.moveTo(49*unit,cy-11*unit);c.lineTo(58*unit,cy-7*unit);c.lineTo(50*unit,cy-2*unit);c.fill();
    partHit('crank',0,cy,50*unit,50*unit);
    // mounting feet
    c.fillStyle='#7d8c83';c.beginPath();c.roundRect(-bore*.8,cy+48*unit,bore*1.6,13*unit,4*unit);c.fill();
    c.restore();
    if (w > 460) {
      const count = sim.config.cylinders, bx = w - 105, by = 55;
      c.fillStyle = '#7f8d84'; c.font = '8px "DM Mono", monospace';
      c.fillText(`${sim.config.layout === 'inline' ? 'EN LÍNEA' : sim.config.layout === 'v' ? 'EN V' : 'BÓXER'} · ${count} CIL.`, bx, by - 8);
      const cols = Math.min(count, 6), dxCell = 13, dyCell = 13;
      for (let i=0;i<count;i++) {
        const col=i%cols, row=Math.floor(i/cols); let x=bx+col*dxCell, y=by+row*dyCell;
        if(sim.config.layout==='v') y += (col-(cols-1)/2)*1.8;
        if(sim.config.layout==='boxer') y += row===0?-3:3;
        const cylinderPhase=phaseAt(theta+i*720/count);
        c.fillStyle=cylinderPhase==='intake'?'#75bca4':cylinderPhase==='exhaust'?'#9ca9a0':cylinderPhase==='power'?'#e4a06b':'#9ca58f';
        c.beginPath();c.roundRect(x,y,8,7,2);c.fill();
      }
    }
    // axis and labels
    c.setLineDash([4,5]);c.strokeStyle='#bbc5be';c.lineWidth=1;c.beginPath();c.moveTo(cx+70*unit,cy-r);c.lineTo(cx+70*unit,cy+r);c.stroke();c.setLineDash([]);
    c.fillStyle='#78867e'; c.font=`${10*unit}px "DM Mono", monospace`; c.fillText('TDC',cx+81*unit,cy-r+3*unit); c.fillText('BDC',cx+81*unit,cy+r+3*unit);
    c.fillStyle='#849189';c.font=`${9*unit}px "DM Mono", monospace`;c.fillText('MECANISMO BIELA–MANIVELA',Math.max(12,cx-110*unit),h-15);
    const toCanvas = (x,y)=>[cx+x,y];
    this.pointer=(x,y)=>{ for(const q of tipAreas.slice().reverse()){const [hx,hy]=toCanvas(q.x,q.y); if(((x-hx)/q.rx)**2+((y-hy)/q.ry)**2<=1)return q.key;} return null; };
  }
}

export function drawChart(canvas, sim, kind) {
  const ctx=canvas.getContext('2d'), rect=canvas.getBoundingClientRect(), dpr=Math.min(devicePixelRatio||1,2);
  if(!rect.width||!rect.height)return;
  canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
  const w=rect.width,h=rect.height,pad={l:48,r:16,t:14,b:32};ctx.clearRect(0,0,w,h);
  ctx.font='10px "DM Mono", monospace';ctx.fillStyle='#849189';ctx.strokeStyle='#e7ece8';ctx.lineWidth=1;
  if(kind==='performance'){
    pad.r=42;
    const data=performanceSweep(sim.config,19), maxPower=Math.max(...data.map(x=>x.power/1000))*1.12, maxTorque=Math.max(...data.map(x=>x.torque))*1.12;
    const X=x=>pad.l+(x-600)/5400*(w-pad.l-pad.r),Y=y=>h-pad.b-y*(h-pad.t-pad.b);
    for(let i=0;i<=4;i++){const f=i/4;ctx.beginPath();ctx.moveTo(pad.l,Y(f));ctx.lineTo(w-pad.r,Y(f));ctx.stroke();ctx.fillText((f*maxPower).toFixed(0),4,Y(f)+3);ctx.fillText((f*maxTorque).toFixed(0),w-34,Y(f)+3);}
    for(let i=0;i<=4;i++){const rpm=600+i*1350;ctx.beginPath();ctx.moveTo(X(rpm),pad.t);ctx.lineTo(X(rpm),h-pad.b);ctx.stroke();ctx.fillText(String(rpm),X(rpm)-14,h-8);}
    const line=(key,scale,color)=>{ctx.beginPath();ctx.lineWidth=2.2;ctx.strokeStyle=color;data.forEach((v,i)=>{const value=key==='power'?v.power/1000:v.torque;const x=X(v.rpm),y=Y(value/scale);i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();};
    line('power',maxPower,'#5e9971');line('torque',maxTorque,'#df8750');
    ctx.fillStyle='#315f49';ctx.beginPath();ctx.arc(X(sim.config.rpm),Y((sim.metrics.power/1000)/maxPower),4,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#78867e';ctx.fillText('RÉGIMEN · rpm',pad.l,h-1);ctx.fillText('kW',pad.l,10);ctx.fillText('Nm',w-34,10);
    return;
  }
  const pts=sim.trace.map(x=>({x:kind==='pv'?x.volume*1e6:kind==='ts'?x.entropy/1000:x.angle,y:kind==='ttheta'||kind==='ts'?x.temperature:kind==='rpm'?sim.config.rpm:x.pressure/1e5,phase:x.phase}));
  let xmin=kind==='pv'?Math.min(...pts.map(p=>p.x)):kind==='ts'?Math.min(...pts.map(p=>p.x)):0;
  let xmax=kind==='pv'?Math.max(...pts.map(p=>p.x)):kind==='ts'?Math.max(...pts.map(p=>p.x)):720;
  let ymin=0,ymax=kind==='rpm'?sim.config.rpm*1.1:Math.max(...pts.map(p=>p.y))*1.12;if(kind==='pv')xmin*=.96;if(kind==='ts')xmin-=.015;
  const X=x=>pad.l+(x-xmin)/(xmax-xmin)*(w-pad.l-pad.r),Y=y=>h-pad.b-(y-ymin)/(ymax-ymin)*(h-pad.t-pad.b);
  for(let i=0;i<=4;i++){const y=ymin+(ymax-ymin)*i/4;ctx.beginPath();ctx.moveTo(pad.l,Y(y));ctx.lineTo(w-pad.r,Y(y));ctx.stroke();ctx.fillText(y.toFixed(kind==='ttheta'||kind==='ts'||kind==='rpm'?0:1),4,Y(y)+3);}
  for(let i=0;i<=4;i++){const x=xmin+(xmax-xmin)*i/4;ctx.beginPath();ctx.moveTo(X(x),pad.t);ctx.lineTo(X(x),h-pad.b);ctx.stroke();ctx.fillText(kind==='pv'?x.toFixed(0):kind==='ts'?x.toFixed(2):`${Math.round(x)}°`,X(x)-12,h-8);}
  ctx.lineWidth=2.2;
  for(let i=1;i<pts.length;i++){ctx.beginPath();ctx.strokeStyle=pts[i].phase==='intake'?'#65bca1':pts[i].phase==='exhaust'?'#8a9b91':'#df8750';ctx.moveTo(X(pts[i-1].x),Y(pts[i-1].y));ctx.lineTo(X(pts[i].x),Y(pts[i].y));ctx.stroke();}
  ctx.fillStyle='#78867e';ctx.font='10px "DM Mono", monospace';ctx.fillText(kind==='pv'?'VOLUMEN · cm³':kind==='ts'?'ENTROPÍA RELATIVA · kJ/(kg·K)':'ÁNGULO DE CIGÜEÑAL · °',pad.l,h-1);
}
