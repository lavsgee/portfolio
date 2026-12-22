// Edit this path to use your own CV, for example "cv.pdf".
// Leave it empty to generate a PDF from the marked entries on this page.
const CV_FILE = "";

document.documentElement.classList.add("js");

const menuToggle = document.querySelector(".menu-toggle");
const navigation = document.querySelector(".primary-nav");
const navLinks = [...navigation.querySelectorAll("a[href^='#']")];
const destinations = navLinks.map(link => document.getElementById(link.hash.slice(1)));
const compactNavigation = window.matchMedia("(max-width: 860px)");

function closeMenu() {
  navigation.classList.remove("is-open");
  menuToggle.setAttribute("aria-expanded", "false");
}

function setActiveLink(activeLink) {
  navLinks.forEach(link => {
    if (link === activeLink) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
}

menuToggle.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
  if (isOpen) closeMenu();
  else {
    navigation.classList.add("is-open");
    menuToggle.setAttribute("aria-expanded", "true");
  }
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
    closeMenu();
    menuToggle.focus();
  }
});

document.addEventListener("click", event => {
  if (!navigation.contains(event.target) && !menuToggle.contains(event.target)) closeMenu();
});
compactNavigation.addEventListener("change", closeMenu);

navLinks.forEach((link, index) => {
  const destination = destinations[index];
  if (!destination) return;
  destination.setAttribute("tabindex", "-1");
  link.addEventListener("click", () => {
    setActiveLink(link);
    closeMenu();
    destination.focus({ preventScroll: true });
  });
});

function updateActiveSection() {
  const offset = document.querySelector(".site-header").offsetHeight + 32;
  const currentLink = navLinks.find(link => link.hasAttribute("aria-current"));
  let chosen = 0;
  let bestTop = -Infinity;

  destinations.forEach((section, index) => {
    if (!section) return;
    const top = section.getBoundingClientRect().top;
    if (top <= offset && (top > bestTop + 1 || (Math.abs(top - bestTop) <= 1 && navLinks[index] === currentLink))) {
      chosen = index;
      bestTop = top;
    }
  });

  const page = document.documentElement;
  if (page.scrollHeight > window.innerHeight + 4 && window.scrollY + window.innerHeight >= page.scrollHeight - 4) {
    chosen = navLinks.length - 1;
  }
  setActiveLink(navLinks[chosen]);
}

let scrollFrame = 0;
function scheduleSectionUpdate() {
  if (scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0;
    updateActiveSection();
  });
}
window.addEventListener("scroll", scheduleSectionUpdate, { passive: true });
window.addEventListener("resize", scheduleSectionUpdate);
window.addEventListener("hashchange", () => {
  const link = navLinks.find(item => item.hash === window.location.hash);
  if (link) setActiveLink(link);
  scheduleSectionUpdate();
});
if (window.location.hash) {
  const initialLink = navLinks.find(link => link.hash === window.location.hash);
  if (initialLink) setActiveLink(initialLink);
}
scheduleSectionUpdate();

document.getElementById("footer-year").textContent = new Date().getFullYear();

// The generated CV uses the name, contact details, and entries marked
// data-cv-entry in index.html. Placeholder cards are excluded until marked.
function textOf(element) {
  return element ? element.textContent.trim().replace(/\s+/g, " ") : "";
}

function profileName() {
  const name = document.getElementById("profile-name").cloneNode(true);
  name.querySelectorAll(".name-dot").forEach(element => element.remove());
  name.querySelectorAll("br").forEach(element => element.replaceWith(" "));
  return textOf(name);
}

function pdfText(value) {
  return value
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—·]/g, "-")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7e]/g, "?");
}

function wrapText(value, limit) {
  const words = pdfText(value).split(/\s+/);
  const lines = [];
  let line = "";
  words.forEach(word => {
    if (line && (line + " " + word).length > limit) {
      lines.push(line);
      line = "";
    }
    line = line ? line + " " + word : word;
  });
  if (line) lines.push(line);
  return lines;
}

