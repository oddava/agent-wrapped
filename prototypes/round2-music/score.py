"""Bar-based arrangements. Drum positions are on a 16-step grid with hand-timed ghosts."""
from session import STEP, Session


def time(bar, step=0):
    return (bar - 1) * 2 + step * STEP


def hits(s, bar, lane, pattern, swing=0, backbeat=0):
    for index, (step, velocity) in enumerate(pattern):
        lag = swing if step % 2 else 0
        if lane in ("snare", "rim") and step:
            lag += backbeat
        s.drum(lane, time(bar, step) + lag, velocity, (index + bar) % 2)


def drums(s, bar, kicks, snares, hats, ghosts=(), opens=(), swing=.014, gain=1):
    for lane, pattern in (("kick", kicks), ("snare", snares), ("hat", hats),
                          ("ghost", ghosts), ("open", opens)):
        hits(s, bar, lane, [(step, vel * gain) for step, vel in pattern],
             0 if lane == "kick" else swing, .008 if lane == "snare" else 0)


def chords(s, bar, voicing, rhythm, patch, level, color=1, width=1):
    for step, duration, velocity in rhythm:
        s.chord(time(bar, step), voicing, duration * STEP, velocity * level, patch, color, width)


def bass(s, bar, part, patch, level):
    for step, note, duration, strength in part:
        s.note("bass", time(bar, step), note, duration * STEP, strength * level, patch)


def melody(s, bar, phrase, patch, level, color=1, double=.22):
    for step, note, duration, strength in phrase:
        s.note("lead", time(bar, step), note, duration * STEP, strength * level, patch,
               color=color, double=double)


def count_in(s, bar, items):
    for step, kind, velocity in items:
        s.drum(kind, time(bar, step), velocity, int(step % 2))


def spike(s, bar, root, stack, patch, velocity=1):
    now = time(bar)
    s.drum("crash", now, .95 * velocity)
    s.impact(now, root, 1.05 * velocity, bright=s.kit != "break")
    s.chord(now, stack, .52, .24 * velocity, patch, 1.22)
    s.marker("bar-5 hit", now, "Kick, crash, pitched impact and wide harmony.")


def reveal(s, bar, root, stack, patch):
    now = time(bar)
    s.drum("crash", now, .73)
    s.impact(now, root, .69)
    s.chord(now, stack, .41, .16, patch, 1.3)
    s.marker("number reveal accent", now, "Full groove and upper-register statement. Land ≈ 994 hours here.")


def higher(s, chord, notes, root, patch):
    # Leave "Go on. Guess." a full beat of space after the first hit of bar 6.
    drums(s, 6, [(0,.68),(8,.72),(12,.80)], [], [(2,.43),(6,.38),(10,.52),(13,.40)],
          [(7,.46),(11,.64)], gain=.79)
    bass(s, 6, [(0,root,3.5,.80),(8,root,1.7,.72),(12,root+12,1.35,.75)],
         {"disco":"rubber","break":"growl","indie":"pulse"}[s.kit], .44)
    chords(s, 6, chord, [(0,3.9,.75),(8,1.75,.86),(12,1.55,.92)], "pluck", .155, .66)
    melody(s, 6, [(8,notes[0],1.8,1),(12,notes[1],1.5,1.12)], patch, .38, .90)
    s.marker("higher 1", 11.0, "First pitched hit for the first Higher card.")
    s.marker("higher 2", 11.5, "Second pitched hit for the larger Higher card.")
    s.rise("reveal riser", 11.0, 11.875, notes[0], .58)
    count_in(s, 6, [(13,"ghost",.64),(14,"snare",.86)])
    s.marker("reveal drum fill", 11.625, "Ghost and snare answer the rising stabs.", 11.875)
    s.stop("pre-reveal stop", 11.875, 12.0)


def punchline(s, note, patch, pan):
    now = 17.0
    s.drum("rim", now, .94)
    s.note("lead", now, note, .16, .24, patch, .72, pan)
    s.marker("punchline accent", now, "Dry rim and short pitched stab for So close.")


def common(s, extension, tail):
    s.marker("tease starts", 8.625, "Density drops after the bar-5 hit. Hold the number for 12.000 s.")
    s.marker("guess card", 10.0, "The sparse bar-6 downbeat leaves room for Go on. Guess.")
    s.marker("transition switch-up", 18.0, extension)
    s.marker("next chapter / optional tail", 24.0, tail)
    s.marker("tail end", 28.0, "End of resolved audition file.")


