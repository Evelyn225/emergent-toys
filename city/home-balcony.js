// French doors connect the room's metre coordinates to a balcony in the actual city, on its east facade.
// Outdoors uses roof mode: the normal world renderer, weather, actors, sound and falling physics all apply.
// only a home of your own has its balcony out there: a friend's, and the one on the floor that isn't there, stay in the room
const homeBalconyOutside = () => !dream && room?.kind === 'bellehome' && owned.homes.includes(homeRecord());
const homeBalconyActive = () => mode === 'roof' && room?.kind === 'bellehome' && !!room.balconyWorld;
function enterHomeBalcony() {
  const home = homeRecord(), b = homeBalconyBounds(home);
  if (!b) return false;
  room.balconyWorld = b;
  px = b.x0 + Math.max(1e-4, (px - HOME_FRENCH_DOOR.wall) / 10); // (the very same spot, but never quite in the wall's line)
  py = b.y + (py - 10) / 10;
  mode = 'roof'; roofH = b.z; roofLot = new Set();
  body.mx = (body.mx || 0) / 10; body.my = (body.my || 0) / 10;
  viewLight(); notePoliceRoofEntry(px,py,room.ret); // (the light's worked out before you move: not a frame late)
  return true;
}
const atHomeBalconyDoor = () => homeBalconyActive() && px < room.balconyWorld.x0 + .2 && Math.abs(py - room.balconyWorld.doorY) < .17;
function homeBalconySeat(){
  const b=room.balconyWorld;let best=null,distance=.11;
  for(const s of room.props){
    if(!s.homeBalconyFurniture||!s.seat)continue;
    const x=b.x0+(s.x-19)/10,y=b.y+(s.y-10)/10,d=Math.hypot(x-px,y-py);
    if(d<distance){distance=d;best={x,y,fx:s.fx,fy:s.fy,h:s.h};}
  }
  return best;
}
// walked: over the threshold, to exactly where you are. (E from further off puts you just inside)
function leaveHomeBalcony(walked) {
  if (!homeBalconyActive()) return false;
  const b = room.balconyWorld;
  px = walked ? Math.min(HOME_FRENCH_DOOR.wall - 1e-3, HOME_FRENCH_DOOR.wall + (px - b.x0) * 10) : 18.7; py = clamp(10 + (py - b.y) * 10,11.25,13.75);
  mode = 'room'; roofH = 0; roofLot = null; viewLight();
  body.mx = (body.mx || 0) * 10; body.my = (body.my || 0) * 10;
  return true;
}
function stepHomeBalcony(moveX = 0) {
  if (dream) return; // (the balcony's locked)
  if (mode === 'room' && homeBalconyOutside() && px >= HOME_FRENCH_DOOR.wall && py >= 3 && py < 17) enterHomeBalcony();
  else if (moveX < 0 && homeBalconyActive() && px < room.balconyWorld.x0 + 1e-4) leaveHomeBalcony(true);
}
function homeBalconyFree(x, y) {
  const b = room.balconyWorld;
  if (x < b.x0 + .015) return x > b.x0 - .08 && Math.abs(y - b.doorY) < .125; // (the wall, but for the doorway, which you walk through)
  if (body.z < 1.1 && (x > b.x1 - .035 || y < b.y0 + .035 || y > b.y1 - .035)) return false;
  const rx = 19 + (x - b.x0) * 10, ry = 10 + (y - b.y) * 10;
  if (room.props.some(o => o.box && !o.walk && (o.box.x >= 20 || o.homeFrenchDoorSolid) && o.box.z0 < 1.2 && (!(o.homeBalconyRail||o.homeFrenchDoorSolid)||body.z<o.box.z1) && inBox(o.box,rx,ry,.2))) return false;
  return roofHeightAt(x,y) <= roofH + ROOF_STEP + body.z / 10;
}
function homeBalconyDoorFacade(i, z, side, mx, my, wc, L, sh) {
  const home = homeAt(sh), b = homeBalconyBounds(home);
  const p=HOME_FRENCH_DOOR;
  if (!b || side || mx + 1 !== b.x0 || rel(px - mx) < 0 || Math.abs(rel(wc - b.doorY)) > (p.end-p.start)/20 || z < b.z || z > b.z + p.top/10) return false;
  // The leaves stand open in real geometry. This inexpensive room recess
  // replaces the old painted CLOSED doors; the interior keeps its live view.
  BG[i] = C(BRICK,.4 + day*.35);set(i,' ',0);
  return true;
}
const homeBalconyModels = new WeakMap();
function drawHomeBalconies() {
  for (const home of owned.homes) {
    const b = homeBalconyBounds(home);
    if (!b || Math.hypot(rel(b.x0 - px),rel(b.y - py)) > vis + 3) continue;
    const vx = rel(b.x0 + .3 - px), vy = rel(b.y - py);
    const far = dx * vx + dy * vy + Math.abs(dx) * .31 + Math.abs(dy) * .71;
    const edge = Math.abs(-dy * vx + dx * vy) - Math.abs(dy) * .31 - Math.abs(dx) * .71;
    if (far < .02 || edge > far * tf) continue;
    let model = homeBalconyModels.get(home);
    if (!model) {
      model = makeRoom('bellehome',{ cell: [home.cell % N,Math.floor(home.cell / N)] }).props.filter(o => {
        if(o.homeFrenchDoor)return true;
        if(o.homeBalconyFurniture)return true;
        if(o.homeFrenchDoorSolid||o.homeFrenchDoorSurround)return false;
        if(o.homeBalconyRail)return true;
        const p = o.box || o;
        return p.x >= 20 && p.y >= 3 && p.y < 17;
      });
      homeBalconyModels.set(home,model);
    }
    drawHomeBalconyDeck(home,b);
    for (const o of model) {
      const p = o.box || o, x = b.x0 + (p.x - 19) / 10, y = b.y + (p.y - 10) / 10;
      if(o.homeBalconyRail){o.drawScaled(rel(x-px),rel(y-py),.1,b.z);continue;}
      if(o.homeFrenchDoor){o.drawScaled(rel(x-px),rel(y-py),.1,b.z);continue;}
      if(o.homeBalconyFurniture){o.drawScaled(rel(x-px),rel(y-py),.1,b.z);continue;}
      if(o.homePlant){o.drawScaled(rel(x-px),rel(y-py),.1,b.z);continue;}
      const shade = o.shade || o.far; // (a model drawn in metres has a plain stand-in for out here, or isn't drawn)
      if (o.box && shade) {
        const q = o.box;
        drawBox(boxAt(rel(x - px),rel(y - py),q.c,q.s,q.hl / 10,q.hw / 10,b.z + q.z0 / 10,b.z + q.z1 / 10),(i,t,L) => {
          HIT.u *= 10; HIT.v *= 10; HIT.w = (HIT.w - b.z) * 10;
          return shade(i,t * 10,L);
        });
      } else if (o.art) drawArt(rel(x - px),rel(y - py),b.z + (o.z || 0) / 10,o.w / 10,o.h / 10,typeof o.art === 'function' ? o.art() : o.art,o.col);
    }
  }
}
