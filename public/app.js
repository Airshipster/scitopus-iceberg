import { filterTheories, uniqueVideoCount, theoryCount, videoCount } from "./model.mjs";

const byId = id => document.getElementById(id);

const search = byId("search"), board = byId("iceberg-board"), levelsEl = byId("levels"), nav = byId("depth-nav");

const dialog = byId("topic-dialog"), closeButton = byId("dialog-close"), waterline = board.querySelector(".waterline");

const topicView = byId("topic-view"), playerView = byId("video-player-view"), playerMedia = byId("player-media");

const playerBack = byId("player-back"), playerClose = byId("player-close"), playerTitle = byId("player-title");

const playerChannel = byId("player-channel"), playerChannelName = byId("player-channel-name");

const playerAvatar = byId("player-avatar"), playerYoutube = byId("player-youtube");

const validVideoId = /^[A-Za-z0-9_-]{11}$/;

let data = null, topicsById = new Map, lastTrigger = null, lastVideoTrigger = null, topicScrollTop = 0;

function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function updateTheme() {
    const light = document.documentElement.dataset.theme === "light";
    const label = light ? "Включить тёмную тему" : "Включить светлую тему";
    byId("theme-toggle").setAttribute("aria-label", label);
    byId("theme-toggle").title = label;
}

byId("theme-toggle").addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    try {
        localStorage.setItem("scitopus-theme", next);
    } catch {}
    updateTheme();
});

updateTheme();

const menuToggle = byId("menu-toggle"), menu = byId("mobile-navigation"), menuBackdrop = byId("menu-backdrop");

function showMenu(open, restoreFocus = false) {
    menu.hidden = !open;
    menuBackdrop.hidden = !open;
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
    if (restoreFocus) menuToggle.focus();
}

menuToggle.addEventListener("click", () => showMenu(menu.hidden));

menuBackdrop.addEventListener("click", () => showMenu(false, true));

window.addEventListener("keydown", event => {
    if (event.key === "Escape" && !menu.hidden && !dialog.open) {
        showMenu(false, true);
        event.preventDefault();
    }
});

window.addEventListener("resize", () => {
    if (window.innerWidth >= 1024 && !menu.hidden) showMenu(false);
});

function syncWaterline() {
    const first = levelsEl.querySelector('[data-depth="1"]');
    waterline.hidden = !first;
    if (first) board.style.setProperty("--waterline", first.offsetTop + first.offsetHeight + "px");
}

window.addEventListener("resize", syncWaterline);

function render() {
    const matches = filterTheories(data.theories, search.value);
    const matching = new Set(matches.map(item => item.id));
    levelsEl.replaceChildren();
    nav.replaceChildren();
    for (const level of data.levels) {
        const items = data.theories.filter(item => item.level === level.id && matching.has(item.id));
        const section = element("section", "tier");
        section.id = "level-" + level.id;
        section.dataset.depth = String(level.id);
        section.setAttribute("aria-labelledby", "level-title-" + level.id);
        const label = element("div", "tier-label");
        label.append(element("span", "tier-index", String(level.id).padStart(2, "0")));
        const title = element("h2", "", level.name);
        title.id = "level-title-" + level.id;
        label.append(title, element("p", "", level.caption));
        const grid = element("div", "theory-grid");
        for (const topic of items) {
            const button = element("button", "theory-chip");
            button.type = "button";
            button.setAttribute("aria-haspopup", "dialog");
            button.setAttribute("aria-label", topic.name + ": открыть " + videoCount(topic.videos.length));
            button.append(element("span", "theory-name", topic.name), element("span", "theory-videos", videoCount(topic.videos.length)));
            button.addEventListener("click", () => openTopic(topic, button));
            grid.append(button);
        }
        section.append(label, grid);
        levelsEl.append(section);
        const jump = element("a", "", level.name);
        jump.href = "#" + section.id;
        nav.append(jump);
    }
    board.hidden = matches.length === 0;
    byId("empty-state").hidden = matches.length !== 0;
    byId("result-status").textContent = (search.value.trim() ? "Найдено: " : "На айсберге: ") + theoryCount(matches.length) + " · " + videoCount(uniqueVideoCount(matches));
    requestAnimationFrame(syncWaterline);
}

