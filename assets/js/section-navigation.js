(() => {
    if (!window.navigation) return;

    const view = document.getElementById("section-view");
    const navbar = document.querySelector(".navbar");
    const links = [...document.querySelectorAll("#navbarResponsive .nav-link")];
    const pathKey = path => path.replace(/\/index\.html$/, "/").replace(/\.html$/, "").replace(/\/$/, "");
    const routes = new Map(links.map(link => [pathKey(link.pathname), link]));
    if (!routes.has(pathKey(location.pathname))) return;

    // Keep Jekyll's title, canonical URL and social metadata with each section.
    const metadata = 'title, link[rel="canonical"], meta[name="description"], meta[property^="og:"], meta[name^="twitter:"], script[type="application/ld+json"]';
    const spyAttributes = ["data-spy", "data-target", "data-offset"];
    function readSection(doc) {
        return {
            main: doc.querySelector("main[data-section]"),
            head: [...doc.head.querySelectorAll(metadata)],
            spy: spyAttributes.map(name => doc.body.getAttribute(name)),
            visited: doc === document
        };
    }

    let current = readSection(document);
    const pages = new Map([[pathKey(location.pathname), Promise.resolve(current)]]);
    function loadSection(key) {
        if (!pages.has(key)) {
            const link = routes.get(key);
            const request = fetch(link.href).then(async response => {
                if (!response.ok) throw new Error("Section unavailable");
                const doc = new DOMParser().parseFromString(await response.text(), "text/html");
                const section = readSection(doc);
                if (section.main?.dataset.section !== link.textContent.trim()) {
                    throw new Error("Different page layout");
                }
                return section;
            }).catch(error => {
                pages.delete(key);
                throw error;
            });
            pages.set(key, request);
        }
        return pages.get(key);
    }

    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const rootStyle = document.documentElement.style;
    // The snapshots paint above the live page. Leave the collapsing mobile navbar clear.
    new ResizeObserver(() => {
        rootStyle.setProperty("--navbar-height", navbar.getBoundingClientRect().bottom + "px");
    }).observe(navbar);

    function highlight(selected) {
        for (const link of links) {
            link.parentElement.classList.toggle("active", link === selected);
            if (link === selected) link.setAttribute("aria-current", "page");
            else link.removeAttribute("aria-current");
        }
    }

    function mount(next) {
        const $body = window.jQuery?.(document.body);
        if ($body?.data("bs.scrollspy")) $body.scrollspy("dispose");
        current.main.replaceWith(next.main);
        current.head.forEach(node => node.remove());
        document.head.append(...next.head);
        spyAttributes.forEach((name, index) => {
            if (next.spy[index] === null) document.body.removeAttribute(name);
            else document.body.setAttribute(name, next.spy[index]);
        });
        current = next;
        if (next.spy[0] && $body?.scrollspy) {
            $body.scrollspy({ target: next.spy[1], offset: Number(next.spy[2]) });
        }
        document.dispatchEvent(new CustomEvent("sectionchange", {
            detail: { main: next.main, firstVisit: !next.visited }
        }));
        next.visited = true;
    }

    const scrollPositions = new Map();
    highlight(routes.get(pathKey(location.pathname)));
    navigation.addEventListener("navigate", event => {
        const leaving = navigation.currentEntry;
        const visibleLink = routes.get(pathKey(location.pathname));
        if (leaving && visibleLink?.textContent.trim() === current.main.dataset.section) {
            scrollPositions.set(leaving.key, [window.scrollX, window.scrollY]);
        }
        const url = new URL(event.destination.url);
        const key = pathKey(url.pathname);
        if (!event.canIntercept || event.navigationType === "reload" || event.hashChange ||
            event.downloadRequest != null || event.formData || url.origin !== location.origin ||
            !routes.has(key)) return;

        event.intercept({ scroll: "manual", handler: async () => {
            highlight(routes.get(key));
            if (window.jQuery?.fn.collapse) window.jQuery("#navbarResponsive.show").collapse("hide");
            let next;
            try {
                next = await loadSection(key);
            } catch {
                if (!event.signal.aborted) location.reload();
                return;
            }
            if (event.signal.aborted) return;
            function showDestination() {
                // A skipped transition can still call its update after a newer click.
                if (event.signal.aborted) return;
                if (next !== current) mount(next);
                const saved = scrollPositions.get(event.destination.key);
                if (event.navigationType === "traverse" && saved) window.scrollTo(...saved);
                else if (url.hash || event.navigationType === "traverse") event.scroll();
                else window.scrollTo(0, 0);
            }
            if (next === current || reducedMotion.matches || event.hasUAVisualTransition ||
                !document.startViewTransition) {
                showDestination();
                return;
            }
            const oldTop = view.getBoundingClientRect().top;
            const transition = document.startViewTransition(() => {
                showDestination();
                // Keep the outgoing image at its original viewport position after scroll restoration.
                rootStyle.setProperty("--section-old-offset", (oldTop - view.getBoundingClientRect().top) + "px");
            });
            const skip = () => transition.skipTransition();
            event.signal.addEventListener("abort", skip, { once: true });
            try {
                await transition.finished;
            } finally {
                event.signal.removeEventListener("abort", skip);
            }
        } });
    });

    // Only fetch HTML. Styles, scripts, fonts and the navbar stay in the live document.
    for (const key of routes.keys()) loadSection(key).catch(() => {});
})();
