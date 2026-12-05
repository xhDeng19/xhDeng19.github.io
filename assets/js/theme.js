(() => {
    const root = document.documentElement;
    const button = document.getElementById("theme-toggle");
    const navbar = button.closest(".navbar");
    function preparePortraits(scope) {
        scope.querySelectorAll("a[data-dark-portrait]").forEach(link => {
            link.dataset.lightPortrait = link.getAttribute("href");
        });
        scope.querySelectorAll(".portrait-dark").forEach(image => {
            image.decode().then(() => image.classList.add("is-ready")).catch(() => {
                // Keep displaying the light photo if the dark file cannot be decoded.
            });
        });
    }

    function updatePortraitLinks(scope, dark) {
        scope.querySelectorAll("a[data-dark-portrait]").forEach(link => {
            link.setAttribute("href", dark ? link.dataset.darkPortrait : link.dataset.lightPortrait);
        });
    }

    function applyTheme(dark) {
        root.dataset.theme = dark ? "dark" : "light";
        navbar.classList.toggle("navbar-light", !dark);
        navbar.classList.toggle("navbar-dark", dark);
        button.setAttribute("aria-label", dark ? "Light mode" : "Dark mode");
        updatePortraitLinks(document, dark);
    }

    preparePortraits(document);
    applyTheme(root.dataset.theme === "dark");
    document.addEventListener("sectionchange", ({ detail: { main, firstVisit } }) => {
        if (firstVisit) preparePortraits(main);
        updatePortraitLinks(main, root.dataset.theme === "dark");
    });
    button.addEventListener("click", () => {
        root.classList.add("theme-animated");
        applyTheme(root.dataset.theme !== "dark");
        try {
            localStorage.setItem("theme", root.dataset.theme);
        } catch {
            // Keep the selected theme for this page when storage is unavailable.
        }
    });
    button.hidden = false;
})();
