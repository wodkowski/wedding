(() => {
  const header = document.querySelector('.nav');
  const toggle = document.getElementById('nav-toggle');
  const links = document.getElementById('nav-links');
  const closeMenu = () => {
    toggle.setAttribute('aria-expanded','false');
    header.classList.remove('menu-open');
  };
  toggle.addEventListener('click',() => {
    const expanded = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded',String(expanded));
    header.classList.toggle('menu-open',expanded);
  });
  links.addEventListener('click',event => {
    if (event.target.closest('a')) closeMenu();
  });
  header.addEventListener('keydown',event => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      closeMenu(); toggle.focus();
    }
  });
  document.addEventListener('click',event => {
    if (!header.contains(event.target)) closeMenu();
  });
  matchMedia('(max-width: 1100px)').addEventListener('change',closeMenu);
})();
