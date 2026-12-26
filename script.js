document.documentElement.classList.add("js");
const toggle=document.querySelector(".menu-toggle");
const nav=document.querySelector(".primary-nav");
const links=[...nav.querySelectorAll("a[href^='#']")];
function closeMenu(){nav.classList.remove("is-open");toggle.setAttribute("aria-expanded","false");}
toggle.addEventListener("click",()=>{const open=toggle.getAttribute("aria-expanded")==="true";nav.classList.toggle("is-open",!open);toggle.setAttribute("aria-expanded",String(!open));});
links.forEach(link=>link.addEventListener("click",()=>{closeMenu();links.forEach(item=>item.removeAttribute("aria-current"));link.setAttribute("aria-current","location");}));
document.addEventListener("click",event=>{if(!nav.contains(event.target)&&!toggle.contains(event.target))closeMenu();});
document.addEventListener("keydown",event=>{if(event.key==="Escape"){closeMenu();toggle.focus();}});
document.getElementById("footer-year").textContent=new Date().getFullYear();
