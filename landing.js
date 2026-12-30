(() => {
  "use strict";

  const demo = document.querySelector("#ausprobieren");
  const scene = demo.querySelector("#demo-scene");
  const modes = [...demo.querySelectorAll("[data-mode]")];
  const locationLabel = demo.querySelector("[data-location]");
  const compass = demo.querySelector("[data-compass]");
  const distance = demo.querySelector("[data-distance]");
  const label = demo.querySelector("[data-demo-label]");
  const title = demo.querySelector("[data-demo-title]");
  const description = demo.querySelector("[data-demo-description]");
  const destinations = demo.querySelector("[data-destinations]");
  const destinationButtons = [...destinations.querySelectorAll("[data-destination]")];
  const action = demo.querySelector("[data-demo-action]");
  const progress = demo.querySelector(".demo-progress");
  const reset = demo.querySelector("[data-demo-reset]");

  const quest = [
    {
      title: "Zum Swamplight-Anwesen",
      description: "Folge dem Wegweiser zu deinem nächsten Questschritt.",
      action: "Ein Stück laufen",
      distance: "184 m",
      bearing: 20,
      progress: 14
    },
    {
      title: "Zum Swamplight-Anwesen",
      description: "Noch 54 Meter. Der Wegweiser zeigt dir weiterhin dein Ziel.",
      action: "Bis zum Ziel laufen",
      distance: "54 m",
      bearing: 12,
      progress: 70
    },
    {
      label: "Wegbuch / Angekommen",
      title: "Sprich mit Stinky",
      description: "Du bist angekommen. Das Wegbuch wechselt zum nächsten Schritt.",
      action: "Von vorn beginnen",
      distance: "0 m",
      bearing: 0,
      progress: 100
    }
  ];
  const dungeon = [
    {
      label: "Dungeon / Die Todesminen",
      title: "Dungeonquest teilen?",
      description: "Du betrittst mit deiner Gruppe die Todesminen und hast eine passende Quest im Log.",
      action: "Im Questlog öffnen",
      progress: 45
    },
    {
      label: "Simuliertes Questlog",
      title: "Rote Seidenbandanas",
      description: "Routy hat die passende Quest geöffnet. Von hier aus kannst du sie im Spiel mit der Gruppe teilen.",
      action: "Von vorn beginnen",
      progress: 100
    }
  ];
  const places = {
    flight: {
      title: "Zum Flugmeister",
      description: "Deine Questroute ist jetzt pausiert. Der Wegweiser zeigt zum Flugpunkt von Theramore.",
      distance: "230 m",
      bearing: 42
    },
    merchant: {
      title: "Zum Händler",
      description: "Deine Questroute ist jetzt pausiert. Der Wegweiser zeigt zum Händler in Theramore.",
      distance: "96 m",
      bearing: -28
    }
  };

  let mode = "quest";
  let step = 0;
  let destination = "";

  function currentView() {
    if (mode === "quest") {
      return { label: "Wegbuch / Nächster Schritt", location: "Düstermarschen", ...quest[step] };
    }
    if (mode === "dungeon") {
      return { location: "Dungeon-Beispiel", ...dungeon[step] };
    }
    if (destination) {
      return {
        label: "Eigenes Ziel / Quest pausiert",
        location: "Theramore",
        action: "Quest fortsetzen",
        progress: 60,
        ...places[destination]
      };
    }
    return {
      label: "Eigenes Ziel",
      location: "Theramore",
      title: "Kurz woanders hin?",
      description: "Wähle ein Ziel. Routy merkt sich, wo du in deiner Questroute warst.",
      progress: 12
    };
  }

  function render() {
    const view = currentView();
    scene.dataset.scene = mode;
    locationLabel.textContent = view.location;
    label.textContent = view.label;
    title.textContent = view.title;
    description.textContent = view.description;

    compass.hidden = !view.distance;
    distance.textContent = view.distance ?? "";
    compass.style.setProperty("--bearing", (view.bearing ?? 0) + "deg");
    progress.style.setProperty("--progress", view.progress + "%");

    for (const button of modes) {
      button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
    }
    destinations.hidden = mode !== "waypoint";
    for (const button of destinationButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.destination === destination));
    }
    action.hidden = !view.action;
    action.firstChild.textContent = view.action ? view.action + " " : "";
  }

  function replay() {
    if (mode !== "waypoint") step = 0;
    destination = "";
    render();
  }

  for (const button of modes) {
    button.addEventListener("click", () => {
      if (mode === button.dataset.mode) return;
      if (button.dataset.mode === "dungeon") step = 0;
      if (mode === "dungeon") step = 0;
      mode = button.dataset.mode;
      destination = "";
      render();
    });
  }
  for (const button of destinationButtons) {
    button.addEventListener("click", () => {
      destination = button.dataset.destination;
      render();
    });
  }
  action.addEventListener("click", () => {
    if (mode === "waypoint") {
      mode = "quest";
      destination = "";
    } else {
      const sequence = mode === "quest" ? quest : dungeon;
      step = (step + 1) % sequence.length;
    }
    render();
  });
  reset.addEventListener("click", replay);
  render();
})();