function updateUrl(topicId) {
    const url = new URL(window.location.href);
    if (topicId) url.searchParams.set("topic", topicId); else url.searchParams.delete("topic");
    history.replaceState(null, "", url);
}

function videoCard(video) {
    const link = element("button", "video-link");
    link.type = "button";
    link.title = video.title;
    link.setAttribute("aria-label", "Смотреть видео: " + video.title);
    link.addEventListener("click", () => openVideo(video, link));
    const frame = element("span", "video-preview");
    const image = element("img");
    image.src = "https://i.ytimg.com/vi/" + encodeURIComponent(video.id) + "/mqdefault.jpg";
    image.alt = "";
    image.loading = "lazy";
    image.referrerPolicy = "no-referrer";
    image.width = 320;
    image.height = 180;
    image.addEventListener("error", () => image.remove(), {
        once: true
    });
    frame.append(image);
    frame.append(element("span", "video-play-icon", "▶"));
    const copy = element("span", "video-copy");
    const author = element("span", "video-author"), avatar = element("span", "video-avatar");
    avatar.append(element("span", "video-avatar-fallback", (video.channel || "?").trim().slice(0, 1) || "?"));
    const avatarUrl = data.channels?.[video.channelId]?.avatarUrl;
    try {
        const url = new URL(avatarUrl);
        if (url.protocol === "https:" && [ "yt3.ggpht.com", "yt3.googleusercontent.com" ].includes(url.hostname)) {
            const picture = element("img");
            picture.src = url.href;
            picture.alt = "";
            picture.loading = "lazy";
            picture.referrerPolicy = "no-referrer";
            picture.width = 32;
            picture.height = 32;
            picture.addEventListener("error", () => picture.remove(), {
                once: true
            });
            avatar.append(picture);
        }
    } catch {}
    author.append(avatar, element("span", "", video.channel));
    const titleBox = element("span", "video-title-box");
    const title = element("span", "video-title", video.title);
    title.title = video.title;
    titleBox.append(title);
    copy.append(titleBox, author);
    link.append(frame, copy);
    return link;
}

function openVideo(video, trigger) {
    if (!validVideoId.test(video.id)) return;
    lastVideoTrigger = trigger;
    topicScrollTop = dialog.scrollTop;
    playerTitle.textContent = video.title;
    playerTitle.title = video.title;
    playerYoutube.href = "https://www.youtube.com/watch?v=" + encodeURIComponent(video.id);
    playerChannelName.textContent = video.channel || "Канал на YouTube";
    const channelId = typeof video.channelId === "string" ? video.channelId : "";
    if (channelId) {
        playerChannel.href = "https://www.youtube.com/channel/" + encodeURIComponent(channelId);
        playerChannel.title = video.channel || "";
    } else {
        playerChannel.removeAttribute("href");
        playerChannel.removeAttribute("title");
    }
    playerAvatar.replaceChildren(element("span", "video-avatar-fallback", (video.channel || "?").trim().slice(0, 1) || "?"));
    try {
        const url = new URL(data.channels?.[channelId]?.avatarUrl);
        if (url.protocol === "https:" && [ "yt3.ggpht.com", "yt3.googleusercontent.com" ].includes(url.hostname)) {
            const image = element("img");
            image.src = url.href;
            image.alt = "";
            image.width = 40;
            image.height = 40;
            image.referrerPolicy = "no-referrer";
            image.addEventListener("error", () => image.remove(), {
                once: true
            });
            playerAvatar.append(image);
        }
    } catch {}
    const iframe = element("iframe");
    iframe.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(video.id) + "?autoplay=1&playsinline=1&rel=0";
    iframe.title = video.title;
    iframe.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    playerMedia.replaceChildren(iframe);
    topicView.hidden = true;
    playerView.hidden = false;
    dialog.dataset.playing = "true";
    dialog.setAttribute("aria-labelledby", playerTitle.id);
    dialog.scrollTop = 0;
    requestAnimationFrame(() => playerBack.focus({
        preventScroll: true
    }));
}