def pocket_change():
    s = Session("disco", 1606)
    aj = [55, 59, 61, 64]
    dj = [54, 57, 60, 64]
    fj = [57, 60, 64, 67]
    ej = [56, 62, 67, 71]
    dminor = [53, 57, 60, 64]
    gj = [53, 59, 64, 69]
    amix = [57, 59, 61, 66, 69]

    # The brass answer arrives as a muted preview, with the low end opening one bar at a time.
    motif = [(0, 76, 2.4, 1), (3, 78, 2.0, .86), (6, 81, 2.9, 1.05),
             (9, 79, 2.4, .91), (12, 76, 2.1, .90), (15, 73, .9, .73)]
    melody(s, 1, [(0, 76, 2.2, .95), (3, 78, 2.6, .75), (6, 81, 3.5, 1)], "brass", .29, .37, .08)
    for bar, notes in enumerate([aj, dj, fj], 1):
        chords(s, bar, notes, [(2, 2, .8), (7, 2, .61), (10, 2.7, .94), (14, 1.7, .75)],
               "pluck", .18 + .033 * bar, .40 + .15 * bar, .36 + .13 * bar)
    drums(s, 1, [(0,.82), (8,.64)], [(12,.62)], [(6,.44), (10,.68), (14,.65)],
          [(11,.46)], gain=.71)
    drums(s, 2, [(0,1), (4,.84), (8,.96), (12,.83)], [(4,.74), (12,.84)],
          [(2,.70), (6,.72), (10,.73), (14,.74)], [(11,.47)], gain=.81)
    bass(s, 2, [(2,42,2,.82), (7,42,2,1), (10,45,2,.86), (14,47,1.8,.76)], "rubber", .35)
    melody(s, 2, [(9, 72, 2.0, .88), (12, 69, 2.5, .78), (15, 71, 1, .66)], "brass", .25, .59, .12)
    drums(s, 3, [(0,1), (4,.84), (8,.96), (12,.83)], [(4,.79), (12,.86)],
          [(2,.74), (6,.60), (7,.27), (10,.78), (14,.65), (15,.34)],
          [(11,.60)], [(14,.68)], gain=.87)
    bass(s, 3, [(0,41,2.5,1), (3,41,1.7,.74), (6,53,2,.95), (10,48,2,.87), (14,43,1.7,.77)], "rubber", .43)
    melody(s, 3, [(0,72,2.5,.78), (3,76,2,.82), (6,79,3.5,1), (11,76,2,.77)], "brass", .32, .78)
    drums(s, 4, [(0,.93), (4,.75), (8,.83)], [(4,.82)],
          [(2,.70), (6,.72), (10,.65)], [(7,.60)], [(6,.60)], gain=.89)
    chords(s, 4, ej, [(0,2.9,1), (6,2.1,.78), (10,2.2,.96)], "brass", .20, .92)
    bass(s, 4, [(0,40,2.4,1), (6,47,2.2,.83), (9,44,2.4,.71)], "rubber", .47)
    s.rise("opening riser", 6.5, 7.75, 64, .60)
    count_in(s, 4, [(10,"ghost",.54), (11,"snare",.69), (12,"tom_hi",.86), (13,"tom_low",.98)])
    s.marker("opening drum fill", 7.25, "Ghost, snare, descending toms.", 7.75)
    s.stop("pre-impact stop", 7.75, 8.0)

    spike(s, 5, 33, [55, 59, 61, 69, 76], "brass", 1.30)
    drums(s, 5, [(0,1.14), (4,.91), (8,.57), (14,.69)], [(4,.73)],
          [(2,.78), (9,.39), (13,.51), (15,.59)], [(12,.56)], [(2,.65)])
    bass(s, 5, [(0,33,3.0,1.12), (4,45,1.0,.9), (13,40,2.2,.62)], "rubber", .60)
    melody(s, 5, [(0,81,2.4,1), (3,76,1.7,.72), (14,71,.9,.53), (15,73,.9,.70)],
           "brass", .31, .85)
    higher(s, ej, (68, 71), 40, "brass")
    reveal(s, 7, 33, [61, 64, 69, 73], "brass")
    lead = [
        motif,
        [(0,74,2.5,1), (3,76,2,.87), (6,78,3.5,1), (11,72,2,.95), (14,69,2,.81)],
        [(1,74,2.1,.9), (4,71,2.4,.84), (7,71,1.0,.68), (13,67,1.8,.84)],
    ]
    walk = [
        [(0,33,2.6,1.1), (3,45,2,.84), (6,40,1.65,.92), (8,45,2.5,1),
         (11,43,1.85,.89), (14,37,1.7,.75)],
        [(0,42,2.65,1), (3,54,1.95,.80), (6,45,1.8,.87), (8,42,2.7,1.04),
         (12,48,1.4,.77), (15,42,.8,.82)],
        [(0,40,2.63,1), (3,52,1.7,.84), (6,47,1.8,.89), (8,40,2.4,1),
         (11,44,1.8,.83), (14,43,1.9,.70)]
    ]
    for bar, notes in enumerate([aj, dj, ej], 7):
        i = bar - 7
        kicks = [(0,1.07), (4,.86), (8,1), (12,.91)]
        drums(s, bar, [hit for hit in kicks if bar != 9 or hit[0] != 8], [(4,.96), (12,1)],
              [(2,.79), (5,.37), (6,.69), (7,.37), (10,.86), (13,.44), (14,.76), (15,.40)],
              [(3,.54), (11,.61), (15,.53)], [(6,.53), (14,.59)])
        bass(s, bar, walk[i], "rubber", .64)
        chords(s, bar, notes, [(0,2.25,1), (3,1.7,.88), (7,2.35,1), (10,2.1,.94), (14,2,.86)],
               "pluck", .24, 1.2)
        melody(s, bar, lead[i], "brass", .42, 1.08, .30)
    s.drum("rim", 14.75, .95)
    s.marker("recognition accent", 14.75, "D dominant phrase and cross-stick punctuate the number hold.")
    punchline(s, 68, "brass", .17)
    count_in(s, 9, [(13,"ghost",.65), (14,"tom_hi",.87), (15,"tom_low",1)])
    s.marker("bar-9 turnaround fill", 17.625, "Snare ghost into staggered stereo toms.", 18.0)

    # Borrowed iv, then a G13 and altered dominant. This is a playable bridge.
    for bar, notes, root in [(10,dminor,41), (11,gj,43), (12,ej,40)]:
        drums(s, bar, [(0,.91), (6,.73), (10,.76)], [(8,.83)],
              [(2,.70), (5,.56), (7,.34), (10,.67), (14,.53)],
              [(7,.63), (12,.58)], [(14,.50)], gain=.94)
        bass(s, bar, [(0,root,4.9,1), (6,root+12,2,.76), (10,root+7,3.2,.91), (14,root,1.7,.72)],
             "rubber", .60)
        chords(s, bar, notes, [(0,5.2,1), (6,2.4,.87), (9,4.1,.89), (14,1.6,.81)],
               "key", .25, width=.93)
        response = {10:[(2,77,3,.9),(7,76,4,.97),(12,72,3,.80)],
                    11:[(0,71,3,1),(4,74,2.6,.84),(8,76,4,.91),(14,81,1.8,.87)],
                    12:[(0,79,2.8,.97),(4,76,4,.92),(8,68,3.4,.88),(12,74,2.2,.79)]}
        melody(s, bar, response[bar], "key", .39, double=.13)
    s.rise("bridge pickup",22.25,23.0,68,.28)
    s.drum("tom_low", 23.0, .88)
    s.marker("cliffhanger accent", 23.0, "G-sharp over E7 and a low tom leave a dominant hanging.")
    drums(s, 13, [(0,1), (4,.78), (8,.89)], [(4,.73), (12,.72)],
          [(2,.67), (6,.62), (10,.69), (14,.53)], [(11,.45)], [(6,.52)])
    bass(s, 13, walk[0], "rubber", .58)
    chords(s, 13, aj, [(0,3.2,1),(7,2.6,.82),(12,3.7,.79)], "pluck", .22, .94)
    melody(s, 13, motif[:4], "brass", .40, 1, .23)
    chords(s, 14, amix, [(0,10,1)], "key", .26)
    s.drum("kick", 26, .83)
    bass(s, 14, [(0,33,11,.98)], "rubber", .53)
    melody(s, 14, [(0,76,4,.91),(4,73,3,.85),(8,69,4.7,.88)], "brass", .33, .74)
    common(s, "Half-time pocket, electric keys and Dm9/F.",
           "Tail resolves E7 to A9/A6. A9 at this same downbeat can instead start a new disco phrase.")
    return s


