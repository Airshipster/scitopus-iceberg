const dialog = document.getElementById("legal-dialog");

const closeButton = document.getElementById("legal-close");

const year = document.getElementById("footer-year");

if (year) year.textContent = String((new Date).getFullYear());

let documentsPromise = null, lastTrigger = null, requestId = 0;

async function documents() {
    if (!documentsPromise) documentsPromise = fetch("legal.json", {
        cache: "no-store"
    }).then(response => {
        if (!response.ok) throw new Error("Legal information unavailable");
        return response.json();
    }).catch(error => {
        documentsPromise = null;
        throw error;
    });
    return documentsPromise;
}

for (const link of document.querySelectorAll("[data-legal]")) link.addEventListener("click", async event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const current = ++requestId;
    try {
        const doc = (await documents())[link.dataset.legal];
        if (current !== requestId) return;
        if (!doc || !Array.isArray(doc.body)) throw new Error("Legal document unavailable");
        document.getElementById("legal-title").textContent = doc.title;
        document.getElementById("legal-description").textContent = doc.description;
        const paragraphs = doc.body.map(text => {
            const p = document.createElement("p");
            p.textContent = text;
            return p;
        });
        document.getElementById("legal-body").replaceChildren(...paragraphs);
        lastTrigger = link;
        if (!dialog.open) dialog.showModal();
        closeButton.focus();
    } catch {
        if (current === requestId) window.location.assign(link.href);
    }
});

closeButton.addEventListener("click", () => dialog.close());

dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
});

dialog.addEventListener("close", () => {
    if (lastTrigger?.isConnected) lastTrigger.focus();
    lastTrigger = null;
});