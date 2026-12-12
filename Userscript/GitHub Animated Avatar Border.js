// ==UserScript==
// @name         GitHub Animated Avatar Border
// @namespace    http://tampermonkey.net/
// @version      2.0
// @description  Добавляет анимированную рамку для аватарки на GitHub.
// @downloadURL  https://github.com/smi-falcon/GitHub-Animated-Avatar-Border/raw/main/Userscript/GitHub%20Animated%20Avatar%20Border.js
// @updateURL    https://github.com/smi-falcon/GitHub-Animated-Avatar-Border/raw/main/Userscript/GitHub%20Animated%20Avatar%20Border.js
// @homepageURL  https://github.com/smi-falcon/GitHub-Animated-Avatar-Border
// @supportURL   https://github.com/smi-falcon/GitHub-Animated-Avatar-Border/issues
// @author       Falcon (https://github.com/smi-falcon)
// @match        https://github.com/*
// @match        https://gist.github.com/*
// @icon         https://github.githubassets.com/favicons/favicon.svg
// @icon64       https://github.githubassets.com/favicons/favicon.png
// @license      MIT
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const BORDER_THEMES = {
        "none":       { label: "None",        c1: null,      c2: null },
        "neon-blue":  { label: "Neon Blue",   c1: '#00f0ff', c2: '#0077ff' },
        "cyan":       { label: "Cyan",        c1: '#00ffff', c2: '#0099cc' },
        "emerald":    { label: "Emerald",     c1: '#00ff88', c2: '#009944' },
        "mint":       { label: "Mint",        c1: '#98ff98', c2: '#3cbf6e' },
        "gold":       { label: "Gold",        c1: '#ffd700', c2: '#ff8c00' },
        "sunset":     { label: "Sunset",      c1: '#ff6b6b', c2: '#ffa94d' },
        "fire":       { label: "Fire",        c1: '#ff4500', c2: '#ffaa00' },
        "crimson":    { label: "Crimson",     c1: '#ff2a55', c2: '#990020' },
        "pink":       { label: "Pink",        c1: '#ff69b4', c2: '#ff1493' },
        "lavender":   { label: "Lavender",    c1: '#c38fff', c2: '#7d3cff' },
        "ocean":      { label: "Ocean",       c1: '#0066ff', c2: '#00c9ff' },
        "vaporwave":  { label: "Vaporwave",   c1: '#ff71ce', c2: '#01cdfe' },
        "silver":     { label: "Silver",      c1: '#e0e0e0', c2: '#909090' }
    };

    const SCRIPT_TITLE = '🎨 GitHub Animated Avatar Border';
    const K_BORDER = 'gh-avatar-border-theme';
    const getBorder = () => localStorage.getItem(K_BORDER) || 'none';

    let myUsernameCache = null;
    let mainProfileAvatarRef = null;
    let mainProfileAvatarTime = 0;
    let scanTimer = null;
    let menuEl = null;
    let menuOpen = false;
    let fabEl = null;

    function getMyUsername() {
        if (myUsernameCache) return myUsernameCache;
        const meta = document.querySelector('meta[name="user-login"], meta[name="octolytics-actor-login"]');
        if (meta) return (myUsernameCache = meta.getAttribute('content'));
        const nav = document.querySelector('[data-feature-category="user_nav"]');
        if (nav) {
            for (const link of nav.querySelectorAll('a')) {
                const href = link.getAttribute('href');
                if (href && href.startsWith('/') && href !== '/') {
                    const m = href.match(/^\/([^\/?]+)/);
                    if (m && m[1] && !['settings','notifications','pulls','issues','repos','codespaces','copilot','dashboard','account','logout','new'].includes(m[1])) {
                        return (myUsernameCache = m[1]);
                    }
                }
            }
        }
        return null;
    }

    function isMyAvatar(avatar) {
        const username = getMyUsername();
        if (!username) return false;
        const parentLink = avatar.closest('a');
        if (parentLink) {
            const href = parentLink.getAttribute('href') || '';
            if (href === `/${username}` ||
                href.startsWith(`/${username}/`) ||
                href.startsWith(`/${username}?`)) return true;
        }
        const alt = (avatar.getAttribute('alt') || '').toLowerCase();
        const u = username.toLowerCase();
        if (alt === u || alt === `@${u}`) return true;
        const path = window.location.pathname;
        if (path === `/${username}` || path.startsWith(`/${username}/`)) {
            const now = Date.now();
            if (!mainProfileAvatarRef || !mainProfileAvatarRef.isConnected || now - mainProfileAvatarTime > 5000) {
                mainProfileAvatarRef = document.querySelector(
                    '.js-profile-editable-area img.avatar, .Layout-sidebar img.avatar-user, img[itemprop="image"]'
                );
                mainProfileAvatarTime = now;
            }
            if (mainProfileAvatarRef === avatar) return true;
        }
        return false;
    }

    function processAvatar(avatar) {
        if (!avatar || avatar.tagName !== 'IMG') return;
        if (avatar.closest('#gh-avatar-fab, #gh-avatar-menu')) return;
        if (!isMyAvatar(avatar)) return;

        const border = getBorder();
        const theme = BORDER_THEMES[border] || BORDER_THEMES.none;
        const curBorder = avatar.dataset.ghBorder || '';

        if (curBorder !== border) {
            if (theme.c1) {
                avatar.classList.add('gh-colorful-avatar');
                avatar.style.setProperty('--gh-c1', theme.c1);
                avatar.style.setProperty('--gh-c2', theme.c2);
            } else {
                avatar.classList.remove('gh-colorful-avatar');
                avatar.style.removeProperty('--gh-c1');
                avatar.style.removeProperty('--gh-c2');
            }
            avatar.dataset.ghBorder = border;
        }
    }

    function scanAvatars() {
        document.querySelectorAll('img.avatar, img.avatar-user').forEach(processAvatar);
    }

    function scheduleScan(delay = 150) {
        if (scanTimer) return;
        scanTimer = setTimeout(() => {
            scanTimer = null;
            scanAvatars();
        }, delay);
    }

    function removeAllVisuals() {
        document.querySelectorAll('img.avatar, img.avatar-user').forEach(el => {
            el.classList.remove('gh-colorful-avatar');
            el.style.removeProperty('--gh-c1');
            el.style.removeProperty('--gh-c2');
            delete el.dataset.ghBorder;
        });
    }

    function ensureStyle() {
        if (document.getElementById('gh-avatar-style')) return;
        const st = document.createElement('style');
        st.id = 'gh-avatar-style';
        st.textContent = `
            @keyframes gh-avatar-glow {
                0%, 100% {
                    box-shadow: 0 0 8px  var(--gh-c1),
                                0 0 18px var(--gh-c1),
                                0 0 26px var(--gh-c1);
                }
                50% {
                    box-shadow: 0 0 14px var(--gh-c2),
                                0 0 28px var(--gh-c2),
                                0 0 42px var(--gh-c2);
                }
            }
            .gh-colorful-avatar {
                border-radius: 50% !important;
                animation: gh-avatar-glow 3s ease-in-out infinite !important;
            }
            #gh-avatar-fab {
                position: fixed;
                bottom: 16px;
                left: 16px;
                width: 38px;
                height: 38px;
                border-radius: 50%;
                border: 1px solid var(--color-border-default, #30363d);
                cursor: pointer;
                background: var(--color-canvas-default, #0d1117);
                color: var(--color-fg-muted, #8b949e);
                font-size: 16px;
                line-height: 1;
                display: flex;
                align-items: center;
                justify-content: center;
                opacity: .55;
                box-shadow: none;
                z-index: 2147483600;
                transition: opacity .15s ease, transform .15s ease;
                user-select: none;
                padding: 0;
            }
            #gh-avatar-fab:hover {
                opacity: 1;
                transform: scale(1.08);
                color: var(--color-fg-default, #c9d1d9);
            }
            #gh-avatar-fab:active {
                transform: scale(.94);
            }
        `;
        document.head.appendChild(st);
    }

    function isDarkTheme() {
        const mode = document.documentElement.getAttribute('data-color-mode');
        if (mode === 'dark') return true;
        if (mode === 'light') return false;
        return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }

    function createMenu() {
        if (menuEl) return menuEl;

        const dark = isDarkTheme();
        const C = dark ? {
            bg: '#0d1117', panel: '#161b22', border: '#30363d',
            text: '#c9d1d9', muted: '#8b949e', accent: '#1f6feb',
            hover: '#161b22'
        } : {
            bg: '#ffffff', panel: '#f6f8fa', border: '#d0d7de',
            text: '#1f2328', muted: '#656d76', accent: '#0969da',
            hover: '#f6f8fa'
        };

        const menu = document.createElement('div');
        menu.id = 'gh-avatar-menu';
        menu.style.cssText = `
            position: fixed;
            bottom: 64px;
            left: 16px;
            width: 320px;
            max-height: calc(100vh - 90px);
            background: ${C.bg};
            border: 1px solid ${C.border};
            border-radius: 12px;
            box-shadow: 0 12px 32px rgba(0,0,0,.45);
            z-index: 2147483600;
            display: none;
            flex-direction: column;
            overflow: hidden;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif;
            color: ${C.text};
        `;

        const header = document.createElement('div');
        header.style.cssText = `padding:12px 16px;border-bottom:1px solid ${C.border};display:flex;align-items:center;justify-content:space-between;`;
        const title = document.createElement('span');
        title.textContent = SCRIPT_TITLE;
        title.style.cssText = 'font-weight:600;font-size:14px;';
        header.appendChild(title);

        const closeBtn = document.createElement('button');
        closeBtn.textContent = '✕';
        closeBtn.setAttribute('aria-label', 'Закрыть');
        closeBtn.style.cssText = `background:none;border:none;color:${C.muted};cursor:pointer;font-size:16px;padding:2px 8px;border-radius:6px;`;
        closeBtn.onmouseenter = () => { closeBtn.style.background = C.hover; };
        closeBtn.onmouseleave = () => { closeBtn.style.background = 'none'; };
        closeBtn.onclick = () => toggleMenu(false);
        header.appendChild(closeBtn);
        menu.appendChild(header);

        const content = document.createElement('div');
        content.style.cssText = 'overflow-y:auto;padding:16px;flex:1;';
        menu.appendChild(content);

        const bLabel = document.createElement('div');
        bLabel.textContent = 'Цвет рамки';
        bLabel.style.cssText = `font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;color:${C.muted};padding:0 0 10px;`;
        content.appendChild(bLabel);

        const swGrid = document.createElement('div');
        swGrid.style.cssText = 'display:grid;grid-template-columns:repeat(7,1fr);gap:8px;';
        content.appendChild(swGrid);

        function buildSwatches() {
            swGrid.innerHTML = '';
            const current = getBorder();
            Object.entries(BORDER_THEMES).forEach(([key, theme]) => {
                const sw = document.createElement('div');
                const isActive = current === key;
                sw.style.cssText = `
                    width:100%;
                    aspect-ratio:1/1;
                    border-radius:50%;
                    cursor:pointer;
                    background:${theme.c1
                        ? `linear-gradient(135deg,${theme.c1},${theme.c2})`
                        : `repeating-linear-gradient(45deg,${C.panel} 0 4px,${C.bg} 4px 8px)`};
                    border:2px solid ${isActive ? C.accent : C.border};
                    box-shadow:${isActive ? `0 0 8px ${C.accent}` : 'none'};
                    display:flex;
                    align-items:center;
                    justify-content:center;
                    font-size:10px;
                    color:${C.text};
                    transition:transform .15s;
                `;
                sw.title = theme.label;
                if (!theme.c1) sw.textContent = '∅';
                sw.onmouseenter = () => { sw.style.transform = 'scale(1.1)'; };
                sw.onmouseleave = () => { sw.style.transform = 'scale(1)'; };
                sw.onclick = () => {
                    if (key === 'none') localStorage.removeItem(K_BORDER);
                    else localStorage.setItem(K_BORDER, key);
                    scanAvatars();
                    buildSwatches();
                };
                swGrid.appendChild(sw);
            });
        }
        buildSwatches();

        const removeWrap = document.createElement('div');
        removeWrap.style.cssText = `padding:12px 16px;border-top:1px solid ${C.border};`;
        const removeBtn = document.createElement('button');
        removeBtn.textContent = '🗑️ Удалить всё';
        removeBtn.style.cssText = `
            width:100%;
            padding:8px;
            background:rgba(248,81,73,.1);
            border:1px solid #f85149;
            border-radius:6px;
            color:#f85149;
            cursor:pointer;
            font-size:13px;
            font-weight:600;
        `;
        removeBtn.onmouseenter = () => { removeBtn.style.background = 'rgba(248,81,73,.2)'; };
        removeBtn.onmouseleave = () => { removeBtn.style.background = 'rgba(248,81,73,.1)'; };
        removeBtn.onclick = () => {
            localStorage.removeItem(K_BORDER);
            removeAllVisuals();
            buildSwatches();
        };
        removeWrap.appendChild(removeBtn);
        menu.appendChild(removeWrap);

        document.body.appendChild(menu);
        menuEl = menu;

        document.addEventListener('click', (e) => {
            if (menuOpen &&
                !menu.contains(e.target) &&
                !(fabEl && fabEl.contains(e.target))) {
                toggleMenu(false);
            }
        });

        return menu;
    }

    function toggleMenu(force) {
        const menu = createMenu();
        menuOpen = (force !== undefined) ? force : !menuOpen;
        menu.style.display = menuOpen ? 'flex' : 'none';
    }

    function addFab() {
        if (fabEl && fabEl.isConnected) return;
        const btn = document.createElement('button');
        btn.id = 'gh-avatar-fab';
        btn.title = SCRIPT_TITLE;
        btn.setAttribute('aria-label', SCRIPT_TITLE);
        btn.textContent = '🎨';
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleMenu();
        });
        document.body.appendChild(btn);
        fabEl = btn;
    }

    function setupObserver() {
        const mo = new MutationObserver((mutations) => {
            for (let i = 0; i < mutations.length; i++) {
                const nodes = mutations[i].addedNodes;
                for (let j = 0; j < nodes.length; j++) {
                    const n = nodes[j];
                    if (n.nodeType !== 1) continue;
                    if (n.matches?.('img.avatar, img.avatar-user') ||
                        n.querySelector?.('img.avatar, img.avatar-user')) {
                        scheduleScan();
                        return;
                    }
                }
            }
        });
        mo.observe(document.body, { childList: true, subtree: true });
    }

    function setupInterval() {
        setInterval(scanAvatars, 3000);
    }

    function setupNavigationWatch() {
        let last = location.href;
        setInterval(() => {
            if (location.href !== last) {
                last = location.href;
                scheduleScan(400);
                scheduleScan(1500);
            }
        }, 1000);
    }

    function init() {
        ensureStyle();
        addFab();
        scanAvatars();
        setupObserver();
        setupInterval();
        setupNavigationWatch();
        createMenu();
        window.addEventListener('load', () => {
            addFab();
            scheduleScan(500);
        }, { once: true });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})();