(() => {
  "use strict";

  const places = {
    theramore: { name: "Theramore", detail: "Flugmeister auf der Insel", meters: 1240, turn: 32 },
    marsh: { name: "Swamplight-Anwesen", detail: "Am Steg in den Düstermarschen", meters: 260, turn: -38 },
    cave: { name: "Höhleneingang", detail: "Am Rand der Düstermarschen", meters: 820, turn: 53 },
    thanes: { name: "Halle der Thanen", detail: "Zum Instanzeingang navigieren", meters: 1760, turn: -20 },
    deadmines: { name: "Die Todesminen", detail: "Zum Instanzeingang navigieren", meters: 2180, turn: -50 },
    stockade: { name: "Das Verlies", detail: "Zum Instanzeingang navigieren", meters: 1940, turn: 17 },
    leather: { name: "Lederverarbeitungslehrer", detail: "Zum nächsten passenden Lehrer navigieren", meters: 640, turn: 21 }
  };
  const quests = [
    { name: "Jarl braucht Augen", detail: "Sammle unversehrte Spinnenaugen östlich vom Swamplight-Anwesen.", objective: "Unversehrte Spinnenaugen · 3/5", meters: 340, target: "Spinnengebiet · Düstermarschen", turn: -16 },
    { name: "Stinkies Flucht", detail: "Suche Stinki Ignatz in den Düstermarschen.", objective: "Stinki Ignatz finden", meters: 720, target: "Stinki Ignatz", turn: 41 },
    { name: "Rückkehr nach Theramore", detail: "Kehre für deine nächste Aufgabe nach Theramore zurück.", objective: "Questgeber in Theramore aufsuchen", meters: 1240, target: "Theramore", turn: 32 }
  ];
  const dungeons = [
    { id: "thanes", levels: [13, 18], zone: "Dun Morogh" },
    { id: "deadmines", levels: [17, 26], zone: "Westfall" },
    { id: "stockade", levels: [22, 30], zone: "Sturmwind" }
  ];
  const professions = {
    leatherworking: {
      label: "Lederverarbeitung", skill: "224 / 225",
      plan: "Bis 225 · Rüstungsset herstellen", materials: ["Schweres Leder", "Feiner Faden"], teacher: "leather"
    },
    cooking: {
      label: "Kochkunst", skill: "225 / 300",
      plan: "Bis 235 · Monsteromelett herstellen", materials: ["Riesenei", "Feine Gewürze"]
    },
    firstaid: {
      label: "Erste Hilfe", skill: "225 / 300",
      plan: "Bis 240 · Magiestoffverband herstellen", materials: ["Magiestoff"]
    }
  };
  const shareDemoQuest = "Rote Seidenbandanas";
  const mapPaths = {
    quest: "M134 98 151 81 126 65 91 49 61 19",
    marsh: "M134 98 151 81 126 65 91 49",
    cave: "M134 98 151 81 184 58 205 59 221 40 211 25 232 18",
    theramore: "M134 98 151 81 190 96 241 107 281 102"
  };

  const formatter = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 });
  let instance;

  function formatDistance(meters) {
    if (meters === 0) return "Angekommen";
    return meters < 1000 ? meters + " m" : formatter.format(meters / 1000) + " km";
  }

  function makeButton(label, action, option = "") {
    return '<button type="button" data-game-action="' + action + '" data-game-option="' + option + '">' + label + "</button>";
  }

  function init() {
    const root = document.getElementById("game-preview");
    if (!root || instance?.root === root) return;

    const find = (selector) => root.querySelector(selector);
    const list = (selector) => [...root.querySelectorAll(selector)];
    const panel = find("#game-panel");
    const panelTitle = find("#game-panel-title");
    const panelBody = find("#game-panel-body");
    const tracker = find("#game-tracker");
    const arrow = find("#game-arrow");
    const status = find("#game-live");
    const pauseButton = find('[data-game-action="pause"]');
    let panelOpener;
    let moveTimer;
    let state;

    function currentQuest() {
      return quests[state.quest];
    }

    function say(message) {
      if (status) status.textContent = message;
    }

    function write(selector, value) {
      const target = find(selector);
      if (target) target.textContent = value;
    }

    function stopMoving() {
      clearTimeout(moveTimer);
      moveTimer = undefined;
    }

    function render() {
      const quest = currentQuest();
      const detour = state.detour;
      const target = detour ? places[detour.id] : quest;
      const meters = detour ? detour.meters : state.meters;
      const paused = state.paused && !detour;

      root.dataset.gamePaused = state.paused ? "true" : "false";
      if (pauseButton) {
        const label = pauseButton.querySelector("[data-game-label]") || pauseButton;
        label.textContent = state.paused ? "Weiter" : "Pause";
        pauseButton.setAttribute("aria-pressed", String(state.paused));
      }
      write("#game-guide-status", detour ? "Questguide pausiert · Wegpunkt aktiv" : paused ? "Questguide pausiert" : "Questguide aktiv");
      write("#game-guide-step", quest.name);
      write("#game-guide-detail", quest.detail);
      write("#game-guide-objective", quest.objective);
      write("[data-game-text='progress']", quest.objective);
      write("#game-arrow-target", detour ? target.name : quest.target);
      write("#game-arrow-distance", formatDistance(meters));
      if (arrow) {
        arrow.hidden = paused;
        arrow.style.setProperty("--game-arrow-turn", target.turn + "deg");
      }
      if (tracker) tracker.hidden = !state.showQuests;

      const mapRoute = find("#game-map-route");
      if (mapRoute) {
        mapRoute.dataset.gameRoute = detour?.id || "quest";
        mapRoute.toggleAttribute("hidden", paused);
        mapRoute.style.visibility = paused ? "hidden" : "";
        const path = mapPaths[mapRoute.dataset.gameRoute];
        if (path) mapRoute.setAttribute("d", path);
        else mapRoute.removeAttribute("d");
      }
      root.dataset.gameChoosing = String(state.choosing);
      for (const destination of list("[data-game-destination]")) {
        destination.setAttribute("aria-pressed", String(destination.dataset.gameDestination === detour?.id));
        destination.hidden = !state.choosing;
      }
      for (const marker of list("[data-questie-marker]")) {
        marker.toggleAttribute("hidden", !state.showQuests);
        if (marker instanceof SVGElement) marker.style.visibility = state.showQuests ? "" : "hidden";
      }
      for (const button of list('[data-game-action="quests"]')) button.setAttribute("aria-pressed", String(state.showQuests));
      for (const button of list('[data-game-action="waypoint"]')) button.setAttribute("aria-pressed", String(state.choosing));
      for (const button of list('[data-game-action="walk"]')) button.disabled = paused || moveTimer !== undefined || meters === 0;
    }

    function closePanel(restoreFocus = true) {
      if (panel) {
        panel.hidden = true;
        delete panel.dataset.gamePanelKind;
      }
      state.panel = undefined;
      state.choosing = false;
      const opener = panelOpener;
      panelOpener = undefined;
      if (restoreFocus && opener?.isConnected) opener.focus();
    }

    function openPanel(kind, title, body, opener) {
      if (!panel || !panelTitle || !panelBody) return;
      if (opener) panelOpener = opener;
      state.panel = kind;
      state.choosing = kind === "waypoint";
      panel.dataset.gamePanelKind = kind;
      panelTitle.textContent = title;
      panelBody.innerHTML = body;
      panel.hidden = false;
      const close = panel.querySelector('[data-game-action="close-panel"]');
      if (close) close.focus({ preventScroll: true });
    }

    function setDestination(id) {
      if (!Object.hasOwn(places, id)) return;
      stopMoving();
      const target = places[id];
      state.detour = { id, meters: target.meters };
      state.paused = true;
      closePanel();
      render();
      say("Wegpunkt gesetzt. Ziel ist " + target.name + ". Weiter führt zurück zur Quest.");
    }

    function togglePause() {
      stopMoving();
      state.detour = undefined;
      state.paused = !state.paused;
      render();
      say(state.paused ? "Die Questroute ist pausiert." : "Die Questroute geht bei „" + currentQuest().name + "“ weiter.");
    }

    function walk() {
      if (moveTimer !== undefined || (state.paused && !state.detour)) return;
      const target = state.detour || state;
      if (target.meters === 0) return;
      moveTimer = setTimeout(() => {
        moveTimer = undefined;
        target.meters = Math.max(0, target.meters - 140);
        render();
        say(target.meters === 0 ? "Beispielziel erreicht." : "Noch " + formatDistance(target.meters) + " bis zum Ziel.");
      }, 360);
      render();
    }

    function skip() {
      stopMoving();
      state.detour = undefined;
      state.paused = false;
      state.quest = (state.quest + 1) % quests.length;
      state.meters = currentQuest().meters;
      render();
      say("Nächster Beispielschritt. " + currentQuest().name + ".");
    }

    function updateDungeonList() {
      const mode = panelBody.querySelector("[name='game-dungeon-mode']").value;
      const query = panelBody.querySelector("#game-dungeon-search").value.trim().toLocaleLowerCase("de");
      const visible = dungeons.filter(({ id, levels }) =>
        !query || (mode === "name" ? places[id].name.toLocaleLowerCase("de").includes(query) :
          /^\d+$/.test(query) && Number(query) >= levels[0] && Number(query) <= levels[1]));
      panelBody.querySelector("#game-dungeon-results").innerHTML = visible.length ? visible.map(({ id, levels, zone }) =>
        "<li><span><strong>" + places[id].name + "</strong><small>Stufe " + levels.join("–") + " · " + zone + "</small></span>" +
        makeButton("Route", "destination", id) + "</li>").join("") : "<li>Keine passenden Beispieldungeons.</li>";
    }

    function showDungeons(opener) {
      openPanel("dungeons", "Dungeons",
        '<div class="game-panel-filters"><label>Filtern nach <select name="game-dungeon-mode"><option value="name">Name</option><option value="level">Stufe</option></select></label>' +
        '<label for="game-dungeon-search">Suche</label><input id="game-dungeon-search" type="search" placeholder="Dungeonname"></div>' +
        '<ul class="game-panel-list" id="game-dungeon-results"></ul>', opener);
      updateDungeonList();
    }

    function updateProfession() {
      const profession = professions[panelBody.querySelector("#game-profession").value];
      panelBody.querySelector("#game-profession-plan").innerHTML =
        '<p><strong>' + profession.label + "</strong> · " + profession.skill + "</p><p>" + profession.plan + "</p>" +
        '<h4>Einkaufsliste</h4><ul class="game-panel-list">' + profession.materials.map((material) =>
          "<li>" + material + "</li>").join("") + "</ul>" +
        (profession.teacher ? makeButton("Lehrer finden", "destination", profession.teacher) : "");
    }

    function showProfessions(opener) {
      openPanel("professions", "Berufe",
        '<label for="game-profession">Beruf</label> <select id="game-profession">' +
        Object.entries(professions).map(([id, profession]) => '<option value="' + id + '">' + profession.label + "</option>").join("") +
        '</select><div id="game-profession-plan"></div>', opener);
      updateProfession();
    }

    function showWaypoint(opener) {
      openPanel("waypoint", "Weg setzen",
        '<p>Wähle einen Zielpunkt auf der Karte.</p><ul class="game-panel-list">' +
        ["theramore", "marsh", "cave"].map((id) =>
          "<li><span><strong>" + places[id].name + "</strong><small>" + places[id].detail + "</small></span>" +
          makeButton("Ziel setzen", "destination", id) + "</li>").join("") + "</ul>", opener);
      render();
    }

    function showServices(opener) {
      openPanel("services", "Dienste",
        '<ul class="game-panel-list"><li><span>Flugmeister · Theramore</span>' +
        makeButton("Route", "destination", "theramore") + "</li><li><span>Lederverarbeitungslehrer</span>" +
        makeButton("Route", "destination", "leather") + "</li></ul>", opener);
    }

    function updateSearch() {
      const query = panelBody.querySelector("#game-lookup").value.trim().toLocaleLowerCase("de");
      const results = [...quests, ...Object.values(places)].filter((entry) => entry.name.toLocaleLowerCase("de").includes(query));
      panelBody.querySelector("#game-lookup-results").innerHTML =
        results.map((entry) => "<li><span><strong>" + entry.name + "</strong><small>" + entry.detail + "</small></span></li>").join("") ||
        "<li>Keine passenden Beispieldaten.</li>";
    }

    function showSearch(opener) {
      openPanel("search", "Suche",
        '<label for="game-lookup">Quests und Orte</label> <input id="game-lookup" type="search" placeholder="Name eingeben">' +
        '<ul class="game-panel-list" id="game-lookup-results"></ul>', opener);
      updateSearch();
    }

    function showQuestShareDemo(opener) {
      openPanel("quest-share", "Dungeonquest teilen?",
        '<p class="game-demo-context">Vorschau · Die Todesminen · Gruppe</p>' +
        '<p class="game-share-quest"><strong>„' + shareDemoQuest + '“</strong> <span>(1 von 1)</span></p>' +
        '<p>Wähle die Quest bei Bedarf im Blizzard-Questlog aus und klicke dann auf „Quest teilen“.</p>' +
        '<div class="game-share-actions">' + makeButton("Im Questlog öffnen", "quest-share-log") + "</div>", opener);
    }

    function showQuestShareLog() {
      openPanel("quest-log", "Blizzard-Questlog",
        '<p class="game-demo-context">Simuliertes Questlog · Die Todesminen</p>' +
        '<div class="game-quest-demo-log"><ul aria-label="Angenommene Quests">' +
        '<li aria-current="true">' + shareDemoQuest + '</li></ul>' +
        '<div class="game-quest-demo-detail"><h3>' + shareDemoQuest + '</h3>' +
        '<p>Angenommen · Mit der Gruppe teilbar</p>' +
        '<div class="game-share-actions">' + makeButton("Quest teilen", "quest-share-send") + '</div>' +
        '<p id="game-quest-share-status" role="status">Die Vorschau simuliert das Teilen.</p></div></div>');
    }

    function simulateQuestShare(button) {
      button.disabled = true;
      button.textContent = "Geteilt (Demo)";
      write("#game-quest-share-status", "Im Beispiel wurde „" + shareDemoQuest + "“ mit der Gruppe geteilt.");
    }

    function reset() {
      stopMoving();
      state = { quest: 0, meters: quests[0].meters, showQuests: true, paused: false, choosing: false };
      closePanel(false);
      render();
      say("Beispielroute. Wähle eine Aktion im Wegbuch.");
    }

    root.addEventListener("click", (event) => {
      const destination = event.target.closest("[data-game-destination]");
      if (destination && !destination.hidden && state.choosing) {
        setDestination(destination.dataset.gameDestination);
        return;
      }
      const button = event.target.closest("[data-game-action]");
      if (!button) return;
      switch (button.dataset.gameAction) {
        case "pause": togglePause(); break;
        case "walk": walk(); break;
        case "skip": skip(); break;
        case "quests":
          state.showQuests = !state.showQuests;
          render();
          say(state.showQuests ? "Questie-Anzeige eingeblendet." : "Questie-Anzeige ausgeblendet.");
          break;
        case "dungeons": showDungeons(button); break;
        case "professions": showProfessions(button); break;
        case "quest-share-demo": showQuestShareDemo(button); break;
        case "quest-share-log": showQuestShareLog(); break;
        case "quest-share-send": simulateQuestShare(button); break;
        case "waypoint":
          if (state.choosing) { closePanel(); render(); } else showWaypoint(button);
          break;
        case "services": showServices(button); break;
        case "search": showSearch(button); break;
        case "windows":
          root.dispatchEvent(new CustomEvent("routy:arrange", { bubbles: true }));
          break;
        case "destination": setDestination(button.dataset.gameOption); break;
        case "close-panel": closePanel(); render(); break;
        case "menu":
          closePanel(false);
          render();
          root.dispatchEvent(new CustomEvent("routy:settings", { bubbles: true }));
          break;
      }
      if (state.panel !== "waypoint" && root.dataset.gameChoosing === "true") render();
    });

    root.addEventListener("input", (event) => {
      const target = event.target;
      if (target.id === "game-dungeon-search") updateDungeonList();
      if (target.id === "game-lookup") updateSearch();
    });

    root.addEventListener("change", (event) => {
      const target = event.target;
      if (target.name === "game-dungeon-mode") {
        panelBody.querySelector("#game-dungeon-search").placeholder = target.value === "name" ? "Dungeonname" : "Deine Stufe";
        panelBody.querySelector("#game-dungeon-search").value = "";
        updateDungeonList();
      }
      if (target.id === "game-profession") updateProfession();
    });

    root.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || !state.panel) return;
      event.preventDefault();
      closePanel();
      render();
    });

    instance = { root, reset };
    reset();
    if (!root.hidden && new URLSearchParams(location.search).get("demo") === "questteilen") {
      showQuestShareDemo(find("[data-game-action='quest-share-demo']"));
    }
  }

  window.RoutyGame = { init, reset: () => instance?.reset() };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
