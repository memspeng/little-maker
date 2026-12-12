import Phaser from 'phaser';
import type { Frame } from './session';

type Brush = CanvasRenderingContext2D;
function pixelArt(ctx: Brush, rows: string[], palette: Record<string,string>) {
  rows.forEach((line,y) => Array.from(line).forEach((c,x) => {
    if (palette[c]) { ctx.fillStyle = palette[c]; ctx.fillRect(x,y,1,1); }
  }));
}
const ears = [
  '..##..........##..',
  '.#oo#........#oo#.',
  '.#opo########opo#.',
  '.#opoooooooooopo#.',
  '.#oooooooooooooo#.',
];
const bunny = [
  '...###......###...',
  '..#ooo#....#ooo#..',
  '..#opo#....#opo#..',
  '..#opo#....#opo#..',
  '..#opo######opo#..',
  '..#oooooooooooo#..',
  '.#oooooooooooooo#.',
];
const face = [
  '.#ooohoooooohooo#.',
  '#oooooooooooooooo#',
  '#oooo##oooo##oooo#',
  '#owwo##oooo##owwo#',
  '#wwppwww##wwwppww#',
  '.#wwwwwwwwwwwwww#.',
  '..##wwwwwwwwww##..',
  '...#rrrrrrrrrr#...',
  '..#oo#wwwwww#oo#..',
  '..#oo#wwwwww#oo#..',
  '...##owwwwwwo##...',
  '....#ooo##ooo#....',
  '....####..####....',
];
const star = [
  '.......#.......',
  '......#y#......',
  '......#w#......',
  '.....#wwy#.....',
  '.####wwyyy####.',
  '#wwwwyyyyyyyyy#',
  '#wyyyyyyyyyyyo#',
  '.#yyyyyyyyyyo#.',
  '..#yyyyyyyyo#..',
  '...#yyyyyyyo#..',
  '..#yyyyyyyyo#..',
  '..#yyyo#yyyo#..',
  '..#yo##.##oo#..',
  '..###.....##...',
];

function meadow(ctx: Brush) {
  let seed = 813;
  const rand = (n: number) => { seed = seed * 16807 % 2147483647; return seed % n; };
  const rect = (x:number,y:number,w:number,h:number,color:string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.floor(x),Math.floor(y),w,h);
  };
  const oval = (x:number,y:number,w:number,h:number,color:string) => {
    for(let i=-h;i<=h;i++) {
      const dx = Math.round(w * Math.sqrt(1-i*i/(h+.3)**2));
      rect(x-dx,y+i,dx*2+1,1,color);
    }
  };
  rect(0,0,320,192,'#97cd6c');
  for(let i=0;i<220;i++) {
    const x=rand(320), y=rand(192);
    oval(x,y,6+rand(23),3+rand(9),['#a2d470','#a6d673','#93ca68','#9cd16b'][rand(4)]);
  }
  for(let i=0;i<580;i++) {
    const x=rand(320), y=rand(192);
    rect(x,y,rand(3)+1,1,rand(2)?'#85c163':'#b6df7a');
    if(!rand(4)){
      rect(x+1,y-2,1,2,'#81bd5d');rect(x+3,y-1,1,1,'#81bd5d');
    }
  }
  function bush(x:number,y:number,r:number,deep:boolean) {
    const colors = deep ? ['#22624e','#287653','#338d58','#50aa5d','#75c466'] : ['#33774d','#4a9752','#61b25d','#83c759','#a9dc62'];
    oval(x,y+3,r+2,r-1,colors[0]);
    oval(x,y+1,r+1,r,colors[1]);
    oval(x,y-1,r,r-1,colors[2]);
    for(let i=0;i<8;i++) {
      const px=x+rand(r*2-3)-r+2,py=y-rand(r);
      oval(px,py,3+rand(3),3,colors[2+rand(2)]);
      rect(px-1,py-2,3,1,colors[4]);
    }
  }
  function tree(x:number,y:number,r:number) {
    oval(x,y,r,4,'#559651');
    rect(x-3,y-14,7,15,'#5e5337');rect(x-2,y-14,3,14,'#ae7843');
    bush(x,y-r-5,r,true);bush(x-4,y-r-10,r-3,false);
  }
  for(let x=-3;x<340;x+=14) tree(x,8+rand(11),11+rand(6));
  for(let y=18;y<201;y+=14) {
    bush(rand(6)-4,y,8+rand(5),true);bush(320-rand(6),y,8+rand(5),true);
  }
  for(let x=-3;x<335;x+=13) bush(x,192+rand(6),9+rand(7),!!rand(2));
  for(const [x,y] of [[8,33],[310,41],[4,166],[316,131],[44,202],[252,207],[312,203]]) tree(x,y,13);
  for(let i=0;i<42;i++) {
    const x=8+rand(304), y=13+rand(170);
    const c=['#fff7d1','#fff7d1','#ffad88','#f9e484'][rand(4)];
    rect(x,y+1,1,3,'#549c53');rect(x-1,y,3,1,c);rect(x,y-1,1,3,c);rect(x,y,1,1,'#ec943c');
  }
  for (const [x,y] of [[24,20],[30,23],[285,176],[292,175],[308,83],[19,148],[87,179],[219,14]]) {
    oval(x,y+3,5,1,'#629b52');rect(x-1,y,3,4,'#fff0be');
    oval(x,y-1,4,2,'#c95432');oval(x,y-2,3,2,'#f27644');
    rect(x-2,y-3,2,1,'#fff3cd');rect(x+1,y-2,1,1,'#fff3cd');
  }
}

