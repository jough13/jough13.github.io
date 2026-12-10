/* ============================================================================
   THREADS — CONTENT / ADULT & LATE-LIFE STORYLETS
   Border crossings, queued companion payoffs, hard dilemmas, and legacy.
   ============================================================================ */

(function (global) {
  "use strict";

  const ThreadsContent = (global.ThreadsContent = global.ThreadsContent || {});

  ThreadsContent.storyletsLife = [
    /* 1. BORDER CROSSING (UP TO 3 TIMES PER LIFE — SHIFTS GENRE & ATMOSPHERE) */
    {
      id: "core_border_wagons",
      title: "The Toll-Gate Wagons",
      milestone: true,
      once: false,
      maxTimes: 3,
      weight: 26,
      req: (s) => s.turn >= 2,
      text: (s, eng) => {
        const cur = eng.expansions.findInRegistry("realms", s.realmId);
        return `A column of salt-wagons and hired crossbows stalls outside ${cur?.name || "the gate"}. Beyond the border posts, the country changes fast—gilded abbey hills one way, coal-smoke ports or bog-iron forts the other. The wagon-boss is short a guard.`;
      },
      choices: (s, eng) => {
        const others = eng.expansions
          .getRegistry("realms")
          .filter((r) => r.id !== s.realmId)
          .sort(() => Math.random() - 0.5);

        const destA = others[0];
        const destB = others[1];
        const list = [];

        if (destA) {
          list.push({
            label: `Hire on and cross into ${destA.name}`,
            sub: destA.desc,
            effect: (st, e) => {
              e.changeRealm(destA.id);
              e.modifyStat("grit", 5);
              return `You pack light and walk out past the toll-bars. Crossing into ${destA.name}, even the mud smells different—a new set of rules, and no one who knows your old mistakes.`;
            }
          });
        }
        if (destB) {
          list.push({
            label: `Take the other road toward ${destB.name}`,
            sub: destB.desc,
            effect: (st, e) => {
              e.changeRealm(destB.id);
              e.modifyStat("guile", 5);
              return `Three weeks of bad stew and wet boots later, the milestones of ${destB.name} rise out of the fog.`;
            }
          });
        }
        list.push({
          label: "Stay put—you know the snakes here",
          sub: "Dig deeper roots in your current homeland",
          effect: (st, e) => {
            e.modifyStat("renown", 8);
            e.modifyStat("wealth", 6);
            return "Let restless fools chase greener hills. You stay behind and tighten your grip on what you already understand.";
          }
        });
        return list;
      }
    },

    /* 2. QUEUED PAYOFF: NORA RETURNS YEARS LATER */
    {
      id: "core_nora_returns",
      title: "Old Debts in a Wet Taproom",
      milestone: true,
      queuedOnly: true,
      req: (s) => Boolean(s.flags.saved_nora_youth || s.flags.betrayed_nora_youth),
      text: (s) => {
        if (s.flags.saved_nora_youth) {
          return `Years have put hard lines around Nora's eyes. She slides into your booth in a soaked wool coat—captain of a river-smuggling crew now. "Still owe you for that watchman's nose," she says, then drops her voice. "Customs trapped my boats upriver. Half my crew is feverish. Help me bust the chain-boom tonight?"`;
        }
        return `A dull click presses against the small of your back in a quiet taproom. It's Nora—older, carrying a pale lash-scar from jaw to ear courtesy of the bailiff's post years ago. "Funny who turns up," she whispers. "Give me one reason not to settle accounts before my ale gets warm."`;
      },
      choices: (s) => {
        if (s.flags.saved_nora_youth) {
          return [
            {
              label: "Go with Nora and break the river chain",
              sub: "Risk steel for the one person who stayed loyal",
              effect: (st, eng) => {
                eng.setFlag("nora_blood_oath", true);
                eng.modifyStat("health", -12);
                eng.modifyStat("might", 8);
                eng.modifyStat("conviction", 12);
                eng.updateBond("nora", {
                  role: "Sworn Friend",
                  trustDelta: 35,
                  memory: "You bled beside her to cut her crew loose.",
                  toast: "Nora won't ever forget tonight."
                });
                eng.recordEcho("Broke the river blockade with Nora");
                return "Quarrels hiss off the timber pilings as you hack the winch-chain loose. A bolt grazes your shoulder, but both barges slip past the lanterns into open water.";
              }
            },
            {
              label: "Walk away—that boom is a death trap",
              sub: "Keep your skin; kill your oldest bond",
              effect: (st, eng) => {
                eng.modifyStat("grit", 4);
                eng.modifyStat("conviction", -10);
                eng.updateBond("nora", {
                  status: "estranged",
                  trustDelta: -45,
                  memory: "You left her crew to rot at the chain-boom.",
                  toast: "Nora will remember that."
                });
                return "Her face goes flat. She sets a single worn silver mark on the damp table—your old half, paid back—and walks out into the rain without looking back.";
              }
            }
          ];
        }
        return [
          {
            label: "Own what you did and slide half your coin across",
            sub: "Ugly, expensive shot at making it right",
            effect: (st, eng) => {
              eng.modifyStat("wealth", -18);
              eng.modifyStat("conviction", 14);
              eng.updateBond("nora", {
                status: "alive",
                role: "Uneasy Truce",
                trustDelta: 30,
                memory: "You admitted the betrayal and paid blood-silver.",
                toast: "Nora's grudge loosens—a fraction."
              });
              eng.recordEcho("Paid Nora blood-silver for your childhood betrayal");
              return "The knife stays against your ribs for three slow breaths, then vanishes. She scoops the purse without smiling. 'Doesn't erase the scar,' she says, 'but you walk out.'";
            }
          },
          {
            label: "Upend the table and go for her wrist",
            sub: "Ugly taproom fight; someone bleeds out",
            effect: (st, eng) => {
              const win = st.stats.might + st.stats.guile >= 38;
              eng.modifyStat("health", win ? -10 : -24);
              eng.modifyStat("conviction", -15);
              if (win) {
                eng.updateBond("nora", {
                  status: "dead",
                  trustDelta: -40,
                  memory: "Killed in a taproom knife fight."
                });
                eng.recordEcho("Killed Nora in a taproom brawl");
                return "Chairs splinter and stoneware shatters. When the room freezes, Nora lies still in spilled stout. Nobody touches their mugs while you step over her.";
              }
              eng.modifyStat("wealth", -20);
              eng.addTrait("Rib Scar");
              return "She's meaner than you guessed. Her blade opens a neat line across your ribs, she strips your belt-purse, and slips into the alley fog.";
            }
          }
        ];
      }
    },

    /* 3. QUEUED PAYOFF: CAPTAIN HALLOWAY & MILLBROOK */
    {
      id: "core_halloway_millbrook",
      title: "Smoke Over Millbrook",
      milestone: true,
      queuedOnly: true,
      req: (s) => Boolean(s.flags.harbored_halloway),
      text: () =>
        `At dusk, Captain Halloway rides into your camp—his left arm stiff and silver-banded where the rot finally stopped. "The Goldwall Chapter is marching at dawn to torch Millbrook," he says, voice dry as grit. "They claim two hedge-witches hide there. Eighty farmers don't care about politics. Help me get the families out, or help me burn the Chapter's supply train."`,
      choices: [
        {
          label: "Slip into Millbrook and get the families out before dawn",
          sub: "Save innocents; put your own neck on the block",
          effect: (s, eng) => {
            eng.modifyStat("health", -10);
            eng.modifyStat("conviction", 20);
            eng.modifyStat("affinity", 15);
            eng.modifyStat("renown", 15);
            eng.updateBond("halloway", {
              trustDelta: 25,
              memory: "Pulled the families of Millbrook out before the torches.",
              toast: "Millbrook's survivors carry your name."
            });
            eng.recordEcho("Evacuated Millbrook before the Chapter burned it");
            return "You herd forty shivering farmers down the creek-bed while the thatch roofs go up orange behind the ridge. Every child makes it across the ford.";
          }
        },
        {
          label: "Hit the Chapter's supply wagons in the dark",
          sub: "Break the purge violently; make powerful enemies",
          effect: (s, eng) => {
            eng.setFlag("enemy_of_goldwall", true);
            eng.modifyStat("guile", 10);
            eng.modifyStat("renown", -15);
            eng.modifyStat("conviction", -12);
            eng.modifyStat("affinity", -12);
            eng.updateBond("halloway", {
              trustDelta: 15,
              memory: "Torched the Chapter's supply train together."
            });
            eng.recordEcho("Burned the Goldwall Chapter's supply train");
            return "Lamp-oil turns the supply camp into a furnace. Without powder or oats, the Chapter pulls back—and your description gets nailed to every Goldwall post.";
          }
        }
      ]
    },

    /* 4. HIGH-MAGIC TEMPTATION: THE DROWNED BELL */
    {
      id: "core_drowned_bell",
      title: "The Drowned Bell",
      weight: 22,
      req: (s) => s.turn >= 3,
      text: () =>
        `Dredgers hauling silt from a collapsed old-empire cistern drag up a cracked bronze bell covered in tiny ward-script. Even without a clapper it hums loud enough to rattle your molars—and the two men who touched it first won't stop bleeding from the nose.`,
      choices: [
        {
          label: "Lay your bare palm flat against the script",
          sub: "Raw spellcraft at a permanent bodily price",
          effect: (s, eng) => {
            eng.setFlag("touched_drowned_bell", true);
            eng.modifyStat("lore", 16);
            eng.modifyStat("health", -14);
            eng.modifyStat("affinity", -25);
            eng.addTrait("Bell-Burned Palm");
            eng.recordEcho("Took the old script from the Drowned Bell");
            return "Cold blue sparks crawl up your arm like ants. For two heartbeats you hear every ward-line humming beneath the county. When you let go, black bronze-script is branded into your skin.";
          }
        },
        {
          label: "Crack the bell with a sledge before it kills anyone else",
          sub: "Clean resolve; bury dangerous magic",
          effect: (s, eng) => {
            eng.modifyStat("might", 6);
            eng.modifyStat("grit", 10);
            eng.modifyStat("affinity", 20);
            eng.modifyStat("conviction", 10);
            return "Three heavy swings split the bronze with a wet shriek. The pressure behind everyone's eyes drops dead instantly.";
          }
        },
        {
          label: "Sell the cistern coordinates to a Brinewatch collector",
          sub: "Clean profit; somebody else's funeral",
          effect: (s, eng) => {
            eng.modifyStat("wealth", 24);
            eng.modifyStat("guile", 6);
            eng.modifyStat("conviction", -12);
            return "A veiled broker pays in heavy stamped bars. Two months later, word reaches you that his whole townhouse went quiet overnight—windows frosted shut from the inside.";
          }
        }
      ]
    },

    /* 5. GRIMDARK SURVIVAL: FOUR LOAVES, SEVEN MOUTHS */
    {
      id: "core_frost_cellar",
      title: "Four Loaves, Seven Mouths",
      milestone: true,
      weight: 24,
      req: (s) => s.turn >= 3,
      text: () =>
        `A black freeze locks the valley road for six weeks. Your cellar holds four days of rye bread and salt pork. Outside the barred storm-door, a baker and her little girl pound with frostbitten knuckles—while a bruised deserter inside draws a knife and swears nobody else eats his share.`,
      choices: [
        {
          label: "Unbar the door and face down the deserter",
          sub: "Risk getting cut to save strangers",
          effect: (s, eng) => {
            const tough = s.stats.might >= 25 || s.stats.grit >= 25;
            eng.modifyStat("health", tough ? -6 : -18);
            eng.modifyStat("conviction", 20);
            eng.modifyStat("renown", 12);
            eng.recordEcho("Shared the cellar rations during the Black Freeze");
            return tough
              ? "You step nose-to-nose with him, hand steady on your belt. He blinks first and backs into the dark. Everyone starves a little, and everyone sees the thaw."
              : "His knife catches your forearm before the others pile onto him. You ride out the freeze feverish and hollow-cheeked—but the kid makes it.";
          }
        },
        {
          label: "Leave the bar dropped; survive the week",
          sub: "Keep your health; live with the quiet",
          effect: (s, eng) => {
            eng.modifyStat("grit", 6);
            eng.modifyStat("conviction", -22);
            eng.modifyStat("affinity", -10);
            eng.recordEcho("Kept the cellar barred during the Black Freeze");
            return "The pounding slows around midnight, then stops altogether. Nobody in the cellar speaks a word until the snow melts.";
          }
        },
        {
          label: "Slip nightshade into the deserter's mug and open the door",
          sub: "Cold murder to buy a family's life",
          effect: (s, eng) => {
            eng.modifyStat("guile", 10);
            eng.modifyStat("affinity", -18);
            eng.modifyStat("conviction", -5);
            eng.recordEcho("Poisoned a cellar-mate to let a freezing family inside");
            return "He snores once and goes still. You pull the bar at midnight. The baker sobs her thanks, never asking why the man in the corner isn't breathing.";
          }
        }
      ]
    },

    /* 6. ELDERHOOD / LATE LIFE RECKONING */
    {
      id: "core_old_bones",
      title: "Someone Asking How You Lived",
      milestone: true,
      weight: 35,
      req: (s, eng) => {
        const lin = eng.expansions.findInRegistry("lineages", s.lineageId);
        return s.age >= Math.floor((lin?.lifespan || 74) * 0.6);
      },
      text: (s) =>
        `Your knuckles swell before storms now. A runaway kid named Toby tracks you down at the edge of town, asking how you lasted so long ${s.echoes.length > 0 ? "with everything trailing behind your name" : "out here on the borders"}.`,
      choices: [
        {
          label: "Take Toby in and teach them what actually works",
          sub: "Leave something standing behind you",
          effect: (s, eng) => {
            eng.modifyStat("renown", 18);
            eng.modifyStat("conviction", 12);
            eng.updateBond("toby", {
              role: "Apprentice",
              trustDelta: 50,
              memory: "You didn't turn them away when they asked to learn.",
              toast: "Toby will carry what you taught them."
            });
            eng.recordEcho("Took Toby in and passed on your hard lessons");
            return "You spend the autumn showing them how to read a bad road, patch a wound, and tell the difference between a debt worth paying and a trap.";
          }
        },
        {
          label: "Show them your scars and tell them to run east",
          sub: "Blunt honesty",
          effect: (s, eng) => {
            eng.modifyStat("grit", 10);
            eng.modifyStat("conviction", -6);
            return "You roll up your sleeve, let them look at the old stitches, and shut the latch. Keeping them off your road might be the cleanest thing you ever did.";
          }
        }
      ]
    }
  ];
})(window);