function cvRows() {
  const rows = [];
  let group = 0;
  const keepTogether = start => {
    group++;
    for (let index = start; index < rows.length; index++) rows[index].group = group;
  };
  const add = (value, size = 11, bold = false, gap = 0, accent = false) => {
    if (!value) return;
    const limit = Math.floor(490 / (size * .58));
    wrapText(value, limit).forEach((line, index) => rows.push({ line, size, bold, gap: index ? 0 : gap, accent }));
  };

  add(profileName(), 23, true, 0, true);
  add(textOf(document.getElementById("profile-title")), 13, true);
  add(textOf(document.getElementById("profile-location")));
  add(textOf(document.getElementById("contact-email")) + " | " + textOf(document.getElementById("contact-phone")));
  keepTogether(0);
  let profileStart = rows.length;
  add("Profile", 15, true, 15, true);
  document.querySelectorAll(".about-copy p").forEach((paragraph, index) => {
    add(textOf(paragraph), 11, false, index ? 5 : 0);
    keepTogether(profileStart);
    profileStart = rows.length;
  });

  document.querySelectorAll("[data-cv-section]").forEach(section => {
    const entries = [...section.querySelectorAll("[data-cv-entry]")]
      .filter(entry => entry.closest("[data-cv-section]") === section);
    if (!entries.length) return;
    const sectionStart = rows.length;
    add(section.dataset.cvSection, 15, true, 15, true);
    entries.forEach((entry, index) => {
      const start = index ? rows.length : sectionStart;
      add(textOf(entry.querySelector("h3, h4")), 12, true, 5);
      entry.querySelectorAll(".entry-meta").forEach(element => add(textOf(element)));
      entry.querySelectorAll(".entry-detail").forEach(element => add(textOf(element)));
      entry.querySelectorAll("a[href]").forEach(link => add(link.href));
      keepTogether(start);
    });
  });
  return rows;
}

// A small PDF writer using standard PDF fonts and no external libraries.
function makeCvPdf(rows) {
  const pages = [];
  let commands = [];
  let y = 744;
  const escapePdf = value => value.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

  rows.forEach((row, index) => {
    const height = row.size * 1.35 + 2;
    // Keep a section heading and its first entry, or an individual entry, on one page.
    if (row.group && (index === 0 || row.group !== rows[index - 1].group)) {
      let needed = 0;
      for (let next = index; next < rows.length && rows[next].group === row.group; next++) {
        needed += rows[next].size * 1.35 + 2 + rows[next].gap;
      }
      if (y < 744 && y - needed < 48 && needed < 696) {
        pages.push(commands.join("\n"));
        commands = [];
        y = 744;
      }
    }
    if (y - row.gap - height < 48) {
      pages.push(commands.join("\n"));
      commands = [];
      y = 744;
    } else y -= row.gap;
    const color = row.accent ? "0.09 0.42 0.44" : "0.09 0.15 0.24";
    commands.push(`BT /${row.bold ? "F2" : "F1"} ${row.size} Tf ${color} rg 1 0 0 1 54 ${y.toFixed(2)} Tm (${escapePdf(row.line)}) Tj ET`);
    y -= height;
  });
  pages.push(commands.join("\n"));

  const pageIds = pages.map((_, index) => 5 + index * 2);
  const objects = [null,
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>"
  ];
  pages.forEach((stream, index) => {
    stream += `\nBT /F1 9 Tf 0.3 0.38 0.45 rg 1 0 0 1 54 28 Tm (Page ${index + 1} of ${pages.length}) Tj ET`;
    const pageId = pageIds[index];
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pageId + 1} 0 R >>`);
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (let index = 1; index < objects.length; index++) {
    offsets.push(pdf.length);
    pdf += `${index} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach(offset => { pdf += `${String(offset).padStart(10, "0")} 00000 n \n`; });
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([pdf], { type: "application/pdf" });
}

const downloadButton = document.getElementById("download-cv");
if (CV_FILE) document.querySelector(".cv-note").textContent = "Download my CV as a PDF.";

downloadButton.addEventListener("click", () => {
  const link = document.createElement("a");
  const filename = profileName().replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "");
  let objectUrl;
  if (CV_FILE) link.href = CV_FILE;
  else {
    objectUrl = URL.createObjectURL(makeCvPdf(cvRows()));
    link.href = objectUrl;
  }
  link.download = `${filename}-CV.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  if (objectUrl) setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  document.getElementById("download-status").textContent = "Your CV download is ready.";
});