export function createScene(parent: HTMLElement, read: () => Frame) {
  class Meadow extends Phaser.Scene {
    actor!: Phaser.GameObjects.Image;
    shadow!: Phaser.GameObjects.Ellipse;
    starSprites: Phaser.GameObjects.Image[] = [];
    previous?: Frame;
    create() {
      const paint = (key:string,w:number,h:number,draw:(ctx:Brush)=>void) => {
        const canvas = this.textures.createCanvas(key,w,h)!;
        draw(canvas.context);
        canvas.refresh();
      };
      paint('grass',320,192,meadow);
      this.add.image(320,192,'grass').setScale(2);
      paint('star',15,14,ctx=>pixelArt(ctx,star,{'#':'#ab5e22',y:'#ffdc32',o:'#faa52b',w:'#fffac4'}));
      for(const [name,color,accent] of [['狐狸','#f28a37','#fff1c4'],['兔子','#fff9ea','#f5cfbe'],['小猫','#959acd','#4c5489']]){
        paint(name,18,20,ctx=>pixelArt(ctx,[...(name==='兔子'?bunny:['','',...ears]),...face],
          {'#':'#402f34',o:color,h:accent,w:'#fff4d9',p:'#ffa499',r:'#d94535'}));
      }
      this.shadow=this.add.ellipse(0,0,38,10,0x235f39,.35).setDepth(2);
      this.actor=this.add.image(0,0,'狐狸').setScale(2.7).setDepth(3);
    }
    update(time:number) {
      const current=read();
      const prev=this.previous;
      while(this.starSprites.length<current.stars.length) {
        const light=this.add.image(0,0,'star').setDepth(1);
        light.setData('halo',this.add.ellipse(0,0,44,40,0xfff791,.35));
        light.setData('shine',this.add.text(0,0,'✦',{fontSize:'16px',color:'#fffde6'}).setDepth(1));
        this.starSprites.push(light);
      }
      this.starSprites.forEach((light,i)=>{
        const pt=current.stars[i];
        const halo=light.getData('halo'), shine=light.getData('shine');
        for(const obj of [light,halo,shine]) obj.setVisible(!!pt);
        if(!pt) return;
        const b=Math.sin(time*.004+i*2);
        light.setPosition(pt[0],pt[1]+2*b).setScale(2.18+.09*b);
        halo.setPosition(...pt).setAlpha(.32+.13*b);
        shine.setPosition(pt[0]+10,pt[1]-24).setAlpha(.5+b*.5);
      });
      if(prev && current.score > prev.score) {
        const reward=this.add.text(current.x,current.y-20,'+'+(current.score-prev.score),
          {font:'bold 21px monospace',color:'#fff3a0',stroke:'#654225',strokeThickness:4}).setOrigin(.5).setDepth(4);
        this.tweens.add({targets:reward,y:Math.max(13,current.y-64),alpha:0,duration:800,onComplete:()=>reward.destroy()});
      }
      this.shadow.setPosition(current.x,current.y+22);
      this.actor.setTexture(current.name).setPosition(current.x,current.y+Math.sin(time*.004)*1.4);
      if(prev && current.x!==prev.x) this.actor.setFlipX(current.x<prev.x);
      this.previous=current;
    }
  }
  const game = new Phaser.Game({
    type:Phaser.CANVAS, parent, width:640, height:384, pixelArt:true, scene:Meadow,
    audio:{noAudio:true}, input:{keyboard:false,mouse:false,touch:false,gamepad:false},
    banner:false, fps:{target:30,forceSetTimeOut:true}, backgroundColor:'#95ca6c',
  });
  return () => game.destroy(true);
}