def fast_hands():
    s = Session("break", 2830)
    fm = [53, 56, 60, 67]
    db = [53, 56, 60, 65]
    eb = [55, 58, 65, 67]
    ct = [52, 58, 61, 67]
    octaves = [53, 60, 65, 72]
    k_patterns = [[(0,1.2),(3,.64),(7,.97),(10,.94),(14,.73)],
                  [(0,1.11),(5,.84),(8,.92),(11,.86),(14,.78)],
                  [(0,1.12),(3,.88),(7,1),(10,.93),(15,.65)],
                  [(0,1.12),(5,.84),(8,.97),(11,.88)]]
    skippy = [(0,.76),(2,.58),(3,.32),(5,.70),(6,.51),(7,.41),(10,.78),(11,.35),
              (13,.63),(14,.49),(15,.44)]
    punk = [(0, 72, 1.8, 1), (3, 77, 2.9, 1.13), (7, 75, 1.65, .98),
            (9, 72, 1.7, .92), (12, 68, 1.9, .90), (14, 70, 1.8, .83)]

    drums(s, 1, [(0,1),(7,.86),(10,.86)], [(4,.74),(12,.80)], skippy[1::2],
          [(3,.62),(9,.61),(15,.68)], [(14,.58)], swing=.022, gain=.74)
    melody(s, 1, [(0,65,1.3,1),(3,72,1.7,.88),(7,68,2.4,.94),(13,63,2.8,.75)], "chip", .32, .41)
    chords(s, 1, fm, [(0,3.3,1),(7,2.1,.80)], "saw", .16, .43, .57)
    for bar, root, voicing in [(2, 37, db), (3, 39, eb)]:
        drums(s, bar, k_patterns[bar-1], [(4,.88),(12,.91)], skippy,
              [(3,.42),(6,.52),(9,.55),(15,.64)], [(6,.54),(14,.59)], swing=.020, gain=.73)
        chords(s, bar, voicing, [(0,2.5,1),(5,1.9,.78),(8,3.8,.90),(14,1.8,.61)], "saw", .17, .68)
        bass(s, bar, [(0,root,3.5,1),(5,root+12,2.7,.79),(8,root,3.7,.92),
                      (13,root+7,2.3,.90)], "growl", .42)
    melody(s, 2, [(0,68,2,.92),(5,72,3.0,.99),(10,73,3,.81),(14,72,1.7,.70)], "chip", .30, .63)
    melody(s, 3, [(0,70,2.1,.91),(3,75,3,1),(7,72,2.3,.86),(12,67,2.3,.78)], "chip", .33, .83)
    drums(s, 4, [(0,.96),(5,.84),(8,.98)], [(4,.84)], skippy[:6], [(3,.51),(7,.66)], swing=.019, gain=.79)
    chords(s, 4, ct, [(0,3,1),(6,2,.78),(8,1.7,.69)], "saw", .18, .94)
    bass(s, 4, [(0,36,3.0,.97),(5,48,2,.89),(8,36,2.2,1.0)], "growl", .46)
    s.rise("opening riser", 6.25, 7.625, 72, .67)
    count_in(s, 4, [(9,"ghost",.77),(10,"snare",.77),(11,"ghost",.89),(12,"snare",1)])
    s.marker("opening drum fill", 7.125, "Alternating ghosts and center hits speed into a hard stop.", 7.625)
    s.stop("pre-impact stop", 7.625, 8.0)

    spike(s, 5, 29, octaves, "saw", 1.34)
    drums(s, 5, [(0,1.18),(3,.68),(12,.81)], [(4,.77)], [(2,.75),(11,.33),(13,.46)],
          [(11,.52),(14,.70),(15,.56)], swing=.020)
    bass(s, 5, [(0,29,3.5,1.14),(4,41,1.5,.74),(12,36,2.9,.80)], "growl", .65)
    melody(s, 5, [(0,77,2.6,1),(4,72,1.0,.73),(14,68,1.2,.83)], "chip", .41, .94, .22)
    higher(s, ct, (67, 70), 36, "chip")
    reveal(s, 7, 29, [60,65,68,77], "saw")
    phrases = [
        punk,
        [(0, 70, 2.3, .96), (3, 75, 2.6, 1.08), (6, 82, 1.7, 1.02), (9, 79, 2.0, .88),
         (12, 75, 2.1, .92), (14, 72, 1.55, .79)],
        [(0, 72, 1.9, .93), (3, 76, 2.8, 1.07), (7, 75, .9, .89), (10, 70, 1.4, .85),
         (13, 73, 1.5, .73)],
    ]
    for bar, root, voicing in [(7,29,fm),(8,39,eb),(9,36,ct)]:
        i = (0, 2, 3)[bar - 7]
        kicks = [hit for hit in k_patterns[i] if bar != 9 or hit[0] != 8]
        drums(s, bar, kicks, [(4,.99),(12,1.07)], skippy,
              [(3,.55),(6,.71),(9,.61),(11,.50),(15,.62)], [(6,.65),(14,.68)], swing=.016)
        bass(s, bar, [(0,root,3.12,1.05),(4,root+12,1.9,.85),(7,root,3.15,1),
                      (11,root+7,2.8,.88),(14,root+12,1.6,.76)], "growl", .68)
        chords(s, bar, voicing, [(0,2.3,1),(3,2.1,.89),(7,2.7,.99),
                                 (10,2.3,.82),(14,1.8,.86)], "saw", .24, 1.10)
        melody(s, bar, phrases[bar-7], "chip", .47, 1.02, .29)
    s.drum("crash", 14.75, .56)
    s.marker("recognition accent", 14.75, "Hook peaks at B-flat and a short cymbal accent answers.")
    punchline(s, 70, "chip", -.16)
    count_in(s, 9, [(13,"ghost",.69),(14,"tom_low",.92),(15,"snare",1.04),(15.5,"ghost",.81)])
    s.marker("bar-9 break fill", 17.625, "Cut-up snare and tom answer the last hook phrase.", 18.0)

    # Half-time F pedal with a slower growl and a fresh upper-register call.
    for bar, voicing in [(10,fm),(11,db),(12,ct)]:
        hit = [(0,1.11),(6,.86),(11,.94),(14,.69)] if bar != 12 else [(0,1.10),(5,.86),(10,.90),(12,.75)]
        drums(s, bar, hit, [(8,1.02)], skippy[1::2], [(6,.65),(10,.62),(15,.70)],
              [(14,.67)] if bar != 12 else [(10,.55)], swing=.020, gain=.99)
        chords(s, bar, voicing, [(0,6.2,.95),(7,3.5,1),(12,2.8,.82)], "saw", .24, .56)
        root = 29 if bar != 12 else 36
        bass(s, bar, [(0,root,5.9,1.1),(6,root+12,3.2,.99),
                      (10,root,4.9,1.0)], "growl", .74)
    melody(s, 10, [(0,65,2,1),(6,72,2.5,.9),(10,75,2.2,1),(14,77,1.9,.83)], "chip", .42, .68)
    melody(s, 11, [(0,73,4,1.05),(6,72,2.3,.87),(10,68,3,1),(15,65,.9,.78)], "chip", .39, .79)
    melody(s, 12, [(0,64,3,.91),(5,67,2.4,.97),(8,73,2.5,1),(12,70,1.8,1)], "chip", .38, .90)
    s.rise("transition pitch fall", 23.0, 23.75, 65, .63, down=True)
    s.drum("snare", 23.0, .97)
    s.marker("cliffhanger accent", 23.0, "Snare stab on a pitch fall leaves the 120 BPM break open.")
    s.stop("tail pickup stop", 23.75, 24.0)
    drums(s, 13, k_patterns[0], [(4,1),(12,.91)], skippy, [(3,.5),(9,.6),(15,.55)], [(6,.58)], swing=.016)
    chords(s, 13, fm, [(0,4.7,1),(7,2.5,.95),(12,3.6,.80)], "saw", .26, .94)
    bass(s, 13, [(0,29,3.2,1.04),(3,41,3.2,.92),(7,29,3.6,.97),(12,36,3.2,.86)], "growl", .64)
    melody(s, 13, punk[:4], "chip", .44, 1.13, .28)
    s.drum("kick", 26.0, .97)
    s.drum("tom_low", 26.0, .75)
    s.drum("crash", 26.0, .40)
    chords(s, 14, [53,56,62,67,72], [(0,10,1)], "saw", .24, .64)
    bass(s, 14, [(0,29,10,1)], "growl", .62)
    melody(s, 14, [(0,72,3,.99),(4,68,2.8,.92),(8,65,5.5,.91)], "chip", .38, .68)
    common(s, "Half-time break, darker voicings, F pedal, then C7(b9) pickup.",
           "Tail resolves C7(b9) into Fm and Fm6/9. Restore the chopped break on this F downbeat to extend.")
    return s


