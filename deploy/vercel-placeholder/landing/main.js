(() => {
  const page = document.documentElement;
  page.classList.add("js");
  const menu = document.getElementById("mobile-menu");
  const toggle = document.querySelector(".menu-toggle");
  const close = () => menu.close();
  if (typeof menu.showModal === "function") {
    toggle.addEventListener("click", () => {
      menu.showModal();
      toggle.setAttribute("aria-expanded", "true");
      document.body.style.overflow = "hidden";
    });
    menu.querySelector(".menu-close").addEventListener("click", close);
    menu.querySelectorAll("a").forEach((link) => link.addEventListener("click", close));
    menu.addEventListener("close", () => {
      toggle.setAttribute("aria-expanded", "false");
      document.body.style.overflow = "";
    });
    matchMedia("(min-width: 761px)").addEventListener("change", (event) => {
      if (event.matches && menu.open) close();
    });
  } else toggle.style.display = "none";

  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches)
    return;
  const reveals = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.08 },
  );
  const words = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    },
    { rootMargin: "0px 0px -24% 0px", threshold: 0.7 },
  );
  page.classList.add("motion");
  document.querySelectorAll(".reveal").forEach((element) => reveals.observe(element));
  document.querySelectorAll(".statement-word").forEach((element, index) => {
    element.style.transitionDelay = `${Math.min(index * 60, 360)}ms`;
    words.observe(element);
  });
})();
