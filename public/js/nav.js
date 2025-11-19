(() => {
  const navLinks = document.getElementById("navLinks");
  const toggle = document.getElementById("menuToggle");

  if (!navLinks) return;

  const closeNav = () => navLinks.classList.remove("active");
  const openNav = () => navLinks.classList.add("active");

  toggle?.addEventListener("click", (event) => {
    event.stopPropagation();
    if (navLinks.classList.contains("active")) {
      closeNav();
    } else {
      openNav();
    }
  });

  document.addEventListener("click", (evt) => {
    if (!navLinks.classList.contains("active")) return;
    const target = evt.target;
    if (target === toggle) return;
    if (toggle?.contains(target)) return;
    if (navLinks.contains(target)) return;
    closeNav();
  });

  document.addEventListener("keydown", (evt) => {
    if (evt.key === "Escape") closeNav();
  });

  navLinks.addEventListener("click", (evt) => {
    const link = evt.target.closest("a");
    if (link) {
      closeNav();
    }
  });

  const setActiveLinks = () => {
    const currentPath = normalizePath(window.location.pathname);
    const links = navLinks.querySelectorAll("a[href]");
    links.forEach((link) => {
      const href = link.getAttribute("href");
      if (!href) return;
      const linkPath = extractPath(href);
      if (linkPath && linkPath === currentPath) {
        link.classList.add("active");
      } else {
        link.classList.remove("active");
      }
    });
  };

  const normalizePath = (path) => {
    if (!path) return "/";
    if (path !== "/" && path.endsWith("/")) {
      return path.slice(0, -1);
    }
    return path || "/";
  };

  const extractPath = (href) => {
    try {
      const url = new URL(href, window.location.origin);
      return normalizePath(url.pathname);
    } catch (_) {
      if (href.startsWith("/")) {
        return normalizePath(href.split("#")[0]);
      }
      if (href.startsWith("#")) {
        return normalizePath("/");
      }
      return null;
    }
  };

  setActiveLinks();
  window.addEventListener("popstate", setActiveLinks);
})();
