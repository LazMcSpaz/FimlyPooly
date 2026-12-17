# re-inserts the rules 28 block(s) into game.js between the marker comment and "const URGENT"
import glob
p='/home/claude/game/game.js'; s=open(p).read()
a=s.index("    // ==== MORE STORIES (rules 28"); b=s.index("    const URGENT = ['rescue', 'manhunt', 'beast'];")
blk=''.join(open(f).read() for f in sorted(glob.glob('/home/claude/game/r[23][0-9][a-z].js')))
open(p,'w').write(s[:a]+blk+s[b:])
