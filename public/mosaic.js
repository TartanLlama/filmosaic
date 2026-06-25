const entriesDiv = document.getElementById("entries");
const addBtn = document.getElementById("add");
const generateBtn = document.getElementById("generate");
const templateBtn = document.getElementById("template");
const resultImg = document.getElementById("result");

function addEntry(label = "", url = "") {
    const div = document.createElement("div");
    div.className = "entry";

    div.innerHTML = `
        <input type="text" placeholder="Category label" value="${label}">
        <input type="text" placeholder="Letterboxd or image URL" value="${url}">
      `;

    entriesDiv.appendChild(div);
}

addBtn.onclick = () => addEntry();

templateBtn.onclick = async () => {
    const categories = [...document.querySelectorAll(".entry")].map(div => {
        const [labelInput, urlInput] = div.querySelectorAll("input");
        return labelInput.value.trim();
    }).filter(e => e);

    if (categories.length === 0) {
        alert("Add at least one category.");
        return;
    }

    const res = await fetch("/api/template", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entries: categories })
    });

    const { template } = await res.json();
    const templateUrl = `${window.location.origin}/?t=${template}`;
    navigator.clipboard.writeText(templateUrl);
    alert("Template URL copied to clipboard!");
};

generateBtn.onclick = async () => {
    const entries = [...document.querySelectorAll(".entry")].map(div => {
        const [labelInput, urlInput] = div.querySelectorAll("input");
        return {
            label: labelInput.value.trim(),
            letterboxdUrl: urlInput?.value?.trim()
        };
    }).filter(e => e.label);

    if (entries.length === 0) {
        alert("Add at least one category.");
        return;
    }

    const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entries })
    });

    const blob = await res.blob();
    resultImg.src = URL.createObjectURL(blob);
};