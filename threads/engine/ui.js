/* ============================================================================
   THREADS — ENGINE / UI CONTROLLER
   Zero lore. Purely reactive to GameBus events + Sidebar Injection + Mobile Nav.
   ============================================================================ */

(function (global) {
  "use strict";

  const ThreadsCore = (global.ThreadsCore = global.ThreadsCore || {});
  const { clamp, escapeHTML } = ThreadsCore.utils;

  class UIController {
    constructor(engine) {
      this.engine = engine;
      this.bus = engine.bus;

      this.el = {
        screenCreator: document.getElementById("screen-creator"),
        screenGame: document.getElementById("screen-game"),
        topbarStatus: document.getElementById("topbar-status"),
        hdrRealm: document.getElementById("hdr-realm"),
        hdrDate: document.getElementById("hdr-date"),
        btnSaveLife: document.getElementById("btn-save-life"),
        btnLoadLife: document.getElementById("btn-load-life"),
        btnNewLife: document.getElementById("btn-new-life"),
        expCountBadge: document.getElementById("exp-count-badge"),
        toastContainer: document.getElementById("memory-toast-container"),

        // Mobile Bottom Nav
        mobileNav: document.getElementById("mobile-nav"),
        mnavHp: document.getElementById("mnav-hp"),
        mnavCoin: document.getElementById("mnav-coin"),

        // Creator
        inputName: document.getElementById("input-name"),
        selectRealm: document.getElementById("select-realm"),
        selectLineage: document.getElementById("select-lineage"),
        selectUpbringing: document.getElementById("select-upbringing"),
        selectSpark: document.getElementById("select-spark"),
        selectOmen: document.getElementById("select-omen"),
        descRealm: document.getElementById("desc-realm"),
        descLineage: document.getElementById("desc-lineage"),
        descUpbringing: document.getElementById("desc-upbringing"),
        descSpark: document.getElementById("desc-spark"),
        descOmen: document.getElementById("desc-omen"),

        // Game
        threadFeed: document.getElementById("thread-feed"),
        stagePanel: document.getElementById("stage-panel"),
        sbName: document.getElementById("sb-name"),
        sbAge: document.getElementById("sb-age"),
        sbMeta: document.getElementById("sb-meta"),
        sbOmen: document.getElementById("sb-omen"),
        sbInjectedPanels: document.getElementById("sb-injected-panels"),
        sbVitals: document.getElementById("sb-vitals"),
        sbAttributes: document.getElementById("sb-attributes"),
        sbAxes: document.getElementById("sb-axes"),
        sbBonds: document.getElementById("sb-bonds"),
        sbEchoes: document.getElementById("sb-echoes"),

        // Expansion Modal
        modalExp: document.getElementById("modal-expansions"),
        expList: document.getElementById("expansion-list"),
        busLogList: document.getElementById("bus-log-list"),
        importInput: document.getElementById("import-json-input"),
        importStatus: document.getElementById("import-status")
      };

      this._bindDOM();
      this._bindBus();
      this.refreshCreatorOptions();
      this.randomizeCreator();
      this.syncSaveButtons();
      this.renderExpansionModal();
    }

    _scrollToTop() {
      global.scrollTo(0, 0);
      requestAnimationFrame(() => global.scrollTo(0, 0));
    }

    setMobileView(view) {
      const target = view === "sheet" ? "sheet" : "thread";
      this.el.screenGame.setAttribute("data-mobile-view", target);

      if (this.el.mobileNav) {
        this.el.mobileNav.querySelectorAll(".mobile-nav-btn").forEach((btn) => {
          btn.classList.toggle("active", btn.dataset.mobileTarget === target);
        });
      }

      this._scrollToTop();

      if (target === "thread") {
        requestAnimationFrame(() => {
          this.el.threadFeed.scrollTop = this.el.threadFeed.scrollHeight;
        });
      }
    }

    _bindDOM() {
      document.getElementById("btn-random-name").addEventListener("click", () => {
        this.el.inputName.value = this.engine.generateRandomName();
      });

      document.getElementById("btn-randomize-all").addEventListener("click", () => {
        this.randomizeCreator();
      });

      document.getElementById("btn-start-life").addEventListener("click", () => {
        this.engine.createCharacter({
          name: this.el.inputName.value,
          realmId: this.el.selectRealm.value,
          lineageId: this.el.selectLineage.value,
          upbringingId: this.el.selectUpbringing.value,
          sparkId: this.el.selectSpark.value,
          omenId: this.el.selectOmen.value
        });
      });

      this.el.btnSaveLife.addEventListener("click", () => {
        if (this.engine.saveGame()) {
          this.showMemoryToast("Thread saved to browser.");
          this.syncSaveButtons();
        }
      });

      this.el.btnLoadLife.addEventListener("click", () => {
        if (!this.engine.loadGame()) {
          this.showMemoryToast("Could not load saved thread.");
        }
      });

      this.el.btnNewLife.addEventListener("click", () => {
        this.el.screenGame.hidden = true;
        this.el.topbarStatus.hidden = true;
        this.el.btnNewLife.hidden = true;
        this.el.btnSaveLife.hidden = true;
        if (this.el.mobileNav) this.el.mobileNav.hidden = true;
        this.el.screenCreator.hidden = false;
        this.refreshCreatorOptions();
        this.syncSaveButtons();
        this._scrollToTop();
      });

      // Mobile Bottom Bar View Switcher
      if (this.el.mobileNav) {
        this.el.mobileNav.querySelectorAll(".mobile-nav-btn").forEach((btn) => {
          btn.addEventListener("click", () => {
            this.setMobileView(btn.dataset.mobileTarget);
          });
        });
      }

      const bindDesc = (sel, descEl, regType, updateTheme = false) => {
        sel.addEventListener("change", () => {
          const item = this.engine.expansions.findInRegistry(regType, sel.value);
          descEl.textContent = item?.desc || "";
          if (updateTheme && item) this.applyRealmTheme(item.id);
        });
      };
      bindDesc(this.el.selectRealm, this.el.descRealm, "realms", true);
      bindDesc(this.el.selectLineage, this.el.descLineage, "lineages");
      bindDesc(this.el.selectUpbringing, this.el.descUpbringing, "upbringings");
      bindDesc(this.el.selectSpark, this.el.descSpark, "sparks");
      bindDesc(this.el.selectOmen, this.el.descOmen, "omens");

      // Expansion Modal Controls
      document.getElementById("btn-open-expansions").addEventListener("click", () => {
        this.renderExpansionModal();
        this.el.modalExp.hidden = false;
      });
      document.getElementById("btn-close-expansions").addEventListener("click", () => {
        this.el.modalExp.hidden = true;
      });
      this.el.modalExp.addEventListener("click", (e) => {
        if (e.target === this.el.modalExp) this.el.modalExp.hidden = true;
      });

      document.querySelectorAll(".tab-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
          document.querySelectorAll(".tab-pane").forEach((p) => p.classList.remove("active"));
          btn.classList.add("active");
          document.getElementById(btn.dataset.tab).classList.add("active");
          if (btn.dataset.tab === "tab-bus") this.renderBusLog();
        });
      });

      document.getElementById("btn-clear-bus").addEventListener("click", () => {
        this.bus.clearLog();
        this.renderBusLog();
      });

      document.getElementById("btn-load-sample-json").addEventListener("click", () => {
        this.el.importInput.value = JSON.stringify(
          {
            id: "pack-kettle-raiders",
            name: "Kettle-Rig Raiders of Brinewatch",
            version: "1.0.0",
            author: "You",
            description: "Adds a coal-barge raider event and injects a stowaway option into Core's Toll-Gate Wagons.",
            content: {
              storylets: [
                {
                  id: "kettle_rig_drop",
                  title: "Grapples Through the Fog",
                  weight: 35,
                  requires: { minAge: 12 },
                  text: "A soot-blackened air-barge drops out of the low cloud deck above the ridge, boiler hissing. A deckhand leans over the brass rail with a rope-ladder and a crooked grin.",
                  choices: [
                    {
                      label: "Catch the ladder and sign on with the rig",
                      sub: "Head straight for the Brinewatch docks",
                      effects: {
                        stats: { guile: 8, wealth: 12, renown: 5 },
                        changeRealm: "brinewatch",
                        echo: "Climbed aboard a Brinewatch kettle-rig mid-storm"
                      },
                      outcome: "Coal smoke stings your eyes as the barge climbs back into the overcast. Down below, every border wall looks small."
                    }
                  ]
                }
              ]
            },
            injectChoices: [
              {
                targetStorylet: "core_border_wagons",
                choice: {
                  label: "Stow away on a coal-barge bound for Brinewatch instead",
                  sub: "Injected by Kettle-Rig Raiders JSON Pack",
                  effects: {
                    stats: { guile: 6, wealth: 8 },
                    changeRealm: "brinewatch",
                    echo: "Stowed away on a Brinewatch coal-barge"
                  },
                  outcome: "You wedge yourself behind the ballast sacks while the mooring lines snap free, watching the toll-gate vanish in the fog."
                }
              }
            ]
          },
          null,
          2
        );
      });

      document.getElementById("btn-import-json").addEventListener("click", () => {
        try {
          const pack = this.engine.expansions.importFromJSON(this.el.importInput.value);
          this.el.importStatus.style.color = "var(--success)";
          this.el.importStatus.textContent = `✓ Registered & enabled "${pack.name}" (${pack.id})!`;
          this.renderExpansionModal();
        } catch (err) {
          this.el.importStatus.style.color = "var(--danger)";
          this.el.importStatus.textContent = `✕ Import failed: ${err.message}`;
        }
      });
    }

    _bindBus() {
      const enterGameView = () => {
        this.el.screenCreator.hidden = true;
        this.el.screenGame.hidden = false;
        this.el.topbarStatus.hidden = false;
        this.el.btnNewLife.hidden = false;
        this.el.btnSaveLife.hidden = false;
        if (this.el.mobileNav) this.el.mobileNav.hidden = false;
        this.syncSaveButtons();
        this.renderAllGameUI();
        this.setMobileView("thread");
      };

      this.bus.on("character:created", enterGameView);
      this.bus.on("game:loaded", () => {
        enterGameView();
        this.showMemoryToast("Resumed saved thread.");
      });

      this.bus.on("storylet:presented", () => this.renderAllGameUI());
      this.bus.on("choice:resolved", () => this.renderAllGameUI());
      this.bus.on("character:died", () => this.renderAllGameUI());
      this.bus.on("region:changed", ({ to }) => this.applyRealmTheme(to));
      this.bus.on("memory:recorded", ({ text }) => this.showMemoryToast(text));

      this.bus.on("expansion:toggled", () => {
        this.refreshCreatorOptions();
        this.renderExpansionModal();
        if (this.engine.state) this.renderAllGameUI();
      });

      this.bus.on("expansion:registered", () => this.updateExpansionBadge());
    }

    syncSaveButtons() {
      const hasSave = this.engine.hasSave();
      const onCreator = !this.el.screenCreator.hidden;
      this.el.btnLoadLife.hidden = !(hasSave && onCreator);
    }

    // Supports both CSS-defined realms (css/realms.css) AND zero-CSS inline theme objects!
    applyRealmTheme(realmId) {
      const root = document.documentElement;
      root.setAttribute("data-realm", realmId || "goldwall");

      const realm = this.engine.expansions.findInRegistry("realms", realmId);
      const t = realm?.theme;
      if (t) {
        if (t.accent) root.style.setProperty("--accent", t.accent);
        if (t.soft) root.style.setProperty("--accent-soft", t.soft);
        if (t.border) root.style.setProperty("--border-accent", t.border);
        if (t.glow) root.style.setProperty("--realm-glow", t.glow);
      } else {
        root.style.removeProperty("--accent");
        root.style.removeProperty("--accent-soft");
        root.style.removeProperty("--border-accent");
        root.style.removeProperty("--realm-glow");
      }
    }

    refreshCreatorOptions() {
      const populate = (sel, descEl, regType) => {
        const prev = sel.value;
        const items = this.engine.expansions.getRegistry(regType);
        sel.innerHTML = items
          .map((it) => `<option value="${escapeHTML(it.id)}">${escapeHTML(it.name)}</option>`)
          .join("");
        if (items.some((i) => i.id === prev)) sel.value = prev;
        const active = items.find((i) => i.id === sel.value) || items[0];
        if (descEl) descEl.textContent = active?.desc || "";
      };

      populate(this.el.selectRealm, this.el.descRealm, "realms");
      populate(this.el.selectLineage, this.el.descLineage, "lineages");
      populate(this.el.selectUpbringing, this.el.descUpbringing, "upbringings");
      populate(this.el.selectSpark, this.el.descSpark, "sparks");
      populate(this.el.selectOmen, this.el.descOmen, "omens");
      this.updateExpansionBadge();
    }

    randomizeCreator() {
      this.el.inputName.value = this.engine.generateRandomName();
      [
        this.el.selectRealm,
        this.el.selectLineage,
        this.el.selectUpbringing,
        this.el.selectSpark,
        this.el.selectOmen
      ].forEach((sel) => {
        if (sel.options.length > 0) {
          sel.selectedIndex = Math.floor(Math.random() * sel.options.length);
          sel.dispatchEvent(new Event("change"));
        }
      });
    }

    showMemoryToast(text) {
      const toast = document.createElement("div");
      toast.className = "memory-toast";
      toast.textContent = text;
      this.el.toastContainer.appendChild(toast);
      setTimeout(() => toast.remove(), 4800);
    }

    updateExpansionBadge() {
      const enabledCount = this.engine.expansions.getAllPacks().filter((p) => p.enabled).length;
      this.el.expCountBadge.textContent = enabledCount;
    }

    renderAllGameUI() {
      const s = this.engine.state;
      if (!s) return;

      this.applyRealmTheme(s.realmId);

      const realm = this.engine.expansions.findInRegistry("realms", s.realmId);
      const lineage = this.engine.expansions.findInRegistry("lineages", s.lineageId);
      const upbringing = this.engine.expansions.findInRegistry("upbringings", s.upbringingId);
      const spark = this.engine.expansions.findInRegistry("sparks", s.sparkId);
      const omen = this.engine.expansions.findInRegistry("omens", s.omenId);

      // Topbar
      this.el.hdrRealm.textContent = realm?.name || s.realmId;
      this.el.hdrDate.textContent = `Year ${s.calendar.year} · Month ${s.calendar.month} · Day ${s.calendar.day}`;

      // Mobile Quick Vitals
      if (this.el.mnavHp) this.el.mnavHp.textContent = `♥ ${s.stats.health}`;
      if (this.el.mnavCoin) this.el.mnavCoin.textContent = `◈ ${s.stats.wealth}`;

      // Sidebar Identity
      this.el.sbName.textContent = s.name;
      this.el.sbAge.textContent = s.alive ? `Age ${s.age}` : `Died at ${s.age}`;
      this.el.sbMeta.textContent = `${lineage?.name || ""} · ${upbringing?.name || ""} · ${spark?.name || ""}`;
      this.el.sbOmen.textContent = `Mark: ${omen?.name || ""}`;

      // Sidebar Expansion-Injected Widgets (GameBus filter:sidebarPanels)
      const injectedPanels = this.bus.applyFilters("filter:sidebarPanels", [], {
        state: s,
        engine: this.engine
      });
      this.el.sbInjectedPanels.innerHTML = injectedPanels
        .map(
          (p) => `
          <div class="panel injected-panel">
            <h3>
              <span>${escapeHTML(p.title)}</span>
              ${p.badge ? `<span class="stage-pack-tag">${escapeHTML(p.badge)}</span>` : ""}
            </h3>
            <div class="injected-panel-body">${p.html || ""}</div>
          </div>`
        )
        .join("");

      // Body & Standing
      const renownPct = clamp(((s.stats.renown + 100) / 200) * 100, 0, 100);
      this.el.sbVitals.innerHTML = `
        <div class="stat-row">
          <div class="stat-label"><span>Health</span><span>${s.stats.health}/100</span></div>
          <div class="bar-track"><div class="bar-fill" style="width:${s.stats.health}%;background:var(--danger)"></div></div>
        </div>
        <div class="stat-row">
          <div class="stat-label"><span>Coin</span><span>${s.stats.wealth}/100</span></div>
          <div class="bar-track"><div class="bar-fill" style="width:${s.stats.wealth}%;background:var(--accent)"></div></div>
        </div>
        <div class="stat-row">
          <div class="stat-label"><span>Standing</span><span>${s.stats.renown > 0 ? "+" : ""}${s.stats.renown}</span></div>
          <div class="bar-track"><div class="bar-fill" style="width:${renownPct}%;background:var(--arcane)"></div></div>
        </div>
      `;

      // Capabilities
      this.el.sbAttributes.innerHTML = [
        ["Might", s.stats.might],
        ["Lore", s.stats.lore],
        ["Guile", s.stats.guile],
        ["Grit", s.stats.grit]
      ]
        .map(([k, v]) => `<div class="attr-box"><span>${k}</span><span class="attr-val">${v}</span></div>`)
        .join("");

      // Temperament Axes
      const convPos = clamp(((s.stats.conviction + 100) / 200) * 100, 4, 96);
      const affPos = clamp(((s.stats.affinity + 100) / 200) * 100, 4, 96);
      this.el.sbAxes.innerHTML = `
        <div class="axis-item">
          <div class="axis-labels"><span>Ruthless</span><span>Merciful</span></div>
          <div class="axis-track"><div class="axis-marker" style="left:${convPos}%"></div></div>
        </div>
        <div class="axis-item">
          <div class="axis-labels"><span>Dark</span><span>Bright</span></div>
          <div class="axis-track"><div class="axis-marker" style="left:${affPos}%"></div></div>
        </div>
      `;

      // People
      const bonds = Object.values(s.relationships);
      if (bonds.length === 0) {
        this.el.sbBonds.innerHTML = `<p class="muted">No one owes you anything yet.</p>`;
      } else {
        this.el.sbBonds.innerHTML = bonds
          .map(
            (b) => `
            <div class="bond-card">
              <div class="bond-top">
                <strong>${escapeHTML(b.name)}</strong>
                <span class="bond-status ${b.status}">${escapeHTML(b.status)} · ${b.trust >= 0 ? "+" : ""}${b.trust}</span>
              </div>
              <div class="muted" style="font-size:0.75rem">${escapeHTML(b.role)}</div>
              ${b.memories[0] ? `<div class="bond-mem">"${escapeHTML(b.memories[0])}"</div>` : ""}
            </div>`
          )
          .join("");
      }

      // What Followed You
      const trailItems = [
        ...s.scars.map((sc) => `Scar / Mark: ${sc}`),
        ...s.echoes
      ];
      if (trailItems.length === 0) {
        this.el.sbEchoes.innerHTML = `<p class="muted">Clean hands—for now.</p>`;
      } else {
        this.el.sbEchoes.innerHTML = trailItems
          .map((item) => `<div class="echo-pill">${escapeHTML(item)}</div>`)
          .join("");
      }

      // Thread Feed
      this.el.threadFeed.innerHTML = s.thread
        .map(
          (entry) => `
          <article class="thread-entry ${entry.milestone ? "entry-milestone" : ""} ${entry.isDeath ? "entry-death" : ""}">
            <div class="entry-meta">
              <span>Age ${entry.age} · ${escapeHTML(entry.dateStr)}</span>
              <span>${escapeHTML(entry.realmName)}</span>
            </div>
            <div class="entry-title">${escapeHTML(entry.title)}</div>
            <p class="entry-text">${escapeHTML(entry.text)}</p>
            ${entry.choiceLabel ? `<div class="entry-choice-tag">Chosen: ${escapeHTML(entry.choiceLabel)}</div>` : ""}
            ${
              entry.deltas && entry.deltas.length
                ? `<div class="entry-deltas">${entry.deltas
                    .map((d) => `<span class="delta-chip ${d.type}">${escapeHTML(d.label)}</span>`)
                    .join("")}</div>`
                : ""
            }
          </article>`
        )
        .join("");

      requestAnimationFrame(() => {
        this.el.threadFeed.scrollTop = this.el.threadFeed.scrollHeight;
      });
      this.renderStagePanel();
    }

    renderStagePanel() {
      const s = this.engine.state;
      const st = this.engine.activeStorylet;

      if (!s.alive) {
        this.el.stagePanel.innerHTML = `
          <div class="step-box">
            <div>
              <h3 class="stage-title">Thread Snapped</h3>
              <p>Lasted ${s.turn} turns across the borderlands. Left ${s.echoes.length} echoes behind.</p>
            </div>
            <button class="btn btn-primary" id="btn-dead-restart">Start Another Thread →</button>
          </div>`;
        document.getElementById("btn-dead-restart").addEventListener("click", () => {
          this.el.btnNewLife.click();
        });
        return;
      }

      if (st) {
        this.el.stagePanel.innerHTML = `
          <div class="stage-header">
            <h3 class="stage-title">${escapeHTML(st.title)}</h3>
            <span class="stage-pack-tag">${escapeHTML(st.packName || "Core")}</span>
          </div>
          <p class="stage-body">${escapeHTML(st.resolvedText)}</p>
          <div class="choices-list" id="active-choices-list"></div>
        `;

        const listEl = document.getElementById("active-choices-list");
        this.engine.activeChoices.forEach((choice, idx) => {
          const btn = document.createElement("button");
          btn.className = `choice-btn ${choice.injectedBy ? "injected-choice" : ""}`;
          btn.innerHTML = `
            <div class="choice-label-row">
              <span>${escapeHTML(choice.label)}</span>
              ${choice.injectedBy ? `<span class="stage-pack-tag">❖ ${escapeHTML(choice.injectedBy)}</span>` : ""}
            </div>
            ${choice.sub ? `<span class="choice-sub">${escapeHTML(choice.sub)}</span>` : ""}
          `;
          btn.addEventListener("click", () => this.engine.chooseOption(idx));
          listEl.appendChild(btn);
        });
      } else {
        const nextStep = this.engine.calculateNextTimeStep();
        const reasonTag = nextStep.reason ? ` (${nextStep.reason})` : "";
        this.el.stagePanel.innerHTML = `
          <div class="step-box">
            <div>
              <h3 class="stage-title">Time Moves On</h3>
              <p>Next step: <strong>+${nextStep.amount} ${escapeHTML(nextStep.unit)}</strong>${escapeHTML(reasonTag)}</p>
            </div>
            <button class="btn btn-primary" id="btn-advance-time">Step Forward (+${nextStep.amount} ${escapeHTML(nextStep.unit)}) →</button>
          </div>
        `;
        document.getElementById("btn-advance-time").addEventListener("click", () => {
          this.engine.advanceTime();
        });
      }
    }

    renderExpansionModal() {
      this.updateExpansionBadge();
      const packs = this.engine.expansions.getAllPacks();

      this.el.expList.innerHTML = packs
        .map((p) => {
          const hooks = this.bus.countHooksForOwner(p.id);
          const storylets = this.engine.expansions.getBucketCount(p.id, "storylets");
          const realms = this.engine.expansions.getBucketCount(p.id, "realms");
          const lineages = this.engine.expansions.getBucketCount(p.id, "lineages");
          const cast = this.engine.expansions.getBucketCount(p.id, "cast");

          return `
            <div class="exp-card ${p.enabled ? "enabled" : ""}">
              <div>
                <div class="exp-title">${escapeHTML(p.name)}</div>
                <div class="exp-meta">ID: ${escapeHTML(p.id)} · v${escapeHTML(p.version)} · by ${escapeHTML(p.author)}</div>
                <p class="muted">${escapeHTML(p.description)}</p>
                <div class="exp-stats">
                  <span class="delta-chip">${storylets} Storylets</span>
                  <span class="delta-chip">${realms} Homelands</span>
                  <span class="delta-chip">${lineages} Folk</span>
                  ${cast > 0 ? `<span class="delta-chip">${cast} Cast</span>` : ""}
                  <span class="delta-chip echo">${hooks} Active Bus Hooks</span>
                </div>
              </div>
              <div>
                ${
                  p.locked
                    ? `<span class="badge">Core Locked</span>`
                    : `<button class="btn btn-sm ${p.enabled ? "btn-primary" : "btn-secondary"}" data-toggle-pack="${escapeHTML(p.id)}">
                         ${p.enabled ? "Enabled" : "Disabled"}
                       </button>`
                }
              </div>
            </div>`;
        })
        .join("");

      this.el.expList.querySelectorAll("[data-toggle-pack]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.togglePack;
          const pack = this.engine.expansions.packs.get(id);
          if (!pack) return;
          try {
            this.engine.expansions.toggle(id, !pack.enabled);
          } catch (err) {
            this.showMemoryToast(err.message);
          }
        });
      });

      this.renderBusLog();
    }

    renderBusLog() {
      if (this.bus.log.length === 0) {
        this.el.busLogList.innerHTML = `<p class="muted">No bus activity recorded yet.</p>`;
        return;
      }
      this.el.busLogList.innerHTML = this.bus.log
        .map(
          (entry) => `
          <div class="bus-entry">
            <span class="muted">[${escapeHTML(entry.time)}]</span>
            <span class="bus-kind">${escapeHTML(entry.kind)}</span>
            <strong>${escapeHTML(entry.name)}</strong>
            <span class="bus-owner">(${escapeHTML(entry.owner)})</span>
            ${entry.detail ? ` — ${escapeHTML(entry.detail)}` : ""}
          </div>`
        )
        .join("");
    }
  }

  ThreadsCore.UIController = UIController;
})(window);
