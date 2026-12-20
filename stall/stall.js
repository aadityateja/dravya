
const chambers = [

{
    title: "THE QUANTUM SEA",
    description: "Before familiar structures. A world of fields and interactions.",
    words: [
        "QUARKS", "GLUONS", "COLOUR CHARGE",
        "CONFINEMENT", "QUANTUM FIELDS",
        "VACUUM", "FLUCTUATIONS", "ENERGY"
    ],
    color: "#111d36"
},

{
    title: "THE HADRON ROOM",
    description: "Quarks and gluons. Bound into composite particles.",
    words: [
        "PROTONS", "NEUTRONS", "MESONS",
        "BARYONS", "SPIN", "HADRONS",
        "STRONG INTERACTION"
    ],
    color: "#18213a"
},

{
    title: "THE NUCLEAR ROOM",
    description: "Nuclei. Binding energy. The architecture of the atomic nucleus.",
    words: [
        "NUCLEI", "ISOTOPES", "BINDING ENERGY",
        "NUCLEAR FORCE", "RADIOACTIVITY",
        "FISSION", "FUSION"
    ],
    color: "#172b36"
},

{
    title: "THE ATOMIC ROOM",
    description: "Electrons. Probability. The emergence of elements.",
    words: [
        "ELECTRONS", "ORBITALS", "PROBABILITY",
        "ENERGY LEVELS", "ELEMENTS",
        "SPECTRA", "ATOMS"
    ],
    color: "#18243d"
},

{
    title: "THE MOLECULAR ROOM",
    description: "Atoms connect. Structures emerge. Chemistry begins.",
    words: [
        "MOLECULES", "BONDS", "COVALENT",
        "IONIC", "VIBRATIONS",
        "REACTIONS", "CHEMISTRY"
    ],
    color: "#242039"
},

{
    title: "THE MATERIAL WORLD",
    description: "Molecular organisation becomes the materials around us.",
    words: [
        "CRYSTALS", "LATTICES", "METALS",
        "SOLIDS", "LIQUIDS",
        "POLYMERS", "STRUCTURE"
    ],
    color: "#26302b"
},

{
    title: "THE WORLD ROOM",
    description: "Mountains, oceans, planets, stars. The world we inhabit.",
    words: [
        "MOUNTAINS", "OCEANS", "ATMOSPHERE",
        "PLANETS", "STARS", "GALAXIES",
        "LIFE", "COSMOS"
    ],
    color: "#18263a"
}

];

let current = 0;

const opening = document.getElementById("opening");
const chamber = document.getElementById("chamber");
const ending = document.getElementById("ending");

const universe = document.getElementById("universe");

function showScreen(screen) {
    [opening, chamber, ending].forEach(s => {
        s.classList.remove("active");
    });

    screen.classList.add("active");
}

function enterInstallation() {
    current = 0;
    showChamber();
}

function showChamber() {

    if (current >= chambers.length) {
        showScreen(ending);
        return;
    }

    const data = chambers[current];

    showScreen(chamber);

    document.getElementById("chapter-label").textContent =
        `CHAMBER 0${current + 1}`;

    document.getElementById("progress").textContent =
        `0${current + 1} / 07`;

    document.getElementById("chapter-title").textContent =
        data.title;

    document.getElementById("chapter-description").textContent =
        data.description;

    document.getElementById("door-label").textContent =
        current === chambers.length - 1
        ? "EXIT THE INSTALLATION"
        : "NEXT CHAMBER";

    universe.style.background =
        `radial-gradient(ellipse at 50% 50%, ${data.color}, #050609 85%)`;

    const field = document.getElementById("word-field");
    field.innerHTML = "";

    data.words.forEach((word, i) => {

        const el = document.createElement("span");

        el.className = "word";
        el.textContent = word;

        el.style.left = `${8 + Math.random() * 78}%`;
        el.style.top = `${8 + Math.random() * 75}%`;

        el.style.animationDelay = `${i * -0.8}s`;
        el.style.animationDuration =
            `${6 + Math.random() * 5}s`;

        field.appendChild(el);

    });

    document.getElementById("previous").disabled =
        current === 0;
}

document.getElementById("enter").addEventListener(
    "click", enterInstallation
);

document.getElementById("next").addEventListener(
    "click", () => {
        current++;
        showChamber();
    }
);

document.getElementById("previous").addEventListener(
    "click", () => {
        if (current > 0) {
            current--;
            showChamber();
        }
    }
);

document.getElementById("restart").addEventListener(
    "click", () => {
        current = 0;
        showScreen(opening);
    }
);
