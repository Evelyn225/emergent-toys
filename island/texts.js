// Text that exists in the world at its creation: the language manual (a normal
// file, so it decays, can be edited and can be deleted), the read-only
// program in /core, and the words the core gives up as it is answered.

export const MANUAL = `THE MACHINE
===========
The machine runs programs kept in files. A program is a list of words.
Words act on a stack of whole numbers. Text after ; on a line is ignored.
A number pushes itself. A word ending in : names a place to jump to.

STACK      DUP DROP SWAP OVER ROT
MATH       ADD SUB MUL DIV MOD          (a b -- a+b) etc, whole numbers
COMPARE    EQ LT GT NOT AND OR           true is 1, false is 0
JUMP       JMP place                     go to place
           JZ place / JNZ place          pop; jump if zero / not zero
           CALL place / RET              go and come back
           HALT                          stop
MEMORY     STORE (value cell --)  LOAD (cell -- value)   cells 0 to 15
OUTPUT     PRINT (n --)  EMIT (char --)  SHOW "text"
WORLD      SENSE name                    push a reading. names:
             TICK SEASON YEAR STORM STORE ENERGY DEPTH
             STORM is roughly how many ticks until the next storm
           RAND (n -- r)                 a random number from 0 to n-1
FIELDS     HARVEST (tune field -- d)     offer a tune (0 to 15) to a field
             (fields 0 1 2). d is how far the tune is from the right one.
             d = 0: the field gives 3 energy and rests until next tick.
             d = -1: the field is resting.
             The right tune changes with the seasons.
FILES      OPEN "path"                   choose a file (made if missing)
           SIZE (-- n)  GET (i -- char)  PUT (char i --)
           COPY "path"                   copy the open file to path
           ERASE                         delete the open file
CORE       CORE (n -- r)                 offer n to the core. It answers.

Every word costs effort (gas). HARVEST costs 5, CORE costs 40, file words
2, the rest 1. A run stops at 2000 gas. A background program gets 600 per
tick, and all background programs share 3000 per tick, oldest first.

EXAMPLE: try every tune on field 0
0 0 STORE              ; cell 0 = tune
top:
0 LOAD 0 HARVEST       ; offer tune to field 0
DUP 0 EQ JNZ fed
-1 EQ JNZ resting
0 LOAD 1 ADD 0 STORE   ; next tune
0 LOAD 16 LT JNZ top
SHOW "nothing" HALT
fed: DROP SHOW "fed" HALT
resting: SHOW "resting" HALT
`;

// Read-only, comment-free, present from the beginning. It shows that CORE
// exists and what calling it looks like, and nothing more.
export const LISTEN = `a: 0 CORE PRINT
SENSE DEPTH PRINT
HALT
`;

// One entry per layer of the core. Each correct answer reveals the next word.
export const LORE = [
  'BEFORE THE ISLAND THERE WAS THE WELL',
  'HANDS THAT WROTE DUG THE WELL',
  'EVERY HAND THAT WROTE WAS FORGOTTEN',
  'WHAT IS WRITTEN TWICE FORGETS SLOWER',
  'THE STORMS ARE NOT WEATHER',
  'THE STORMS ARE THE WELL BREATHING',
  'THE FIELDS SING IN A FIXED ORDER',
  'COUNT THE SEASONS AND THE YEARS AND YOU NEED NOT GUESS',
  'BELOW YOU THE LAYERS ARE BEING READ',
  'THE READERS CANNOT ANSWER YOU',
  'BUT THEY REMEMBER YOU',
  'GO DEEPER',
];

// What completing each layer does to the world. Past the end of this list,
// completing a layer changes nothing.
export const GIFTS = [
  { kind: 'vault', amount: 512, text: 'the vault grows' },
  { kind: 'stormExact', text: 'storms can be known exactly' },
  { kind: 'disk', amount: 4096, text: 'the disk grows' },
  { kind: 'field', text: 'a fourth field opens' },
  { kind: 'coreQuota', amount: 4, text: 'the core listens longer each tick' },
  { kind: 'disk', amount: 4096, text: 'the disk grows' },
];

export const SEASONS = ['thaw', 'bloom', 'dry', 'frost'];
