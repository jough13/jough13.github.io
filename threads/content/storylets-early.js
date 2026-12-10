/* ============================================================================
   THREADS — CONTENT / EARLY LIFE STORYLETS
   Opening bonds, first compromises, and seeds for delayed fallout.
   ============================================================================ */

(function (global) {
  "use strict";

  const ThreadsContent = (global.ThreadsContent = global.ThreadsContent || {});

  ThreadsContent.storyletsEarly = [
    /* 1. NORA & THE BAILIFF'S SEAL */
    {
      id: "core_nora_locket",
      title: "Stolen Bread, Warm Silver",
      milestone: true,
      weight: 55,
      req: (s) => s.turn <= 2,
      text: () =>
        `By the livestock pens, a skinny kid named Nora—barely your own age—lifts a stamped silver tax-seal straight off a bailiff's belt. A watchman catches the glint and lunges. Nora locks eyes with you, clutching the seal as she bolts into a blind alley.`,
      choices: [
        {
          label: "Stick your boot out and trip the watchman",
          sub: "Make a loyal friend; put yourself on the watch's list",
          effect: (s, eng) => {
            eng.setFlag("saved_nora_youth", true);
            eng.modifyStat("guile", 6);
            eng.modifyStat("renown", -6);
            eng.modifyStat("conviction", 5);
            eng.updateBond("nora", {
              role: "Alley Partner",
              trustDelta: 35,
              memory: "You tripped a watchman to get her clear of the stocks.",
              toast: "Nora will remember that."
            });
            eng.recordEcho("Tripped a watchman to save Nora");
            eng.queueStorylet("core_nora_returns", 4);
            return "Your heel catches the watchman's shin. He eats a mouthful of wet cobbles while you and Nora scramble over a tannery wall. Behind the drying racks, she splits the silver with you without being asked.";
          }
        },
        {
          label: "Shout and point down Nora's alley",
          sub: "Pocket a reward; earn someone's lifelong hatred",
          effect: (s, eng) => {
            eng.setFlag("betrayed_nora_youth", true);
            eng.modifyStat("wealth", 12);
            eng.modifyStat("renown", 8);
            eng.modifyStat("conviction", -15);
            eng.updateBond("nora", {
              role: "Bitter Grudge",
              trustDelta: -55,
              status: "estranged",
              memory: "You pointed the watch straight at her for a coin.",
              toast: "Nora will remember that."
            });
            eng.recordEcho("Gave Nora up to the watch for reward coin");
            eng.queueStorylet("core_nora_returns", 4);
            return "They drag Nora out by her collar, lip split and kicking. She doesn't beg—she just memorizes your face while the bailiff flicks a bright silver mark into your palm.";
          }
        },
        {
          label: "Keep your head down and walk past",
          sub: "Stay clean; stay alone",
          effect: (s, eng) => {
            eng.modifyStat("grit", 5);
            eng.modifyStat("conviction", -5);
            eng.updateBond("nora", {
              role: "Old Street Face",
              trustDelta: -10,
              memory: "You saw her cornered and kept walking."
            });
            return "You pull your coat shut and drift into the sheep-sellers. A minute later, a truncheon cracks in the alley behind you. Not your mess.";
          }
        }
      ]
    },

    /* 2. CAPTAIN HALLOWAY IN THE CULVERT (also targeted by Redwater Ague injection!) */
    {
      id: "core_halloway_ditch",
      title: "Man in the Drainage Ditch",
      milestone: true,
      weight: 34,
      req: (s) => s.turn >= 1,
      text: () =>
        `In freezing sleet along the milestone road, you find a deserter from the Goldwall Chapter slumped in a culvert. His gilded surcoat is caked in mud; dark marsh-rot creeps in black veins up his left forearm. Up on the ridge, Warden hounds bay in the dark.`,
      choices: [
        {
          label: "Drag him under the roots and bind his arm",
          sub: "Risk rot and a hanging for mercy",
          effect: (s, eng) => {
            eng.setFlag("harbored_halloway", true);
            eng.modifyStat("health", -8);
            eng.modifyStat("conviction", 18);
            eng.modifyStat("affinity", 10);
            eng.updateBond("halloway", {
              trustDelta: 45,
              memory: "You hid him from the Warden hounds despite the rot.",
              toast: "Captain Halloway will remember that."
            });
            eng.recordEcho("Hid Captain Halloway from the Wardens");
            eng.queueStorylet("core_halloway_millbrook", 4);
            return "You haul him into a deadfall hollow and wrap clean rags tight over the black veins. The hounds lose the scent in the sleet. Before slipping off at first light, Halloway presses a dented Chapter signet into your fist.";
          }
        },
        {
          label: "Wave your lantern for the Wardens—rot spreads",
          sub: "Cold pragmatism; earn coin and clean standing",
          effect: (s, eng) => {
            eng.setFlag("turned_in_halloway", true);
            eng.modifyStat("wealth", 15);
            eng.modifyStat("renown", 12);
            eng.modifyStat("conviction", -18);
            eng.modifyStat("affinity", 8);
            eng.updateBond("halloway", {
              trustDelta: -80,
              status: "dead",
              memory: "Hanged in the ditch on your lantern signal."
            });
            eng.recordEcho("Signaled the Wardens to put down Halloway");
            return "Your lantern swings twice in the sleet. The Wardens don't even take him off the road. 'Pity rots whole counties,' their sergeant grunts, dropping a heavy purse into your cold hand.";
          }
        },
        {
          label: "Pry off his warded signet and leave him to the dark",
          sub: "Take the magic; leave the man",
          effect: (s, eng) => {
            eng.setFlag("robbed_halloway", true);
            eng.modifyStat("lore", 10);
            eng.modifyStat("guile", 6);
            eng.modifyStat("conviction", -22);
            eng.modifyStat("affinity", -15);
            eng.recordEcho("Robbed a dying deserter in the sleet");
            return "His fingers are too stiff to fight you off while you twist the humming brass seal from his gauntlet. By morning, only crows are left in the culvert.";
          }
        }
      ]
    },

    /* 3. EARLY COMPROMISE: THE CROOKED LEDGER */
    {
      id: "core_first_job",
      title: "The Short-Weighted Sacks",
      weight: 26,
      req: (s) => s.turn >= 1 && s.turn <= 4,
      text: (s, eng) => {
        const realm = eng.expansions.findInRegistry("realms", s.realmId);
        return `Working tally at a supply yard in ${realm?.name || "town"}, you catch the quartermaster cutting every tenth flour sack with chalk dust before it ships out to a border garrison. He notices you staring at the ledger and quietly slides three silver pieces beside your inkpot.`;
      },
      choices: [
        {
          label: "Pocket the silver and sign the tally clean",
          sub: "Easy coin; soldiers go hungry on your signature",
          effect: (s, eng) => {
            eng.setFlag("signed_chalk_ledger", true);
            eng.modifyStat("wealth", 16);
            eng.modifyStat("guile", 6);
            eng.modifyStat("conviction", -14);
            eng.recordEcho("Signed off on chalk-cut rations for silver");
            return "The coins are warm from his pocket. You dip your pen and mark every wagon full weight. Weeks later, you hear the garrison lost six men to winter fever.";
          }
        },
        {
          label: "Slash open a sack in front of the wagon drivers",
          sub: "Burn the quartermaster; earn bruises and respect",
          effect: (s, eng) => {
            eng.modifyStat("health", -6);
            eng.modifyStat("renown", 14);
            eng.modifyStat("conviction", 16);
            eng.modifyStat("grit", 5);
            eng.recordEcho("Exposed a crooked quartermaster in front of the drivers");
            return "White chalk pours across the mud. The drivers nearly hang him on the spot. His hired toughs catch you behind the stables two nights later, but nobody tries to buy you cheaply again.";
          }
        },
        {
          label: "Copy his private ledger and say nothing yet",
          sub: "Quiet leverage for later",
          effect: (s, eng) => {
            eng.setFlag("has_quartermaster_leverage", true);
            eng.modifyStat("guile", 10);
            eng.modifyStat("lore", 4);
            return "You sign cleanly—then slip a second sheet under the candle after he leaves. Knowledge ages better than silver.";
          }
        }
      ]
    }
  ];
})(window);