def double_take():
    s = Session("indie", 4926)
    d = [54, 57, 62, 64, 69]
    bm = [54, 57, 61, 62, 66]
    g = [55, 59, 62, 66, 69]
    aset = [55, 59, 62, 64, 69]
    a = [55,57,61,64,69]
    d6 = [54,57,59,64,69]
    motif = [(0,74,2.55,1),(3,78,2.60,.89),(6,81,1.80,1.06),
             (8,76,3.65,.92),(12,78,3.75,.99)]
    melody(s, 1, motif, "key", .43, .68, .07)
    chords(s, 1, d, [(0,12.8,.9)], "pad", .15, .48, .5)
    drums(s, 1, [(0,.75),(8,.65)], [(12,.58)], [(6,.55),(10,.55),(14,.50)],
          gain=.73)
    chords(s, 2, bm, [(0,7.25,.93),(8,6.8,1)], "pad", .19, .64, .68)
    drums(s, 2, [(0,.83),(6,.66),(10,.78)], [(4,.69),(12,.73)], [(2,.67),(6,.60),(10,.68),(14,.62)],
          [(11,.53)], gain=.80)
    bass(s, 2, [(0,35,4.7,1),(6,47,2.1,.76),(10,42,3.5,.90),(14,45,1.6,.72)], "pulse", .42)
    melody(s, 2, [(0,73,4.8,.95),(6,71,2.0,.85),(8,69,3.4,.88),(13,73,2.11,.77)], "key", .38, .68, .12)
    chords(s, 3, g, [(0,7.6,.92),(8,7.7,1)], "pad", .23, .96, .9)
    drums(s, 3, [(0,.90),(4,.77),(8,.83),(10,.75),(12,.90)], [(4,.76),(12,.85)],
          [(2,.68),(5,.52),(6,.65),(10,.77),(14,.62)], [(3,.57),(11,.48)], [(14,.65)], gain=.85)
    bass(s, 3, [(0,43,5.1,1),(6,55,2.6,.87),(10,50,2.9,.91),(14,47,1.8,.75)], "pulse", .49)
    melody(s, 3, motif[:4], "reed", .34, .64, .15)
    chords(s, 4, aset, [(0,5.2,1),(6,3.1,.89)], "pad", .25, 1.07)
    bass(s, 4, [(0,33,4.1,1),(5,45,3.9,.86)], "pulse", .56)
    drums(s, 4, [(0,.92),(4,.77),(8,.88)], [(4,.79)], [(2,.69),(6,.71),(10,.67)], [(7,.60)],
          gain=.90)
    s.rise("opening riser", 6.75, 7.75, 69, .54)
    count_in(s, 4, [(10,"tom_low",.75),(12,"tom_hi",.89),(13,"snare",.98)])
    s.marker("opening drum fill", 7.25, "Two ascending toms and a snare cue the downbeat.", 7.75)
    s.stop("pre-impact stop", 7.75, 8.0)

    spike(s, 5, 38, [54,57,62,64,69], "saw", 1.28)
    drums(s, 5, [(0,1.15),(4,.82),(10,.58)], [(4,.80)], [(2,.76),(9,.49),(13,.59)],
          [(11,.48)], [(2,.57)])
    bass(s, 5, [(0,38,4.4,1.09),(6,45,1.6,.74),(12,42,2.4,.70)], "pulse", .61)
    melody(s, 5, [(0,81,2.2,1),(3,78,1.8,.88),(13,69,2.4,.67)], "reed", .37, .89, .28)
    higher(s, aset, (69, 73), 33, "key")
    reveal(s, 7, 38, [62,64,66,69], "glass")
    answers = [motif,
               [(0,74,2.4,1),(3,78,2.7,.93),(6,81,1.8,1.07),(8,83,3.62,1),
                (12,81,3.55,.87)],
               [(0,76,2.4,1),(3,74,2.7,.92),(6,71,2.0,.84),(12,73,3.45,.86)]]
    for bar, notes, root in [(7,d,38),(8,g,43),(9,aset,33)]:
        groove = [(0,1.09),(4,.82),(8,.96),(11,.76),(12,.85)]
        if bar % 2:
            groove = [(0,1.04),(4,.84),(7,.74),(10,.91),(12,.89)]
        drums(s, bar, groove, [(4,.94),(12,.99)], [(2,.73),(5,.49),(6,.71),(10,.85),(13,.50),(14,.72)],
              [(3,.43),(11,.60),(15,.48)], [(6,.57),(14,.63)], swing=.010)
        chords(s, bar, notes, [(0,7.3,1),(8,7.8,.94)], "pad", .27, 1.07)
        chords(s, bar, notes[:4], [(2,2,.95),(7,1.8,.77),(10,2.4,1),(14,1.9,.84)],
               "pluck", .16, .76)
        bass(s, bar, [(0,root,3.3,1.12),(4,root+12,2.15,.90),(7,root+7,2.45,.96),
                      (10,root,2.7,.97),(13,root+12,2.8,.86)], "pulse", .65)
        phrase = answers[bar - 7]
        melody(s, bar, phrase, "reed", .53, 1, .38)
        melody(s, bar, phrase, "key", .115, double=0)
    s.drum("half", 13.75, .56)
    s.drum("rim", 14.75, .98)
    s.marker("recognition accent", 14.75, "Familiar leap back to A with a new cross-stick punctuation.")
    punchline(s, 73, "key", .17)
    count_in(s, 9, [(13,"ghost",.68),(14,"tom_hi",.80),(15,"tom_low",.90)])
    s.marker("bar-9 drum fill", 17.625, "A compact tom fall turns the major hook over to B minor.", 18.0)

    # At bar 10 the same pitches move to a new harmonic ground and an eighth-note bass pulse.
    for bar, notes, root in [(10,bm,35),(11,g,43),(12,a,33)]:
        drums(s, bar, [(0,.96),(7,.65),(10,.89)], [(8,.96)], [(2,.61),(6,.65),(10,.75),(14,.61)],
              [(7,.57),(13,.42)], [(14,.59)], swing=.011, gain=.93)
        chords(s, bar, notes, [(0,7.2,.98),(8,7.5,1)], "pad", .24, .69, .76)
        pulse = [(step, root + (12 if step in (6,14) else 0), 1.79,
                  1.0 if step % 4 == 0 else .83) for step in range(0,16,2)]
        bass(s, bar, pulse, "pulse", .53)
    melody(s, 10, motif, "key", .49, double=.12)
    melody(s, 11, [(0,71,3.1,1),(4,74,2.6,.91),(8,78,5.2,.98),(14,81,1.7,.81)], "glass", .41)
    melody(s, 12, [(0,76,3.5,1),(5,74,2.75,.86),(8,73,5.2,.94)], "key", .43, double=.13)
    s.rise("bridge pickup", 22.25, 23.0, 73, .29)
    s.drum("rim", 23.0, 1)
    s.marker("cliffhanger accent", 23.0, "Exposed C-sharp holds over A7 into the next downbeat.")
    drums(s, 13, [(0,1.1),(4,.79),(8,.85),(12,.76)], [(4,.89),(12,.90)],
          [(2,.69),(6,.61),(10,.77),(14,.60)], [(11,.45)], [(6,.63)])
    chords(s, 13, d, [(0,7.3,1),(8,7.8,.89)], "pad", .26, .95)
    bass(s, 13, [(0,38,3.6,1),(4,50,2.4,.86),(8,45,3,.93),(12,38,3.8,.82)], "pulse", .61)
    melody(s, 13, motif, "reed", .49, .92, .29)
    chords(s, 14, d6, [(0,13.9,1)], "pad", .26, .62, .79)
    s.drum("kick", 26.0, .85)
    bass(s, 14, [(0,38,10,1)], "pulse", .50)
    melody(s, 14, [(0,76,3,.99),(4,78,3.35,.92),(8,74,4.9,1)], "key", .41, double=.1)
    common(s, "The five-note motif stays intact over B minor, a pulsing bass and a half-time backbeat.",
           "Tail closes A7 to Dadd9/D6/9. That D downbeat also opens a new chorus or an extended night section.")
    return s


SCORES = {
    "pocket-change": ("Pocket Change", pocket_change),
    "fast-hands": ("Fast Hands", fast_hands),
    "double-take": ("Double Take", double_take),
}
