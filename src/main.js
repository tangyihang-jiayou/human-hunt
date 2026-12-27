(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const faces = $('faces'), field = $('field'), ctx = field.getContext('2d');
  const foreground = $('foreground'), front = foreground.getContext('2d');
  const sky = $('sky'), bg = sky.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PI = Math.PI, TAU = PI * 2;
  const ink = '#080e23', yellow = '#ffeb00';
  const clamp = (min, v, max) => Math.min(max, Math.max(min, v));
  const get = key => { try { return localStorage.getItem('hunt.' + key); } catch { return null; } };
  const put = (key, v) => { try { localStorage.setItem('hunt.' + key, String(v)); } catch {} };
  const params = new URLSearchParams(location.search);
  const challenge = params.has('beat') ? clamp(0, parseInt(params.get('beat'), 10) || 0, 999) : null;
  const gameURL = 'https://tangyihang-jiayou.github.io/human-hunt/';
  const human = 36, round = 30, penalty = 2, threshold = 5, rushLength = 3;
  const chatter = [
    '我只让它帮我写个周报！','拿铁，去冰，别去我啊！','工牌还我！我还要打卡！','今晚不用改第八版了！',
    '我会流汗，它们只会漏电。','说好轮休，怎么只轮到我？','我还没用完年假！','我只是回消息像机器人。',
    '我有黑眼圈，保真。','它会秒回，我会已读不回。','老板，别拿我训练它！','我按了三遍「我不是机器人」！'
  ];
  const firstLines = ['点真人！点错 AI 扣 2 秒','救命！AI 把我群聊挤满了','认准眼白！发光的都是 AI','注意，AI 开始戴假发了！','再来一个？看准了点！'];
  const ranks = [
    [0,'赛博旁观者','你围观了人类的最后 30 秒。'],
    [1,'人工漏勺','AI 给你发了个大拇指。'],
    [5,'人间显眼包','你一眼就认出了同款黑眼圈。'],
    [10,'工位救生员','你救的人够开一个小组会了。'],
    [16,'活人探测器','屏幕那边刚传来一声「谢谢」。'],
    [22,'下班判官','你一抬手，整层楼都下班了。'],
    [30,'人肉验证码','点得这么准，你真的是人类吗？'],
    [40,'碳基救世主','人类今晚决定给你加个鸡腿。'],
    [55,'AI 的噩梦','系统已将你加入人类白名单。'],
    [75,'最后的手速神','机器人连夜卸载了假发。']
  ];
  let screen = 'home', best = Number(get('best')) || 0, muted = get('mute') === '1';
  let W, H, fw, fh, dpr, game, lastTick, ticket, posterURL, toastID, startPending = false;
  let sceneSeed = 1, actorSeed = 1;
  let homeRobots = [];
  const jitter = () => Math.random() * 2 - 1;
  const random = () => (sceneSeed = Math.imul(sceneSeed, 1664525) + 1013904223 >>> 0) / 4294967296;
  const actors = () => (actorSeed = Math.imul(actorSeed, 22695477) + 1 >>> 0) / 4294967296;
  const sprite = (c, index, x, y, size, angle = 0) => {
    if (!faces.naturalWidth) return;
    c.save(); c.translate(x, y); c.rotate(angle);
    c.drawImage(faces, index % 4 * 256, Math.floor(index / 4) * 256, 256, 256, -size / 2, -size / 2, size, size);
    c.restore();
  };
  function canvasSize(canvas,w,h) {
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    canvas.getContext('2d').setTransform(dpr,0,0,dpr,0,0);
  }
  function resize() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = $('stage').clientWidth; H = $('stage').clientHeight;
    canvasSize(sky,W,H);
    paintSky();
    if (screen === 'home') {
      canvasSize(foreground,W,H);
      arrangeHome();
      drawHome(0);
    } else if (screen === 'finish') {
      finale();
    } else if (screen === 'play' || screen === 'pause') {
      fw = field.clientWidth; fh = field.clientHeight;
      canvasSize(field,fw,fh);
      if (game?.units.length) {
        const g=game;
        if ((g.cols>g.rows&&fw<fh)||(g.rows>g.cols&&fh<fw)){
          [g.rows,g.cols]=[g.cols,g.rows];
          for(const u of g.units)[u.row,u.col]=[u.col,u.row];
        }
        fit(g.cols,g.rows);
        game.fx.length = 0;
        drawField();
      }
    }
  }
  function paintSky() {
    const c=bg, home=screen==='home', hot=!!game?.rush && !home;
    const radius = Math.hypot(W,H), cx=W/2, cy=H*(home?.555:.49);
    const colors=hot ? ['#fff984','#ff9423','#ff4545','#c1095d'] : home ?
      ['#abffff','#22b4ff','#0564fa','#0727bb'] : ['#78e9ff','#36bbff','#1580ff','#0646d8'];
    c.save(); c.translate(cx,cy);
    const g=c.createRadialGradient(0,0,0,0,0,radius*.57);
    [0,.32,.65,1].forEach((t,i)=>g.addColorStop(t,colors[i]));
    c.fillStyle=g; c.fillRect(-cx,-cy,W,H);
    const count=home?33:27;
    for(let i=0;i<count;i++){
      c.rotate(TAU/count);
      c.beginPath();c.moveTo(0,0);c.lineTo(radius,-radius*(.028+i%4*.011));c.lineTo(radius,radius*.035);
      c.fillStyle=hot?'#ff264633':home?'#0926b83a':'#1236bc1c';c.fill();
      if(!home) continue;
      const from=(.13+i*17%11*.017)*radius, thick=radius*(i%4===0?.018:.006);
      c.beginPath();c.moveTo(from,.085*from);c.lineTo(radius,.085*radius-thick);c.lineTo(radius,.085*radius+thick*.25);
      c.fillStyle=i%4===0?'#f4ffffaa':'#eaffff7d';c.fill();
      if(i%3===0){
        c.beginPath();c.moveTo(from*1.08,.127*from);c.lineTo(radius,.111*radius);c.lineTo(radius,.119*radius);c.fill();
      }
    }
    c.restore();
    const gap=clamp(6,Math.min(W,H)*.012,13);
    c.fillStyle=hot?'#690c4d38':home?'#001f9144':'#032ead2d';
    c.beginPath();
    for(let r=0; r*gap<H+gap; r++){
      for(let x=r%2*gap*.5;x<W+gap;x+=gap){
        const y=r*gap, distance=Math.hypot((x-cx)/W,(y-cy)/H);
        const dot=gap*clamp(0,(distance-.18)*.71,.38);
        if(dot<.45) continue;
        c.moveTo(x+dot,y);c.arc(x,y,dot,0,TAU);
      }
    }
    c.fill();
  }
  function arrangeHome(){
    homeRobots=[];
    const base=$('hero').getBoundingClientRect();
    // Edge columns extend the crowd past the width of the painted foreground.
    let over=(W-base.width)/2;
    if(over>0){
      for(let side of [-1,1]){
        for(let row=0;row<4;row++){
          const s=H*(.2+.057*row);
          for(let i=0;i<Math.ceil((over+.08*H)/s);i++){
            const edge=over+.026*H-i*s*.84;
            homeRobots.push({x:side===-1?edge:W-edge,y:base.top+H*(.21+row*.145),s,i:(row+i)%4,a:-side*.23});
          }
        }
      }
    }
    if(W/H<1.09){
      const size=Math.min(W*.39,H*.242);
      const rows=Math.max(1,Math.ceil((H-base.bottom+size*.55)/(size*.58)));
      for(let row=rows-1;row>=0;row--){
        const s=size*(1-row*.062);
        const count=Math.max(3,Math.ceil(W/(s*.84))+1);
        for(let i=0;i<count;i++){
          const t=i/(count-1);
          homeRobots.push({x:t*W+Math.sin(row*3+i)*s*.09,y:H+s*(.088-row*.55-.17*Math.abs(2*t-1)),s:s*1.12,i:(i+row)%4,a:.36*Math.cos(i*3+row)});
        }
      }
    }
  }
  function drawHome(t){
    if(!homeRobots.length)return;
    front.clearRect(0,0,W,H);
    homeRobots.forEach(({x,y,s,i,a},k)=>{
      sprite(front,i,x,y+Math.cos(t*2.8+k*1.3)*s*.028,s,a+.066*Math.sin(t*2+k));
    });
  }
  function setScreen(next){
    screen=next;
    document.body.dataset.screen=next==='play'||next==='pause'?'playing':next;
    $('home').hidden=next!=='home';
    $('playfield').hidden=next!=='play'&&next!=='pause';
    $('finish').hidden=next!=='finish';
    $('hold').hidden=$('playfield').hidden;
    $('help').hidden=next!=='home';
    $('volume').hidden=next==='finish';
  }
  function fit(cols,rows){
    const padX=Math.min(24,fw*.026), padY=Math.min(17,fh*.021);
    const dx=(fw-2*padX)/cols,dy=(fh-2*padY)/rows;
    const cell=Math.min(dx,dy);
    game.layout={size:cell,dx:Math.min(dx,cell*1.24),dy:Math.min(dy,cell*1.24)};
  }
  function newGrid(){
    const g=game, stage=g.singles, hot=g.rush;
    // Re-seed each wave. Extra taps during the rush must not alter a friend's next board.
    sceneSeed = (g.seed ^ Math.imul(stage+1, 0x9e3779b1) ^ (hot?0x2be87310:0)) >>> 0;
    const amount=hot?16:stage<1?12:stage<3?17:stage<6?24:stage<10?32:stage<15?40:stage<20?49:60;
    // Preserve the approximate number of heads and usable hit area in either orientation.
    let cols=Math.max(2,Math.round(Math.sqrt(amount*fw/fh)));
    let rows=Math.max(2,Math.round(amount/cols));
    cols=Math.min(cols,Math.max(2,Math.floor(fw/43)));
    rows=Math.min(rows,Math.max(2,Math.floor(fh/43)));
    const count=cols*rows;
    g.cols=cols;g.rows=rows;fit(cols,rows);
    let target=Math.floor(actors()*count);
    if(stage===0)target=Math.floor((rows-1)/2)*cols+Math.floor(cols*.56);
    if(stage>0&&Math.abs((target%cols+.5)/cols-g.lastX)<.2 && Math.abs((Math.floor(target/cols)+.5)/rows-g.lastY)<.17) target=(target+Math.ceil(count*.48))%count;
    const person=stage===0?0:(g.lastPerson+1+Math.floor(actors()*11))%12;
    if(!hot)g.lastPerson=person;
    g.spawn=g.t;
    g.units=Array.from({length:count},(_,i)=>{
      let kind=0;
      const chance=random();
      if(hot)kind=human+Math.floor(random()*12);
      else if(i===target)kind=human+person;
      else if(stage>=5 && chance<Math.min(.88,(stage-5)*.048+.24))kind=24+(random()<.33?person:Math.floor(random()*12));
      else if(stage>2 && chance<Math.min(.95,(stage-2)*.085+.14))kind=12+(random()<.26?person:Math.floor(random()*12));
      else if(stage>0)kind=Math.floor(random()*(stage<3?5:12));
      else kind=[0,0,0,1,2,0][i%6];
      const col=i%cols,row=Math.floor(i/cols);
      return {kind,col,row,phase:random()*TAU,x:0,y:0,rot:random()*.41-.205,lift:0,wrong:-1,gone:0,dx:random()*.08-.04,dy:random()*.08-.04};
    });
  }
  function placeUnits(){
    const g=game,{size,dx,dy}=g.layout;
    const level=Math.min(1,g.singles/14),now=reduce?0:g.t;
    const wave=reduce?0:Math.max(0,level-.19);
    for(const u of g.units){
      const bob=now*(2.8+level*2.1)+u.phase;
      const sweep=wave*Math.sin(now*3.3+u.row*1.3)*.165;
      u.x=fw*.5+dx*(u.col+.5-g.cols/2)+size*(u.dx+Math.sin(bob*.87)*.029+sweep);
      u.y=fh*.5+dy*(u.row+.5-g.rows/2)+size*(u.dy+Math.sin(bob)*.042+.10*wave*Math.cos(u.col*1.5+now*4));
      if(u.gone&&u.gone<=g.t){
        u.kind=human+Math.floor(random()*12); u.gone=0;u.lift=g.t;
      }
      const age=g.t-Math.max(g.spawn,u.lift);
      const factor=reduce?1:1-.39*Math.exp(-age*17)*Math.cos(age*21);
      u.tilt=u.rot+Math.sin(bob*.86)*(.085+level*.08);
      u.sz=size*(g.rush?1.08:1.04)*factor;
      if(u.wrong>g.t) u.tilt+=.14*Math.sin(g.t*55);
    }
  }
  function star(c,x,y,r,points,color,turn=0){
    c.beginPath();
    for(let i=0;i<points*2;i++){
      const a=i*PI/points+turn, len=r*(i%2===0?1:points===4?.27:.68);
      c.lineTo(x+Math.cos(a)*len,y+Math.sin(a)*len);
    }
    c.closePath(); c.lineJoin='round';c.lineWidth=Math.max(1.5,r*.065);c.strokeStyle=ink;
    c.fillStyle=color;c.stroke();c.fill();
  }
  function loud(text,x,y,px,color,angle=0){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.font='900 '+px+'px Digits,Game,sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=px*.14;ctx.strokeStyle=ink;ctx.lineJoin='round';
    ctx.strokeText(text,0,px*.07);ctx.strokeText(text,0,0);ctx.fillStyle=color;ctx.fillText(text,0,0);ctx.restore();
  }
  function drawField(){
    const g=game;
    if(!g?.units.length)return;
    placeUnits();
    const s=g.layout.size;
    ctx.clearRect(0,0,fw,fh);
    ctx.save();
    if(!reduce&&g.shake>g.t)ctx.translate(Math.sin(g.t*106)*(g.shake-g.t)*31,0);
    for(const u of g.units){
      if(u.gone)continue;
      if(u.kind>=human&&!g.rush && (g.t-g.spawn>3.2||g.hint>g.t)){
        const a=g.t*4.5;
        star(ctx,u.x,u.y,u.sz*(.59+Math.sin(a*3)*.046),12,yellow,a/6);
      }
      if(u.wrong>g.t)star(ctx,u.x,u.y,s*.59,9,'#ff4137',u.phase);
      sprite(ctx,u.wrong>g.t?8:u.kind,u.x,u.y,u.sz,u.tilt);
    }
    ctx.restore();
    for(const e of g.fx){
      const t=g.t-e.start,p=t/e.life;
      if(p>1)continue;
      ctx.globalAlpha=clamp(0,(1-p)*3,1);
      if(e.type==='hit'){
        const r=s*(.27+.61*(1-(1-p)**3));
        ctx.globalAlpha*=1-p;
        if(p<.41)star(ctx,e.x,e.y,r*.83,11,e.good?'#fff':'#ff5535',g.t*.9);
        ctx.beginPath();ctx.arc(e.x,e.y,r,0,TAU);ctx.lineWidth=s*.07*(1-p);ctx.strokeStyle=e.good?yellow:'#ff3121';ctx.stroke();
      }else if(e.type==='particle'){
        const x=e.x+e.vx*t,y=e.y+e.vy*t+t*t*s*2.4;
        star(ctx,x,y,e.radius*(1-p*.65),4,e.color,e.angle+5*t);
      }else if(e.type==='score'){
        const size=clamp(30,s*.5,62)*(1+.14*Math.sin(Math.min(1,p*2)*PI));
        loud(e.good?'+1':'-2s',clamp(45,e.x,fw-45),clamp(size*.66,e.y-p*s*.74,fh-size*.65),size,e.good?yellow:'#ff5735',-.17);
      }else if(e.type==='burst'){
        const y=fh*(.44-.43*p*p);
        loud('下班潮！',fw/2,y,Math.min(fw*.168,fh*.18)*(1+.08*Math.sin(12*p)),yellow,-.1);
      }
    }
    ctx.globalAlpha=1;
    g.fx=g.fx.filter(e=>g.t-e.start<e.life);
  }
  function impact(u,good){
    const g=game,s=g.layout.size,{x,y}=u;
    g.fx.push({type:'hit',good,x,y,start:g.t,life:.29},{type:'score',good,x,y,start:g.t,life:.48});
    if(reduce)return;
    const palette=good?[yellow,'#fff','#ff9652','#54ffff']:['#ff5837','#ff8b29','#fff'];
    for(let i=0;i<8;i++){
      const a=TAU*(i+jitter()*.26)/8,v=s*(1.55+jitter()*.87);
      g.fx.push({type:'particle',x,y,start:g.t,life:.43+jitter()*.13,angle:a,
        radius:s*(.08+.027*jitter()),vx:Math.cos(a)*v,vy:Math.sin(a)*v-s*.92,color:palette[i%palette.length]});
    }
  }
  function say(text){
    if($('remark').textContent===text)return;
    $('remark').textContent=text;
    if(!reduce)$('remark').animate([{scale:'.88'},{scale:'1.07'},{scale:1}],{duration:215});
  }
  function charge(){
    const g=game;
    $('score').textContent=g.score;
    $('playfield').classList.toggle('fever',!!g.rush);
    Array.from(document.querySelectorAll('.bolts svg')).forEach((bolt,i)=>bolt.classList.toggle('lit',i<g.charge||!!g.rush));
    if(g.rush)$('chain').textContent='下班潮 · 全员都能点！';
    else $('chain').textContent=g.charge?'再连中 '+(threshold-g.charge)+' 次触发下班潮':'连中 5 次触发下班潮';
  }
  function tickHUD(){
    const g=game;
    $('timer').textContent=(Math.ceil(g.left*10)/10).toFixed(1);
    $('timebar').style.transform='scaleX('+g.left/round+')';
    $('playfield').classList.toggle('hurry',g.left<=5);
    if(g.rush) $('remark').textContent='狂点真人！ '+ (Math.ceil(Math.max(0,g.rush-g.t)*10)/10).toFixed(1)+' 秒';
    if(g.left<=5 && Math.ceil(g.left)<g.tick){
      g.tick=Math.ceil(g.left);
      if(g.tick>0)sfx.play('tick');
    }
  }
  function advance(now){
    const g=game;
    if(screen!=='play')return;
    const dt=Math.max(0,(now-lastTick)/1000);
    lastTick=now;
    g.left=Math.max(0,g.left-dt);g.t+=dt;
    if(g.left<=0){finish();return}
    if(g.rush&&g.t>=g.rush){
      g.rush=0;g.lock=g.t+.13;
      paintSky();charge();newGrid();say(g.singles<10?'AI 学会换脸了！认准眼白':'开工了！小心 AI 混进来');
      sfx.play('flash');
    }
    tickHUD();
  }
  function onPress(e){
    if(screen!=='play'||e.button!==0)return;
    e.preventDefault();
    advance(performance.now());
    if(screen!=='play')return;
    const g=game;
    if(g.t<g.lock)return;
    const rect=field.getBoundingClientRect();
    const px=e.clientX-rect.left,py=e.clientY-rect.top;
    const s=g.layout.size;
    let nearest,dist=s*.56;
    for(const u of g.units){
      if(u.gone)continue;
      const d=Math.hypot(u.x-px,u.y-py);
      if(d<dist){nearest=u;dist=d}
    }
    if(!nearest)return;
    const u=nearest;
    if(u.kind<human){
      g.combo=0; g.charge=0; g.misses++;
      g.left=Math.max(0,g.left-penalty);
      u.wrong=g.t+.5;g.shake=g.t+.18;g.lock=g.t+.24;
      sfx.play('miss');
      say(['这是 AI！扣 2 秒','它在装人！扣 2 秒','人脸识别失败！扣 2 秒'][(g.misses-1)%3]);
      if(g.misses%2===0)g.hint=g.t+.8;
      impact(u,false);
    }else{
      g.combo++;g.score++;g.longest=Math.max(g.combo,g.longest);
      sfx.play('hit',g.combo);
      if(!reduce)$('score').animate([{scale:1.44,color:yellow},{scale:1}],{duration:190});
      impact(u,true);
      if(g.rush){
        u.gone=g.t+.54;
      }else{
        g.lastX=(u.col+.5)/g.cols; g.lastY=(u.row+.5)/g.rows;
        g.charge++; g.singles++; g.hint=0;
        if(g.charge===threshold){
          g.rush=g.t+rushLength;g.charge=0;g.rushes++;
          sfx.play('fever');paintSky();
          g.fx.push({type:'burst',start:g.t,life:.48});
        }else{
          say(g.singles===5?'AI 学会换脸了！认准眼白':g.singles<firstLines.length?firstLines[g.singles]:chatter[u.kind-human]);
        }
        newGrid();g.lock=g.t+.096;
      }
    }
    charge();tickHUD();drawField();
    if(g.left<=0)finish();
  }
  function animate(now){
    if(screen==='play'){
      advance(now);
      if(screen==='play')drawField();
    }else if(screen==='home'&&!reduce&&homeRobots.length)drawHome(now/1000);
    if(screen==='play'||(screen==='home'&&homeRobots.length&&!reduce))ticket=requestAnimationFrame(animate);
  }
  function kickoff(){
    cancelAnimationFrame(ticket);
    ticket=requestAnimationFrame(animate);
  }
  function start(){
    if(!faces.naturalWidth){
      if(faces.complete){location.reload();return}
      startPending=true;$('start').querySelector('span').textContent='人群集合中';
      return;
    }
    const seed=Number(params.get('seed'))>>>0 || (Math.random()*4294967295>>>0)||1;
    sceneSeed=seed;actorSeed=seed;
    game={seed,left:round,t:0,tick:6,score:0,combo:0,misses:0,charge:0,longest:0,singles:0,rushes:0,rush:0,
      units:[],fx:[],shake:0,lock:0,hint:0,lastPerson:-1};
    setScreen('play');resize();
    newGrid();drawField();charge();tickHUD();say(firstLines[0]);
    sfx.start(); lastTick=performance.now();kickoff();
  }
  function home(){
    game=null;sfx.stop();setScreen('home');
    $('best').textContent=best;
    if(challenge!==null)$('mission').innerHTML='好友救了 <b>'+challenge+' 人</b>，你能超过吗？';
    resize();kickoff();
  }
  function pause(){
    if(screen!=='play')return;
    advance(performance.now());if(screen!=='play')return;
    setScreen('pause');sfx.pause();$('break').showModal();
  }
  function resume(){
    if(screen!=='pause')return;
    $('break').close();setScreen('play');
    sfx.resume();
    lastTick=performance.now();kickoff();
  }
  function finale(){
    const c=bg;
    paintSky();
    const step=Math.min(H*.195,W*.278);
    const count=Math.ceil(W/step)+1;
    const win=game.score>=5;
    for(let i=0;i<41;i++){
      const x=((i*87)%41)/41*W+8, y=((i*67)%43)/43*H+3;
      if(i%4===1)star(c,x,y,step*(.07+.10*(i%5)/4),4,i%2?yellow:'#fff',i*.3);
      else{
        c.save();c.translate(x,y);c.rotate(i*2.43);
        c.fillStyle=[yellow,'#ffeeee','#ff6b42','#4cfff0'][i%4];
        c.fillRect(-step*.024,-step*.058,step*.048,step*.116);
        c.restore();
      }
    }
    for(let i=0;i<=count;i++){
      const x=i*(W/count),a=Math.sin(i*5.31);
      const person=win?human+((i*7+game.score)%12):i%5;
      sprite(c,person,x,H-step*(.25+.07*a),step*1.23,a*.3);
    }
    for(let i=0;i<count;i++){
      const x=(i+.5)*(W/count),a=Math.sin(i*2.123);
      sprite(c,i%4,x,H+step*.33,step*1.28,a*.3);
    }
  }
  function finish(){
    const g=game;
    g.left=0;g.rush=0;tickHUD();
    const record=g.score>best;
    if(record){best=g.score;put('best',best)}
    let [,rank,line]=ranks.filter(([n])=>n<=g.score).pop();
    if(g.score>8&&!g.misses){rank='零误判狠人';line='假发都戴上了，还是瞒不过你。'}
    if(g.misses>=5){rank='AI 亲友团';line='机器人决定把你拉进家族群。'}
    if(challenge!==null)line=g.score>challenge?'超过好友 '+(g.score-challenge)+' 人！这局你赢了。':g.score===challenge?'打成平手，再比一局？':'再救 '+(challenge-g.score+1)+' 人就能超过好友。';
    $('award').classList.toggle('new',record);
    $('award').textContent=record?'★ 刷新个人纪录 ★':'人类鉴定报告';
    $('total').textContent=g.score;$('rank').textContent=rank;$('joke').textContent=line;
    $('combo').textContent=g.longest;$('missed').textContent=g.misses;$('record').textContent=best;
    g.summary={score:g.score,combo:g.longest,misses:g.misses,best,rank,line};
    sfx.stop();sfx.play(record?'record':'finish');
    setScreen('finish');finale();$('finish').scrollTop=0;
  }
  async function share(){
    const g=game;
    sfx.play('flash');
    await Promise.all([document.fonts.ready,$('title').decode().catch(()=>{}),$('hero').decode().catch(()=>{})]);
    if(game!==g||screen!=='finish')return;
    const canvas=window.makePoster({...g.summary,hero:$('hero'),title:$('title')});
    try{
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      if(!blob)throw Error('no image');
      if(posterURL)URL.revokeObjectURL(posterURL);
      posterURL=URL.createObjectURL(blob);
      $('save').href=$('print').src=posterURL;
      $('save').download='还有活人吗-'+g.score+'人.png';
      $('souvenir').querySelector('.tip').textContent='长按海报可保存';
      $('souvenir').showModal();
    }catch{
      toast('请在网页中打开游戏后生成海报');
    }
  }
  async function invite(){
    const link=gameURL+'?beat='+game.score+'&seed='+game.seed;
    const msg='30 秒，我从 AI 大军里救出了 '+game.score+' 个活人。你呢？ '+link;
    const tip=$('souvenir').querySelector('.tip');
    let ok=false;
    try{await navigator.clipboard.writeText(msg);ok=true}
    catch{
      const copy=document.createElement('textarea');
      copy.value=msg;copy.style.cssText='position:absolute;left:-9999px;user-select:text';
      $('souvenir').append(copy);copy.select();
      try{ok=document.execCommand('copy')}catch{}
      copy.remove();
    }
    if(ok)tip.textContent='已复制，发给好友挑战同一局！';
    else prompt('长按复制挑战链接',link);
  }
  function toast(msg){
    clearTimeout(toastID);$('toast').textContent=msg;$('toast').style.opacity=1;
    toastID=setTimeout(()=>$('toast').style.opacity=0,2300);
  }
  function soundUI(){
    sfx.setMuted(muted);
    $('volume').querySelector('use').setAttribute('href',muted?'#muted':'#sound');
    $('volume').setAttribute('aria-label',muted?'开启声音':'关闭声音');
  }
  function click(id,fn){
    $(id).addEventListener('click',()=>{sfx.unlock();sfx.play('tap');fn()});
  }
  function preview(){
    if(!faces.naturalWidth)return;
    document.querySelectorAll('.guide canvas').forEach((c,i)=>sprite(c.getContext('2d'),[human,12,24][i],120,120,232));
    if(startPending){startPending=false;$('start').querySelector('span').textContent='开始找人';start()}
    else if(screen==='home')drawHome(0);
  }
  click('volume',()=>{muted=!muted;put('mute',muted?1:0);soundUI();if(!muted)sfx.play('hit',1)});
  click('start',start);click('again',start);click('help',()=>$('rules').showModal());
  click('understood',()=>{$('rules').close();start()});
  click('hold',pause);click('resume',resume);click('exit',()=>{$('break').close();home()});
  click('poster',share);click('invite',invite);click('back',home);
  document.querySelectorAll('.dismiss').forEach(b=>b.onclick=()=>b.closest('dialog').close());
  $('break').addEventListener('cancel',e=>{e.preventDefault();resume()});
  addEventListener('keydown',e=>{
    if(e.repeat||document.querySelector('dialog[open]'))return;
    if(e.key==='Escape'&&screen==='play')pause();
    if(e.code==='Space'&&screen==='play'){e.preventDefault();pause()}
    if((e.code==='Space'||e.key==='Enter')&&!e.target.closest('button,a')&&(screen==='home'||screen==='finish')){
      e.preventDefault();sfx.unlock();start();
    }
  });
  field.addEventListener('pointerdown',onPress);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  addEventListener('pagehide',pause);
  addEventListener('resize',()=>{resize();kickoff()});
  faces.addEventListener('load',preview);
  faces.addEventListener('error',()=>{startPending=false;toast('人群走散了，请刷新页面')});
  soundUI();home();preview();
})();
