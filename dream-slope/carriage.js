// What the train is painted with, and who is on it. None of them are there: the inside of a coach, and everybody in it, is worked out for each
// pane of its windows from which way you are looking through it. In metro.js a colour's last number below nothing is one of these:
// -1 glass, with the inside of the coach behind it; -1.3 the same in the one in front; -1.6 its windscreen, with the driver; -3 brushed steel; -4 chrome
export const INSIDE = /* glsl */`
varying vec3 vE;
vec4 h4(vec2 p) { return fract(sin(vec4(dot(p, vec2(12.98, 78.23)), dot(p, vec2(39.35, 11.14)), dot(p, vec2(73.16, 52.24)), dot(p, vec2(27.17, 91.75)))) * 43758.55); }
vec3 env(vec3 R) { vec3 e = skyTex(R); return mix(e, uSnowCol * (uSunCol * .45 + uSkyCol * .6), smoothstep(.04, -.22, R.y)) * mix(.45, 1., smoothstep(.01, .24, abs(R.y + .04))); } // the sky, the snow below it, and a dark line of mountains between
float rod(vec3 p, vec3 a, vec3 b, float r) { p -= a; b -= a; return length(p - b * clamp(dot(p, b) / dot(b, b), 0., 1.)) - r; }
float slab(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
float egg(vec3 p, vec3 r) { float k = length(p / r); return k * (k - 1.) / max(length(p / (r * r)), 1e-4); }
float melt(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
const float WX = 1.30, WF = 1.20, WC = 3.02; // the room: half its width, its floor and its ceiling
vec4 gWho; vec3 gAt; float gPart, gOpen = 1.; // whoever it is that this ray has come to: what they are like, where on their head, and which part of them
void part(inout float m, float d, float k) { if (d < m) { m = d; gPart = k; } }
// a head. x is the way it is facing. Parts: 1 skin, 2 hair, 3 a hat, 4 something bright
float head(vec3 p, vec4 w, float m) {
  float face = egg(p, vec3(.090, .118, .078)); face = melt(face, egg(p - vec3(.030, -.060, 0.), vec3(.058, .058, .050)), .03); face = melt(face, length(p - vec3(.096, -.014, 0.)) - .008, .022); face = min(face, egg(vec3(p.x + .004, p.y + .004, abs(p.z) - .078), vec3(.016, .026, .010)));
  if (face < m) { m = face; gPart = 1.; gAt = p; }
  float cut = .020 + .030 * w.y + .018 * sin(p.z * 55. + w.x * 30.), h = egg(p - vec3(-.010, .014, 0.), vec3(.108, .128, .098)), open = max(-(p.x - .020 + .10 * max(p.y - .02, 0.)), p.y - cut); h = max(h, -open); // all round the back, and down to a fringe
  if (w.x > .38) { float fall = slab(p - vec3(-.055 - .10 * max(-p.y - .15, 0.), -.115, 0.), vec3(.045, .15, .088 + .02 * sin(p.y * 30.)), .04); h = melt(h, fall, .03); } else if (w.x > .24) { h = min(h, length(p - vec3(-.050, .145, 0.)) - .050); } else if (w.x > .12) { vec3 q = vec3(p.x + .035, p.y, abs(p.z)); h = melt(h, rod(q, vec3(0., .035, .100), vec3(-.01, -.16, .135), .030), .02); }
  if (h < m) { m = h; gPart = 2.; gAt = p; }
  if (w.z < .24) { float hat = max(egg(p - vec3(-.012, .030, 0.), vec3(.120, .128, .110)), .035 - p.y); hat = min(hat, max(egg(p - vec3(-.010, .050, 0.), vec3(.130, .060, .120)), abs(p.y - .052) - .022)); hat = min(hat, length(p - vec3(-.015, .172, 0.)) - .034); part(m, hat, 3.); } // wool, turned up, with a bobble
  else if (w.z < .42) { float r = abs(length(p.yz * vec2(.90, 1.)) - .112); float band = max(length(vec2(r, p.x + .01)) - .012, -p.y - .01); band = min(band, slab(vec3(p.x + .005, p.y + .006, abs(p.z) - .100), vec3(.040, .045, .020), .018)); part(m, band, 4.); } // headphones
  return m;
}
// somebody sitting down. p.x: out from the wall behind them; y: up from the floor; z: across. Parts: 5 coat, 6 legs, 7 shoes, 8 hands, 9 a telephone, 10 a scarf, 11 a bag
float sitter(vec3 p, vec4 w, float m, out vec3 h) {
  float box = slab(p - vec3(.40, .66, 0.), vec3(.41, .68, .24), .05); h = vec3(9.); if (box > .14) return min(m, box);
  float z = abs(p.z), nap = step(w.w, .22), phone = step(.52, w.w), breathe = sin(uTime * 1.1 + w.x * 40.) * .004;
  float body = egg(p - vec3(.215 + .02 * nap, .70, 0.), vec3(.125 + breathe, .24, .170)); body = melt(body, rod(vec3(p.x, p.y, z), vec3(.20, .855, 0.), vec3(.20, .845, .130), .068), .07); body = melt(body, rod(vec3(p.x, p.y, z), vec3(.20, .84, .155), vec3(.25, .60, .195), .050), .03); vec3 hand = mix(vec3(.42, .575, .055), vec3(.43, .74, .045), phone); body = melt(body, rod(vec3(p.x, p.y, z), vec3(.25, .60, .195), hand, .042), .03); part(m, body, 5.);
  part(m, rod(vec3(p.x, p.y, z), vec3(.20, .51, .085), vec3(.60, .50, .090), .075), 6.); part(m, rod(vec3(p.x, p.y, z), vec3(.60, .49, .090), vec3(.57, .10, .090), .056), 6.); part(m, slab(vec3(p.x - .625, p.y - .05, z - .09), vec3(.13, .05, .048), .035), 7.);
  part(m, length(vec3(p.x, p.y, z) - hand - vec3(.025, .012, 0.)) - .036, 8.); if (phone > .5) { vec3 t = p - vec3(.475, .785, 0.); float c = .82, s = .57; t.xy = vec2(c * t.x + s * t.y, -s * t.x + c * t.y); part(m, slab(t, vec3(.007, .070, .036), .006), 9.); }
  part(m, rod(p, vec3(.205, .88, 0.), vec3(.225, .98, 0.), .046), 1.); if (w.y > .62) part(m, length(vec2(length((p - vec3(.215, .925, 0.)).xz * vec2(1., .92)) - .070, p.y - .925 + .25 * (p.x - .215))) - .036, 10.);
  if (w.z > .74 && phone < .5) part(m, slab(p - vec3(.37, .64, 0.), vec3(.085, .125, .150), .045), 11.);
  h = p - vec3(.245, 1.085, 0.); float a = nap > .5 ? .38 * sign(w.z - .5) + .03 * sin(uTime * .9 + w.y * 30.) : .05 * sin(uTime * .33 + w.y * 50.), b = nap > .5 ? .30 : phone * .34; h.yz = mat2(cos(a), sin(a), -sin(a), cos(a)) * (h.yz + vec2(.10, 0.)) - vec2(.10, 0.); h.xy = mat2(cos(b), sin(b), -sin(b), cos(b)) * (h.xy + vec2(0., .08)) - vec2(0., .08); return m;
}
// and somebody standing up, with a hand through one of the loops
float stander(vec3 p, vec4 w, float m, out vec3 h) {
  float box = slab(p - vec3(0., .84, 0.), vec3(.26, .86, .27), .05); h = vec3(9.); if (box > .14) return min(m, box);
  float z = abs(p.z), sway = .012 * sin(uTime * 1.3 + w.x * 20.); p.x -= sway * p.y;
  float body = egg(p - vec3(0., 1.06, 0.), vec3(.115, .29, .165)); body = melt(body, rod(vec3(p.x, p.y, z), vec3(-.005, 1.235, 0.), vec3(-.005, 1.225, .125), .066), .07); body = melt(body, rod(p, vec3(0., 1.22, .15), vec3(.06, 1.36, .205), .046), .03); body = melt(body, rod(p, vec3(.06, 1.36, .205), vec3(.03, 1.50, .17), .038), .03); body = melt(body, rod(p, vec3(0., 1.22, -.15), vec3(-.01, .96, -.205), .048), .03); body = melt(body, rod(p, vec3(-.01, .96, -.205), vec3(.06, .78, -.185), .040), .03); part(m, body, 5.);
  part(m, rod(vec3(p.x, p.y, z), vec3(0., .78, .080), vec3(.01, .10, .085), .070), 6.); part(m, slab(vec3(p.x - .035, p.y - .05, z - .085), vec3(.13, .05, .050), .035), 7.); part(m, length(p - vec3(.03, 1.53, .165)) - .038, 8.); part(m, length(p - vec3(.07, .75, -.185)) - .038, 8.);
  part(m, rod(p, vec3(0., 1.27, 0.), vec3(.015, 1.37, 0.), .045), 1.); if (w.y > .55) part(m, length(vec2(length((p - vec3(.01, 1.315, 0.)).xz * vec2(1., .92)) - .070, p.y - 1.315 + .25 * p.x)) - .036, 10.); if (w.z > .5) part(m, slab(p - vec3(-.175, 1.06, 0.), vec3(.070, .19, .135), .05), 11.);
  h = p - vec3(.035, 1.475, 0.); return m;
}
float bench(float z, out float n) { float a = abs(z), c = a < 1.64 ? 0. : a < 4.9 ? 3.275 : 6.02; n = c > 6. ? .44 : .92; return z - sign(z) * c; } // the long seats are along the walls, between one door and the next
// how far it is to anything in there. Parts: 20 a seat, 21 its end, 22 a bar, 23 a loop to hold, 12 the cap on the driver and 24 what they drive it with.
// Everybody is the same few lines, gone through once, and so is this: a graphics card's own compiler writes them out again for every place they are asked for
float things(vec3 p, int which, bool all) {
  bool cab = which == 2; float m = 9., y = p.y - WF, sd = p.x > 0. ? 1. : -1., a = WX - abs(p.x), n, z = bench(p.z, n), k = clamp(floor(z / .46), n > .9 ? -2. : -1., n > .9 ? 1. : 0.); gPart = 0.;
  vec4 w = cab ? vec4(.9, .3, .9, .4) : h4(vec2(p.z - z + k * .37 + float(which) * 7.7, sd * 3.1)), v = w; vec3 o = cab ? vec3(-(p.z + 5.30), y - .12, p.x + .52) : vec3(a - .03, y, (z - (k + .5) * .46) * sd), h = vec3(9.), g = h;
  part(m, cab ? slab(o - vec3(.02, .55, 0.), vec3(.07, .50, .26), .06) : slab(vec3(a - .035, y - .64, z), vec3(.05, .17, n), .04), 20.); part(m, cab ? slab(o - vec3(.24, .36, 0.), vec3(.25, .06, .24), .05) : slab(vec3(a - .24, y - .40, z), vec3(.24, .055, n), .045), 20.);
  if (cab || fract(w.x * 7.3) < .66) { float was = m; m = sitter(o, w, m, h); if (m < was) gWho = w; }
  if (cab) { vec3 q = h; part(m, min(max(egg(q - vec3(-.005, .060, 0.), vec3(.130, .085, .125)), .045 - q.y), slab(q - vec3(.115, .050, 0.), vec3(.055, .007, .075), .006)), 12.); part(m, slab(vec3(p.x, y - .36, p.z + 6.10), vec3(1.2, .36, .16), .08), 24.); }
  else if (all) {
    part(m, rod(vec3(a, y, abs(z)), vec3(.50, .42, n + .02), vec3(.50, 1.80, n + .02), .018), 22.); part(m, length(vec2(a - .62, y - 1.66)) - .016, 22.);
    float f = p.z * 2.1739 + .5, i = floor(f), sw = .07 * sin(uTime * 1.9 + i * 1.3); vec3 q = vec3(a - .62 - sw * (1.66 - y), y - 1.66, (fract(f) - .5) * .46); part(m, slab(q - vec3(0., -.09, 0.), vec3(.004, .09, .016), .004), 23.); q.y += .225; part(m, length(vec2(length(q.yz) - .050, q.x)) - .010, 23.);
    float d = abs(p.z) < 3.27 ? 1.65 : 4.9; v = h4(vec2(sign(p.z) * d + float(which) * 3.3, sd * 9.7)); if (fract(v.y * 9.1) < .62) { o = vec3(p.x - sd * .42, y, p.z - sign(p.z) * d - (v.x - .5) * .4); float t = v.z * 6.28, was = m; o.xz = mat2(cos(t), sin(t), -sin(t), cos(t)) * o.xz; m = stander(o, v, m, g); if (m < was) gWho = v; }
  }
  if (dot(g, g) < dot(h, h)) { h = g; w = v; } if (h.y < 8.) { float was = m; m = head(h, w, m); if (m < was) gWho = w; }
  return m;
}
vec3 clothes(float u) { return u < .14 ? vec3(.86, .22, .42) : u < .27 ? vec3(.93, .90, .84) : u < .40 ? vec3(.30, .42, .74) : u < .52 ? vec3(.10, .10, .13) : u < .62 ? vec3(.93, .66, .16) : u < .72 ? vec3(.52, .36, .78) : u < .82 ? vec3(.28, .58, .44) : u < .91 ? vec3(.62, .40, .26) : vec3(.58, .80, .92); }
// what you see from o going d. D: the same way, out in the world. which: 0 a coach, 1 the one in front, 2 the cab of it. far: how far off you are
vec3 cabin(vec3 o, vec3 d, vec3 D, int which, float far) {
  bool cab = which == 2; o.z -= which > 0 ? .30 : 0.; d += vec3(1e-4, 1.3e-4, 1.1e-4); float z0 = cab ? -7.2 : which == 1 ? -5.50 : -6.44, z1 = cab ? -4.98 : 6.44; o = clamp(o, vec3(-WX, WF + .01, z0 + .01), vec3(WX, WC - .01, z1 - .01));
  vec3 e = (mix(vec3(-WX, WF, z0), vec3(WX, WC, z1), step(0., d)) - o) / d; float t = min(e.x, min(e.y, e.z)), lamp = mix(.86, 1.10, uNight); vec3 q = o + d * t, c, day = uSkyCol * .55 * (1. - uNight) * gOpen; float n, z = bench(q.z, n);
  if (t == e.y) { float a = abs(abs(q.x) - .55); if (d.y > 0.) { c = vec3(.50, .51, .54); c *= 1. - .35 * step(abs(q.x), .13) * step(.5, fract(q.z * 7.)) * step(abs(fract(q.z * .305 + .5) - .5), .25); c = mix(c, vec3(1., .95, .86) * 2.4, smoothstep(.10, .075, a) * step(.05, fract(q.z / 1.64 + .5))); if (cab) c = vec3(.08, .08, .10); }
    else { float s = texture(uNoise, q.xz * .9).r; c = mix(vec3(.20, .21, .25), vec3(.30, .31, .36), step(.62, s)) * (.55 + .45 * smoothstep(1.28, .5, abs(q.x))); c = mix(c, vec3(.80, .56, .06), step(abs(abs(q.x) - 1.20), .05) * step(n + .05, abs(z))); float m = q.x - d.x / d.y * (WC - WF); c += vec3(1., .95, .86) * .30 * smoothstep(.16, .03, abs(abs(m) - .55)); } } // lino with a shine on it
  else if (t == e.z) { c = vec3(.62, .62, .64) * .62; vec2 u = vec2(q.x, q.y - 2.10); if (abs(u.x) < .40) { c = vec3(.50, .51, .54) * .7; if (abs(u.x) < .25 && abs(u.y - .30) < .36) c = cab ? vec3(1., .9, .7) * .5 : vec3(.10, .10, .13); c *= 1. - .5 * step(.385, abs(u.x)); } if (cab) c = mix(c * .35, vec3(.9, .55, .2), step(.94, texture(uNoise, floor(q.xy * 26.) / 64.).g)); }
  else { float y = q.y; bool door = abs(z) > n + .03; c = door ? vec3(.58, .59, .62) * .62 : vec3(.74, .72, .68) * .62; vec2 u = door ? vec2(abs(abs(q.z) - (abs(q.z) < 3.27 ? 1.65 : 4.9)), y - 2.36) : vec2(z, y - 2.38); vec2 b = door ? abs(vec2(u.x - .345, u.y)) - vec2(.205, .33) : abs(u) - vec2(n > .9 ? .755 : .185, .375); float w = length(max(b, 0.)) + min(max(b.x, b.y), 0.);
    if (w < 0.) c = env(D) * .85 * gOpen / lamp; else { c *= 1. - .55 * smoothstep(.045, .02, w); if (door) c *= 1. - .7 * smoothstep(.016, .008, u.x); // and along the top of the wall, things to buy
      float P = (q.z + 20.) / .62; vec4 h = h4(vec2(floor(P), sign(q.x) * 5.)); vec2 f = vec2(fract(P), (y - 2.79) / .19); if (!door && f.y > 0. && f.y < 1. && f.x > .05 && f.x < .95) { vec3 k = .55 + .45 * cos(6.283 * (h.x + vec3(0., .33, .67))); c = mix(k, vec3(.96, .95, .92), step(.5, h.y) * step(f.x, .55)) * .8; c = mix(c, vec3(.98, .97, .94), smoothstep(.16, .13, length((f - vec2(.28, .5)) * vec2(1.6, .55))) * step(h.z, .6)); c *= 1. - .75 * step(.60, f.x) * step(f.x, .60 + .30 * fract(h.w * 5. + floor(f.y * 5.) * .37)) * step(.35, abs(fract(f.y * 5.) - .5) * -1. + .85); } }
    if (!door && y < 1.60) c *= .45; c *= .72 + .28 * smoothstep(WF, WC, y); }
  // then whatever is in the way
  float u = .01, k = 0., r = .0035 + .0004 * far; vec3 p, at, g = vec3(0.), s_; vec4 w; int N = far < 26. ? 44 : far < 60. ? 24 : 14, hit = -1; bool all = far < 60.; // the first N looks are for how far to go, and when that is known four more round about say which way it faces
  for (int i = 0; i < 48; i++) { s_ = vec3(hit == 0 || hit == 3 ? 1. : -1., hit > 1 ? 1. : -1., (hit & 1) == 1 ? 1. : -1.); float m = things(hit < 0 ? o + d * u : p + s_ * r, which, all); if (hit < 0) { if (m < .004 + .0006 * far) { p = o + d * u; w = gWho; at = gAt; k = gPart; hit = 0; } else { u += min(m * .92, .22); if (u > t || i >= N - 1) break; } } else { g += s_ * m; if (++hit > 3) break; } }
  if (hit >= 0) { vec3 nn = unit(g, -d); t = u;
    vec3 coat = clothes(fract(w.x * 5.7 + w.w * 3.1)), two = clothes(fract(w.y * 7.3 + w.z * 2.9)), skin = mix(vec3(.90, .66, .54), vec3(.34, .20, .14), smoothstep(.35, 1., fract(w.y * 13.))), hair = w.y < .30 ? vec3(.045, .035, .04) : w.y < .48 ? vec3(.26, .13, .07) : w.y < .60 ? vec3(.74, .54, .26) : w.y < .72 ? vec3(.88, .36, .58) : w.y < .80 ? vec3(.40, .62, .88) : w.y < .88 ? vec3(.62, .22, .10) : vec3(.10, .07, .07);
    float sheen = 0., y = p.y - WF; if (cab) { coat = vec3(.07, .09, .20); two = vec3(.85, .12, .22); }
    if (k < 1.5) { c = skin; if (k > .5 && at.x > .03 && at.y > -.09) { vec2 f = vec2(abs(at.z) - .031, at.y - .006); bool nap = w.w < .22 && !cab; float eye = nap ? smoothstep(.0045, .002, abs(f.y + .004 - f.x * f.x * 14.)) * step(abs(f.x), .016) : smoothstep(1.15, .85, length(f / vec2(.0115, .0165))); c = mix(c, mix(c, vec3(.95, .38, .42), .45), smoothstep(.026, .006, length(vec2(abs(at.z) - .046, at.y + .028)))); c = mix(c, vec3(.03, .02, .03), eye); if (!nap) c = mix(c, vec3(1.), smoothstep(.0050, .0030, length(f - vec2(.003, .007)))); c = mix(c, hair * .6, smoothstep(.0045, .002, abs(at.y - .038 + f.x * f.x * 9.)) * step(abs(f.x), .016)); c = mix(c, vec3(.62, .16, .20), smoothstep(.0045, .002, abs(at.y + .058 - at.z * at.z * 10.)) * step(abs(at.z), .018)); } }
    else if (k < 2.5) { c = hair * (.82 + .36 * smoothstep(.3, .7, fract((at.z + at.x * .3) * 42. + at.y * 6.))); sheen = .30; }
    else if (k < 3.5) c = mix(two, two * .7, step(.5, fract(atan(at.z, at.x) * 7.))); else if (k < 4.5) { c = mix(vec3(.92), two, .4); sheen = .4; }
    else if (k < 5.5) { float puff = step(.55, fract(w.z * 3.7)); c = coat; if (puff > .5) { float s = abs(fract(y * 11.) - .5); c *= .62 + .50 * smoothstep(.02, .28, .5 - s); sheen = .18; } else if (w.y < .4) c = mix(coat, vec3(.95), step(abs(y - (y > 1.0 ? 1.13 : .80)), .032)); if (cab) { c = mix(c, vec3(.95, .75, .25), step(length(vec2(fract(y * 9.) - .5, (p.x + .52) * 9.)), .18) * step(p.z, -5.4)); } }
    else if (k < 6.5) c = mix(vec3(.10, .13, .24), fract(w.z * 11.) < .4 ? vec3(.08, .08, .09) : vec3(.48, .42, .34), step(.45, fract(w.x * 9.))); else if (k < 7.5) c = mix(vec3(.90, .89, .87), vec3(.10, .08, .08), step(.55, fract(w.w * 7.)));
    else if (k < 8.5) c = skin; else if (k < 9.5) c = vec3(.10); else if (k < 10.5) c = mix(two, vec3(.95, .93, .90), step(.5, fract(y * 26.)) * .6); else if (k < 11.5) { c = mix(two, coat, .25); } else if (k < 12.5) { c = mix(vec3(.05, .06, .16), vec3(.90, .70, .22), smoothstep(.014, .008, abs(y - .12 - 1.145))); sheen = .3; }
    else if (k < 20.5) { c = vec3(.80, .10, .36); vec2 s = vec2(p.z + y, p.z - y) * 9.; if (!cab) { c = mix(c, vec3(1., .46, .10), step(.80, h4(floor(s)).x)); c = mix(c, vec3(.30, .06, .24), step(.84, h4(floor(s) + 7.).y)); } else c = vec3(.10, .10, .13); } // the sort of cloth that doesn't show what has been on it
    else if (k < 23.5) { c = k < 22.5 ? vec3(.80, .82, .86) : vec3(.96, .95, .90); sheen = k < 22.5 ? .9 : .25; } else { c = vec3(.07, .07, .085); vec2 g = vec2(p.x * 11., p.y * 11. + p.z * 11.); vec4 h = h4(floor(g)); c = mix(c, .5 + .5 * cos(6.283 * (h.y + vec3(0., .33, .67))), step(.62, h.x) * smoothstep(.34, .22, length(fract(g) - .5)) * step(0., nn.y) * 1.6); }
    vec3 up = unit(vec3(sign(p.x) * .55 - p.x, WC - p.y, 0.), vec3(0., 1., 0.)), rf = reflect(d, nn); float over = max(dot(nn, up), 0.), across = max(dot(nn, unit(vec3(-sign(p.x) * .55 - p.x, WC - p.y, 0.), vec3(0., 1., 0.))), 0.), low = mix(.42, 1., smoothstep(0., 1.15, y)); vec3 lit_ = (vec3(1., .95, .87) * (over * .58 + across * .30 + .30 + .10 * nn.y) * low + day * (.25 + .75 * abs(nn.x)) * .55); if (cab) lit_ = lit_ * .45 + day * (.4 + .8 * max(-nn.z, 0.)) + vec3(.25, .42, .5) * max(-nn.y, 0.) * .5;
    if (w.w > .52 && !cab && k < 8.5) lit_ += vec3(.45, .65, 1.) * .55 * smoothstep(.45, .10, length(vec3(WX - abs(p.x), y, 0.) - vec3(.49, .80, 0.))) * max(dot(nn, vec3(-sign(p.x), -.3, 0.)), 0.); // the light of the telephone
    c = c * lit_ + sheen * (vec3(1., .95, .88) * 1.3 * pow(max(dot(rf, up), 0.), 18.) + .22 * max(rf.y, 0.)); if (k > 8.5 && k < 9.5 && dot(nn, vec3(-sign(p.x), 0., 0.)) < .2) c = vec3(.45, .70, 1.) * 1.3;
  }
  return c * lamp * mix(1., .62, smoothstep(2., 10., t)); }
`;
// and then the outside of it
export const PAINT = /* glsl */`
  float code = vC.a; if (code < 0.) gl = .9; vec3 R = reflect(-V, N); float f5 = pow(1. - facing(N, V), 5.);
  if (code < -2.5 && code > -3.5) { float w = texture(uNoise, vec2(vO.z * .07, (vO.y + vO.x) * 9.)).r - .5; N = unit(N + vec3(0., w * .10, 0.), N); R = reflect(-V, N); }
  float in_ = 1.; // how much of the sky there is to be seen in the side of it: in a tunnel, next to none
#ifndef OUT
  if (uBore.z > 0.) { vec4 q; in_ -= bored(vP, .7, q); }
#endif
#ifndef NOHALL
  in_ *= 1. - .8 * uIn;
#endif
  bool pane = code < -.5 && code > -2.; gOpen = in_; vec3 c = pane ? vec3(0.) : lit(alb, N, V, vP, ao, gl, sh), sun = uSunCol * sh * in_;
  if (code > 0. && code <= 1.) c += env(R) * in_ * gl * gl * (.05 + .75 * f5);
  else if (code < -3.5) c = mix(c, alb * .18 * (uSkyCol + sun * max(dot(N, uSun), 0.)) + env(R) * mix(alb, vec3(1.), f5) * .88 + sun * pow(max(dot(R, uSun), 0.), 60.) * 1.2, in_);
  else if (code < -2.5) c = mix(c, alb * .30 * (mix(uBounce, uSkyCol, N.y * .5 + .5) + sun * max(dot(N, uSun), 0.) * .8) + env(unit(R + vec3(0., .10, 0.), R)) * alb * (.40 + .25 * texture(uNoise, vec2(vO.z * .05, vO.y * .8)).g) + sun * pow(max(dot(R, uSun), 0.), 14.) * .30, in_);
  else if (pane) c = cabin(vO, unit(vE, vec3(0., 0., 1.)), -V, code < -1.45 ? 2 : code < -1.15 ? 1 : 0, length(vE)) * alb + env(R) * in_ * (.05 + .85 * f5) + sun * pow(max(dot(R, uSun), 0.), 500.) * 4.;
`;
