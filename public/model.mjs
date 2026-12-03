export function normalize(value) {
    return String(value ?? "").toLocaleLowerCase("ru-RU").replaceAll("ё", "е").normalize("NFKC").trim();
}

export function filterTheories(theories, query) {
    const terms = normalize(query).split(/\s+/u).filter(Boolean);
    if (!terms.length) return theories;
    return theories.filter(theory => {
        const text = normalize([ theory.name, theory.description, ...theory.keywords || [], ...theory.videos.flatMap(video => [ video.title, video.channel ]) ].join(" "));
        return terms.every(term => text.includes(term));
    });
}

export function uniqueVideoCount(theories) {
    return new Set(theories.flatMap(theory => theory.videos.map(video => video.id))).size;
}

export function theoryCount(value) {
    const form = new Intl.PluralRules("ru-RU").select(value);
    return new Intl.NumberFormat("ru-RU").format(value) + " " + (form === "one" ? "тема" : form === "few" ? "темы" : "тем");
}

export function videoCount(value) {
    return new Intl.NumberFormat("ru-RU").format(value) + " видео";
}