function returnToTopic() {
    playerMedia.replaceChildren();
    playerView.hidden = true;
    topicView.hidden = false;
    delete dialog.dataset.playing;
    dialog.setAttribute("aria-labelledby", byId("dialog-title").id);
    dialog.scrollTop = topicScrollTop;
    requestAnimationFrame(() => {
        if (lastVideoTrigger?.isConnected) lastVideoTrigger.focus({
            preventScroll: true
        });
    });
}

function openTopic(topic, trigger = null) {
    lastTrigger = trigger;
    playerMedia.replaceChildren();
    playerView.hidden = true;
    topicView.hidden = false;
    delete dialog.dataset.playing;
    dialog.setAttribute("aria-labelledby", byId("dialog-title").id);
    const level = data.levels.find(item => item.id === topic.level);
    byId("dialog-level").textContent = level ? level.name : "";
    byId("dialog-title").textContent = topic.name;
    byId("dialog-description").textContent = topic.description;
    byId("dialog-count").textContent = videoCount(topic.videos.length);
    dialog.dataset.single = String(topic.videos.length === 1);
    dialog.dataset.many = String(topic.videos.length > 2);
    byId("dialog-videos").replaceChildren(...topic.videos.map(videoCard));
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    closeButton.focus();
    updateUrl(topic.id);
}

closeButton.addEventListener("click", () => dialog.close());

playerBack.addEventListener("click", returnToTopic);

playerClose.addEventListener("click", () => dialog.close());

dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
});

dialog.addEventListener("close", () => {
    playerMedia.replaceChildren();
    playerView.hidden = true;
    topicView.hidden = false;
    delete dialog.dataset.playing;
    dialog.setAttribute("aria-labelledby", byId("dialog-title").id);
    updateUrl(null);
    if (lastTrigger?.isConnected) lastTrigger.focus();
    lastTrigger = null;
    lastVideoTrigger = null;
});

search.addEventListener("input", () => {
    if (data) render();
});

async function start() {
    try {
        const response = await fetch("data.json", {
            cache: "no-store"
        });
        if (!response.ok) throw new Error("Data request failed");
        data = await response.json();
        if (data.schema !== 1 || !Array.isArray(data.levels) || !Array.isArray(data.theories) || data.theories.some(topic => !Array.isArray(topic.videos) || topic.videos.some(video => !validVideoId.test(video.id)))) throw new Error("Invalid data");
        topicsById = new Map(data.theories.map(topic => [ topic.id, topic ]));
        byId("total-theories").textContent = theoryCount(data.theories.length);
        byId("total-videos").textContent = videoCount(uniqueVideoCount(data.theories));
        if (data.linksCheckedAt) {
            const date = new Intl.DateTimeFormat("ru-RU", {
                day: "numeric",
                month: "long",
                year: "numeric",
                timeZone: "Asia/Baku"
            }).format(new Date(data.linksCheckedAt));
            byId("link-check-date").textContent = "; ссылки проверены " + date;
        }
        render();
        const topicId = new URL(window.location.href).searchParams.get("topic");
        if (topicId && topicsById.has(topicId)) openTopic(topicsById.get(topicId));
    } catch (error) {
        console.error("Iceberg data:", error);
        board.hidden = true;
        nav.replaceChildren();
        byId("load-error").hidden = false;
        byId("result-status").textContent = "Подборка не загрузилась";
    }
}

start();