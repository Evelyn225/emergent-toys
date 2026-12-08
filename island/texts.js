// Text that exists when the island is made: the manual for the machine's
// language (an ordinary file, so it is lost unless someone rewrites it), the
// read-only program in /core, and the sentences the core gives up one word at
// a time.

export const MANUAL = `THE MACHINE

The machine runs programs written in TIDE. A program is a list of words
that work on a stack of whole numbers. A number puts itself on the stack.
A word ending in a colon, like top:, marks a place to jump to. Anything
after a ; on a line is a comment.

STACK    DUP DROP SWAP OVER ROT
MATH     ADD SUB MUL DIV MOD        3 4 ADD leaves 7
COMPARE  EQ LT GT NOT AND OR        1 means true, 0 means false
JUMPS    JMP place                  go to place
         JZ place  JNZ place        take a number; jump if it is 0 / not 0
         CALL place  RET            go to place, then come back
         HALT                       stop
MEMORY   value cell STORE           16 cells, numbered 0 to 15
         cell LOAD
OUTPUT   PRINT                      print a number
         SHOW "text"                print text
SENSES   SENSE name                 TICK SEASON YEAR STORE ENERGY DEPTH
         n RAND                     a random number from 0 to n-1

FIELDS   tune field HARVEST
  There are three fields, 0 1 2. Each wants a tune from 0 to 15.
  HARVEST leaves how far your tune was from the right one.
  0 means right: the field gives 2 energy and rests until next tick.
  If someone owns the field, the energy goes to them.
  -1 means the field is already resting.
  The right tune changes every season, and every year.

CORE     n CORE
  Offer a number to the core. It answers how many of the number's
  8 lowest bits it agreed with, or 9 if it agreed with all of them.
  It stops answering (-1) after 6 offers in a tick.

WALL     x y colour PAINT
  Paint one square of the wall. x and y are 0 to 31; colour is 0 to 15
  (0 is blank).

Every word costs effort: HARVEST 5, CORE 40, PAINT 2, everything else 1.
A run stops after 2000. A program running by itself gets 600 a tick.

EXAMPLE: try every tune on field 0
0 0 STORE              ; cell 0 holds the tune
top:
0 LOAD 0 HARVEST       ; offer it to field 0
DUP 0 EQ JNZ fed
-1 EQ JNZ resting
0 LOAD 1 ADD 0 STORE   ; next tune
0 LOAD 16 LT JNZ top
SHOW "nothing" HALT
fed: DROP SHOW "fed" HALT
resting: SHOW "resting" HALT
`;

// Read-only and present from the start. It shows that the core exists and
// what offering to it looks like, and nothing more.
export const LISTEN = `0 CORE PRINT
SENSE DEPTH PRINT
`;

// One sentence per layer of the core. Each right answer reveals the next word.
export const LORE = [
  'BEFORE THE ISLAND THERE WAS A WELL',
  'THE PEOPLE WHO DUG IT WROTE EVERYTHING DOWN',
  'NOTHING THEY WROTE WAS KEPT',
  'ONLY A HAND CAN KEEP A WORD',
  'THE FIELDS CHANGE IN A FIXED ORDER',
  'COUNT THE SEASONS AND THE YEARS AND YOU WILL NOT NEED TO GUESS',
  'BELOW YOU EVERY YEAR IS STILL THERE',
  'SOMEONE IS READING THEM',
  'THEY CANNOT ANSWER YOU',
  'BUT THEY REMEMBER YOU',
  'GO DEEPER',
];

export const SEASONS = ['thaw', 'bloom', 'dry', 'frost'];
