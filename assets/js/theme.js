(() => {
    const root = document.documentElement;
    const button = document.getElementById("theme-toggle");
    const navbar = button.closest(".navbar");
    const portraitLink = document.querySelector("a[data-dark-portrait]");
    const lightPortrait = portraitLink && portraitLink.getAttribute("href");

    // The light portrait stays visible until the dark layer is ready to display.
    document.querySelectorAll(".portrait-dark").forEach(image => {
        image.decode().then(() => image.classList.add("is-ready")).catch(() => {
            // Keep displaying the light photo if the dark file cannot be decoded.
        });
    });

    function applyTheme(dark) {
        root.dataset.theme = dark ? "dark" : "light";
        navbar.classList.toggle("navbar-light", !dark);
        navbar.classList.toggle("navbar-dark", dark);
        button.setAttribute("aria-label", dark ? "Light mode" : "Dark mode");
        if (portraitLink) {
            portraitLink.setAttribute("href", dark ? portraitLink.dataset.darkPortrait : lightPortrait);
        }
    }

    applyTheme(root.dataset.theme === "dark");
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
